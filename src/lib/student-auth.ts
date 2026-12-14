import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { NextRequest, NextResponse } from "next/server";

export const STUDENT_COOKIE_NAME = "mailvet_student_session";

export interface StudentAccount {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  dob?: string;
  dateOfBirth?: string;
  age_verified?: boolean;
  ageVerified18Plus?: boolean;
  parent_consent?: boolean;
  parent_email?: string;
  parent_name?: string;
  parent_phone?: string;
  consent_timestamp?: string;
  marketingOptIn?: boolean;
  createdAt: string;
}

export interface PendingParentConsent {
  token: string;
  childEmail: string;
  childName: string;
  childPasswordHash: string;
  dob: string;
  parentName: string;
  parentEmail: string;
  parentPhone: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  decidedAt?: string;
}

export interface PublicStudent {
  id: string;
  email: string;
  name: string;
}

const ACCOUNTS_FILE = path.join("/tmp", "mailvet-students.json");
const CONSENTS_FILE = path.join("/tmp", "mailvet-parent-consents.json");
const memoryAccounts = new Map<string, StudentAccount>();
const memoryConsents = new Map<string, PendingParentConsent>();

function getSigningSecret(): string {
  return (
    process.env.SESSION_SECRET?.trim() ||
    process.env.RAZORPAY_KEY_SECRET?.trim() ||
    "mailvet-dev-ephemeral-secret"
  );
}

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

function loadAccountsFromDisk() {
  try {
    if (fs.existsSync(ACCOUNTS_FILE)) {
      const raw = fs.readFileSync(ACCOUNTS_FILE, "utf-8");
      const parsed = JSON.parse(raw) as Record<string, StudentAccount>;
      for (const [k, v] of Object.entries(parsed)) {
        memoryAccounts.set(k, v);
      }
    }
  } catch {
    // Ignore disk read errors
  }
}

function persistAccountsToDisk() {
  try {
    const obj: Record<string, StudentAccount> = {};
    for (const [k, v] of memoryAccounts.entries()) {
      obj[k] = v;
    }
    fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(obj, null, 2), "utf-8");
  } catch {
    // Ignore disk write errors
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export async function findStudentByEmail(
  email: string
): Promise<StudentAccount | null> {
  const normalized = email.trim().toLowerCase();
  const kvRaw = await kvGet(`mailvet:student:${normalized}`);
  if (kvRaw) {
    try {
      return JSON.parse(kvRaw) as StudentAccount;
    } catch {
      // Fall through
    }
  }
  loadAccountsFromDisk();
  return memoryAccounts.get(normalized) ?? null;
}

export async function createStudentAccount(
  email: string,
  name: string,
  password: string,
  options?: {
    dateOfBirth?: string;
    ageVerified18Plus?: boolean;
    parentConsent?: boolean;
    parentEmail?: string;
    parentName?: string;
    parentPhone?: string;
    consentTimestamp?: string;
    marketingOptIn?: boolean;
    passwordHashOverride?: string;
  }
): Promise<StudentAccount> {
  const normalized = email.trim().toLowerCase();
  const account: StudentAccount = {
    id: `stu_${crypto.randomBytes(8).toString("hex")}`,
    email: normalized,
    name: name.trim() || normalized.split("@")[0] || "Student",
    passwordHash: options?.passwordHashOverride || hashPassword(password),
    dob: options?.dateOfBirth,
    dateOfBirth: options?.dateOfBirth,
    age_verified: Boolean(options?.ageVerified18Plus),
    ageVerified18Plus: Boolean(options?.ageVerified18Plus),
    parent_consent: Boolean(options?.parentConsent),
    parent_email: options?.parentEmail,
    parent_name: options?.parentName,
    parent_phone: options?.parentPhone,
    consent_timestamp: options?.consentTimestamp,
    marketingOptIn: Boolean(options?.marketingOptIn),
    createdAt: new Date().toISOString(),
  };
  loadAccountsFromDisk();
  memoryAccounts.set(normalized, account);
  persistAccountsToDisk();
  await kvSet(`mailvet:student:${normalized}`, JSON.stringify(account));
  return account;
}

export async function deleteStudentAccount(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  loadAccountsFromDisk();
  memoryAccounts.delete(normalized);
  persistAccountsToDisk();

  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (url && token) {
    try {
      await fetch(
        `${url}/del/${encodeURIComponent(`mailvet:student:${normalized}`)}`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
    } catch {
      // Ignore transient KV delete errors
    }
  }
}

function loadConsentsFromDisk() {
  try {
    if (fs.existsSync(CONSENTS_FILE)) {
      const raw = fs.readFileSync(CONSENTS_FILE, "utf-8");
      const parsed = JSON.parse(raw) as Record<string, PendingParentConsent>;
      for (const [k, v] of Object.entries(parsed)) {
        memoryConsents.set(k, v);
      }
    }
  } catch {
    // Ignore disk read errors
  }
}

function persistConsentsToDisk() {
  try {
    const obj: Record<string, PendingParentConsent> = {};
    for (const [k, v] of memoryConsents.entries()) {
      obj[k] = v;
    }
    fs.writeFileSync(CONSENTS_FILE, JSON.stringify(obj, null, 2), "utf-8");
  } catch {
    // Ignore disk write errors
  }
}

export async function createPendingParentConsent(params: {
  childEmail: string;
  childName: string;
  password: string;
  dob: string;
  parentName: string;
  parentEmail: string;
  parentPhone: string;
}): Promise<PendingParentConsent> {
  const record: PendingParentConsent = {
    token: crypto.randomBytes(24).toString("hex"),
    childEmail: params.childEmail.trim().toLowerCase(),
    childName: params.childName.trim() || "Student",
    childPasswordHash: hashPassword(params.password),
    dob: params.dob,
    parentName: params.parentName.trim(),
    parentEmail: params.parentEmail.trim().toLowerCase(),
    parentPhone: params.parentPhone.trim(),
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  loadConsentsFromDisk();
  memoryConsents.set(record.token, record);
  persistConsentsToDisk();
  await kvSet(`mailvet:parent_consent:${record.token}`, JSON.stringify(record));
  return record;
}

export async function getPendingParentConsent(
  token: string
): Promise<PendingParentConsent | null> {
  const clean = token.trim();
  if (!clean) return null;
  const kvRaw = await kvGet(`mailvet:parent_consent:${clean}`);
  if (kvRaw) {
    try {
      return JSON.parse(kvRaw) as PendingParentConsent;
    } catch {
      // Fall through
    }
  }
  loadConsentsFromDisk();
  return memoryConsents.get(clean) ?? null;
}

export async function decideParentConsent(
  token: string,
  decision: "approve" | "reject"
): Promise<{
  record: PendingParentConsent | null;
  account: StudentAccount | null;
}> {
  const rec = await getPendingParentConsent(token);
  if (!rec) return { record: null, account: null };

  const now = new Date().toISOString();
  const updated: PendingParentConsent = {
    ...rec,
    status: decision === "approve" ? "approved" : "rejected",
    decidedAt: now,
  };
  loadConsentsFromDisk();
  memoryConsents.set(updated.token, updated);
  persistConsentsToDisk();
  await kvSet(
    `mailvet:parent_consent:${updated.token}`,
    JSON.stringify(updated)
  );

  if (decision !== "approve") {
    return { record: updated, account: null };
  }

  const existing = await findStudentByEmail(updated.childEmail);
  if (existing) {
    return { record: updated, account: existing };
  }

  const created = await createStudentAccount(
    updated.childEmail,
    updated.childName,
    "",
    {
      dateOfBirth: updated.dob,
      ageVerified18Plus: false,
      parentConsent: true,
      parentEmail: updated.parentEmail,
      parentName: updated.parentName,
      parentPhone: updated.parentPhone,
      consentTimestamp: now,
      marketingOptIn: false, // Never enable marketing/tracking for minors
      passwordHashOverride: updated.childPasswordHash,
    }
  );
  return { record: updated, account: created };
}

export async function unsubscribeStudentByEmail(email: string): Promise<boolean> {
  const normalized = email.trim().toLowerCase();
  const existing = await findStudentByEmail(normalized);
  if (!existing) return false;
  const updated: StudentAccount = {
    ...existing,
    marketingOptIn: false,
  };
  loadAccountsFromDisk();
  memoryAccounts.set(normalized, updated);
  persistAccountsToDisk();
  await kvSet(`mailvet:student:${normalized}`, JSON.stringify(updated));
  return true;
}

export function signStudentToken(student: PublicStudent): string {
  const exp = Date.now() + 30 * 24 * 60 * 60 * 1000; // 30 days
  const payload = Buffer.from(
    JSON.stringify({ id: student.id, email: student.email, name: student.name, exp })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyStudentToken(token: string): PublicStudent | null {
  try {
    const [payload, sig] = token.split(".");
    if (!payload || !sig) return null;
    const expected = crypto
      .createHmac("sha256", getSigningSecret())
      .update(payload)
      .digest("base64url");
    if (sig.length !== expected.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return null;
    }
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf-8")
    ) as PublicStudent & { exp: number };
    if (!decoded.id || !decoded.email || decoded.exp <= Date.now()) {
      return null;
    }
    return { id: decoded.id, email: decoded.email, name: decoded.name };
  } catch {
    return null;
  }
}

export function getStudentFromRequest(req: NextRequest): PublicStudent | null {
  const token = req.cookies.get(STUDENT_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyStudentToken(token);
}

export function setStudentCookie(
  res: NextResponse,
  student: PublicStudent
): void {
  const token = signStudentToken(student);
  res.cookies.set(STUDENT_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  });
}

export function clearStudentCookie(res: NextResponse): void {
  res.cookies.set(STUDENT_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}
