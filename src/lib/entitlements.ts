import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { NextRequest, NextResponse } from "next/server";

export type PlanId = "free" | "sprint" | "pro";

export interface EntitlementRecord {
  email: string;
  plan: Exclude<PlanId, "free">;
  expiresAt: string;
  razorpayPaymentId: string;
  createdAt: string;
}

export interface EntitlementContext {
  plan: PlanId;
  isPro: boolean;
  email: string | null;
  expiresAt: string | null;
  freeAnalysesUsed: number;
  freeAnalysesLimit: number;
  freeAnalysesRemaining: number;
  freeTailorUsed: number;
  freeTailorLimit: number;
  freeTailorRemaining: number;
}

export const FREE_ANALYSES_PER_DAY = 3;
export const FREE_TAILOR_PREVIEWS = 1;
export const SESSION_COOKIE_NAME = "mailvet_entitlement";

export const PLAN_CATALOG = {
  free: {
    id: "free" as const,
    name: "Free",
    priceInr: 0,
    amountPaise: 0,
    durationDays: 0,
    label: "₹0",
  },
  sprint: {
    id: "sprint" as const,
    name: "Sprint Pass",
    priceInr: 49,
    amountPaise: 4900,
    durationDays: 7,
    label: "₹49 / 7 days",
  },
  pro: {
    id: "pro" as const,
    name: "Student Pro",
    priceInr: 79,
    amountPaise: 7900,
    durationDays: 30,
    label: "₹79 first month, then ₹99/mo",
  },
};

const STORE_FILE = path.join("/tmp", "mailvet-entitlements.json");
const memoryEntitlements = new Map<string, EntitlementRecord>();
const dailyFreeUsage = new Map<
  string,
  { dateKey: string; analyses: number; tailors: number }
>();

function getUtcDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getSigningSecret(): string {
  return (
    process.env.SESSION_SECRET?.trim() ||
    process.env.RAZORPAY_KEY_SECRET?.trim() ||
    process.env.GEMINI_API_KEY?.trim() ||
    "mailvet-dev-ephemeral-secret"
  );
}

function loadStoreFromDisk() {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, "utf-8");
      const parsed = JSON.parse(raw) as Record<string, EntitlementRecord>;
      for (const [k, v] of Object.entries(parsed)) {
        memoryEntitlements.set(k, v);
      }
    }
  } catch {
    // Ignore disk read errors in read-only environments
  }
}

function persistStoreToDisk() {
  try {
    const obj: Record<string, EntitlementRecord> = {};
    for (const [k, v] of memoryEntitlements.entries()) {
      obj[k] = v;
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(obj, null, 2), "utf-8");
  } catch {
    // Ignore disk write errors in read-only environments
  }
}

export function saveEntitlement(record: EntitlementRecord): void {
  loadStoreFromDisk();
  memoryEntitlements.set(record.email.toLowerCase(), record);
  persistStoreToDisk();
}

export function getEntitlementByEmail(
  email: string
): EntitlementRecord | null {
  loadStoreFromDisk();
  const found = memoryEntitlements.get(email.toLowerCase());
  if (!found) return null;
  if (new Date(found.expiresAt).getTime() <= Date.now()) {
    memoryEntitlements.delete(email.toLowerCase());
    persistStoreToDisk();
    return null;
  }
  return found;
}

interface SessionPayload {
  email: string;
  plan: Exclude<PlanId, "free">;
  expiresAt: string;
}

export function signSessionToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");

  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf-8")
    ) as SessionPayload;
    if (new Date(parsed.expiresAt).getTime() <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setEntitlementCookie(
  response: NextResponse,
  payload: SessionPayload
): void {
  const token = signSessionToken(payload);
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(payload.expiresAt),
  });
}

export function clearEntitlementCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

function getUsageBucket(visitorKey: string) {
  const today = getUtcDateKey();
  const existing = dailyFreeUsage.get(visitorKey);
  if (!existing || existing.dateKey !== today) {
    const fresh = { dateKey: today, analyses: 0, tailors: 0 };
    dailyFreeUsage.set(visitorKey, fresh);
    return fresh;
  }
  return existing;
}

export function getVisitorKey(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "anonymous";
  return ip;
}

export function getEntitlementContext(request: NextRequest): EntitlementContext {
  const cookieToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = cookieToken ? verifySessionToken(cookieToken) : null;

  const visitorKey = getVisitorKey(request);
  const usage = getUsageBucket(visitorKey);

  if (session) {
    return {
      plan: session.plan,
      isPro: true,
      email: session.email,
      expiresAt: session.expiresAt,
      freeAnalysesUsed: usage.analyses,
      freeAnalysesLimit: FREE_ANALYSES_PER_DAY,
      freeAnalysesRemaining: Infinity,
      freeTailorUsed: usage.tailors,
      freeTailorLimit: FREE_TAILOR_PREVIEWS,
      freeTailorRemaining: Infinity,
    };
  }

  return {
    plan: "free",
    isPro: false,
    email: null,
    expiresAt: null,
    freeAnalysesUsed: usage.analyses,
    freeAnalysesLimit: FREE_ANALYSES_PER_DAY,
    freeAnalysesRemaining: Math.max(0, FREE_ANALYSES_PER_DAY - usage.analyses),
    freeTailorUsed: usage.tailors,
    freeTailorLimit: FREE_TAILOR_PREVIEWS,
    freeTailorRemaining: Math.max(0, FREE_TAILOR_PREVIEWS - usage.tailors),
  };
}

export function recordFreeAnalysisUsage(request: NextRequest): void {
  const bucket = getUsageBucket(getVisitorKey(request));
  bucket.analyses += 1;
}

export function recordFreeTailorUsage(request: NextRequest): void {
  const bucket = getUsageBucket(getVisitorKey(request));
  bucket.tailors += 1;
}
