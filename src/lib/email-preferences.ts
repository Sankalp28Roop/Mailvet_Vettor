import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export interface EmailUnsubscribeRecord {
  email: string;
  token: string;
  unsubscribed_at: string | null;
  createdAt: string;
}

const UNSUB_FILE = path.join("/tmp", "mailvet-email-unsubscribes.json");
const memoryUnsubscribes = new Map<string, EmailUnsubscribeRecord>();

export const BUSINESS_PHYSICAL_ADDRESS =
  "MailVet, Ranchi, Jharkhand, India";

async function kvGet(key: string): Promise<string | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  try {
    const res = await fetch(`${url}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: string | null };
    return data.result ?? null;
  } catch {
    return null;
  }
}

async function kvSet(key: string, value: string): Promise<void> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return;
  try {
    await fetch(`${url}/set/${encodeURIComponent(key)}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(value),
    });
  } catch {
    // Ignore transient KV write errors
  }
}

function loadFromDisk() {
  try {
    if (fs.existsSync(UNSUB_FILE)) {
      const raw = fs.readFileSync(UNSUB_FILE, "utf-8");
      const parsed = JSON.parse(raw) as Record<string, EmailUnsubscribeRecord>;
      for (const [k, v] of Object.entries(parsed)) {
        memoryUnsubscribes.set(k, v);
      }
    }
  } catch {
    // Ignore disk read errors
  }
}

function persistToDisk() {
  try {
    const obj: Record<string, EmailUnsubscribeRecord> = {};
    for (const [k, v] of memoryUnsubscribes.entries()) {
      obj[k] = v;
    }
    fs.writeFileSync(UNSUB_FILE, JSON.stringify(obj, null, 2), "utf-8");
  } catch {
    // Ignore disk write errors
  }
}

export async function getOrCreateUnsubscribeRecord(
  email: string
): Promise<EmailUnsubscribeRecord> {
  const normalized = email.trim().toLowerCase();
  const kvRaw = await kvGet(`mailvet:unsub:${normalized}`);
  if (kvRaw) {
    try {
      return JSON.parse(kvRaw) as EmailUnsubscribeRecord;
    } catch {
      // Fall through
    }
  }
  loadFromDisk();
  const existing = memoryUnsubscribes.get(normalized);
  if (existing) return existing;

  const created: EmailUnsubscribeRecord = {
    email: normalized,
    token: crypto.randomBytes(24).toString("hex"),
    unsubscribed_at: null,
    createdAt: new Date().toISOString(),
  };
  memoryUnsubscribes.set(normalized, created);
  persistToDisk();
  await kvSet(`mailvet:unsub:${normalized}`, JSON.stringify(created));
  await kvSet(`mailvet:unsub_token:${created.token}`, normalized);
  return created;
}

export async function markUnsubscribedByEmail(
  email: string
): Promise<EmailUnsubscribeRecord> {
  const rec = await getOrCreateUnsubscribeRecord(email);
  const updated: EmailUnsubscribeRecord = {
    ...rec,
    unsubscribed_at: new Date().toISOString(),
  };
  loadFromDisk();
  memoryUnsubscribes.set(updated.email, updated);
  persistToDisk();
  await kvSet(`mailvet:unsub:${updated.email}`, JSON.stringify(updated));
  await kvSet(`mailvet:unsub_token:${updated.token}`, updated.email);
  return updated;
}

export async function markUnsubscribedByToken(
  token: string
): Promise<EmailUnsubscribeRecord | null> {
  const cleanToken = token.trim();
  if (!cleanToken) return null;

  const kvEmail = await kvGet(`mailvet:unsub_token:${cleanToken}`);
  if (kvEmail) {
    return markUnsubscribedByEmail(kvEmail);
  }

  loadFromDisk();
  for (const rec of memoryUnsubscribes.values()) {
    if (rec.token === cleanToken) {
      return markUnsubscribedByEmail(rec.email);
    }
  }
  return null;
}

export async function resubscribeEmail(
  email: string
): Promise<EmailUnsubscribeRecord> {
  const rec = await getOrCreateUnsubscribeRecord(email);
  const updated: EmailUnsubscribeRecord = {
    ...rec,
    unsubscribed_at: null,
  };
  loadFromDisk();
  memoryUnsubscribes.set(updated.email, updated);
  persistToDisk();
  await kvSet(`mailvet:unsub:${updated.email}`, JSON.stringify(updated));
  return updated;
}

export async function isEmailUnsubscribed(email: string): Promise<boolean> {
  const rec = await getOrCreateUnsubscribeRecord(email);
  return Boolean(rec.unsubscribed_at);
}

export function buildMarketingEmailFooter(
  baseUrl: string,
  unsubscribeToken: string
): { textFooter: string; listUnsubscribeHeader: string } {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const unsubUrl = `${cleanBase}/unsubscribe?token=${encodeURIComponent(
    unsubscribeToken
  )}`;
  const prefsUrl = `${cleanBase}/unsubscribe`;
  const textFooter = [
    "---",
    BUSINESS_PHYSICAL_ADDRESS,
    `Unsubscribe from marketing emails: ${unsubUrl}`,
    `Manage Preferences: ${prefsUrl}`,
  ].join("\n");

  return {
    textFooter,
    listUnsubscribeHeader: `<${unsubUrl}>`,
  };
}

export function buildTransactionalNotice(): string {
  return "This is a transactional email sent for your account security or requested action.";
}

export async function sendComplianceEmail(params: {
  to: string;
  subject: string;
  text: string;
  isMarketing: boolean;
  baseUrl?: string;
}): Promise<{ sent: boolean; skippedReason?: string }> {
  if (params.isMarketing) {
    const blocked = await isEmailUnsubscribed(params.to);
    if (blocked) {
      return { sent: false, skippedReason: "Recipient is unsubscribed." };
    }
  }

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (!resendKey) {
    return {
      sent: false,
      skippedReason: "RESEND_API_KEY is not configured.",
    };
  }

  const baseUrl =
    params.baseUrl ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "https://mailvet-vettor.vercel.app";

  let finalBody = params.text;
  const headers: Record<string, string> = {};

  if (params.isMarketing) {
    const rec = await getOrCreateUnsubscribeRecord(params.to);
    const { textFooter, listUnsubscribeHeader } = buildMarketingEmailFooter(
      baseUrl,
      rec.token
    );
    finalBody = `${params.text}\n\n${textFooter}`;
    headers["List-Unsubscribe"] = listUnsubscribeHeader;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  } else {
    finalBody = `${params.text}\n\n---\n${buildTransactionalNotice()}\n${BUSINESS_PHYSICAL_ADDRESS}`;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from:
        process.env.RESEND_FROM_EMAIL?.trim() ||
        "MailVet <onboarding@resend.dev>",
      to: [params.to],
      subject: params.subject,
      text: finalBody,
      headers,
    }),
  });

  if (!res.ok) {
    return { sent: false, skippedReason: `Email provider returned ${res.status}.` };
  }
  return { sent: true };
}
