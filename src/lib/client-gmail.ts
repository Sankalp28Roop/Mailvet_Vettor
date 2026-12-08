"use client";

export type GmailTimeframe = "1d" | "7d" | "14d" | "30d";

export type OpportunityTag =
  | "Internship"
  | "Full-Time"
  | "Placement"
  | "Hackathon"
  | "Interview/OA"
  | "Scholarship"
  | "Opportunity";

export interface FetchedGmailMessage {
  id: string;
  subject: string;
  sender: string;
  date: string;
  body: string;
  isRelevant?: boolean;
  tag?: OpportunityTag;
}

const GMAIL_TOKEN_SESSION_KEY = "mailvet_gmail_token_session";

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: {
              access_token?: string;
              error?: string;
            }) => void;
          }) => {
            requestAccessToken: (opts?: { prompt?: string }) => void;
          };
          revoke?: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

export function loadGmailToken(): string {
  if (typeof window === "undefined") return "";
  try {
    return sessionStorage.getItem(GMAIL_TOKEN_SESSION_KEY) || "";
  } catch {
    return "";
  }
}

export function saveGmailToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    if (token) {
      sessionStorage.setItem(GMAIL_TOKEN_SESSION_KEY, token);
    } else {
      sessionStorage.removeItem(GMAIL_TOKEN_SESSION_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearGmailToken(token?: string): void {
  saveGmailToken("");
  if (token && typeof window !== "undefined") {
    try {
      window.google?.accounts?.oauth2?.revoke?.(token);
    } catch {
      // Ignore revoke errors
    }
  }
}

export function loadGisScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("Browser environment required."));
      return;
    }
    if (window.google?.accounts?.oauth2) {
      resolve();
      return;
    }
    const existing = document.querySelector(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () =>
        reject(new Error("Failed to load Google Identity Services."))
      );
      return;
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error("Failed to load Google Identity Services."));
    document.head.appendChild(script);
  });
}

export async function requestGmailAccessToken(
  clientId: string
): Promise<string> {
  await loadGisScript();
  return new Promise((resolve, reject) => {
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      reject(new Error("Google Identity Services failed to initialize."));
      return;
    }
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: "https://www.googleapis.com/auth/gmail.readonly",
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(
            new Error(
              resp.error || "Gmail OAuth consent was cancelled or denied."
            )
          );
          return;
        }
        saveGmailToken(resp.access_token);
        resolve(resp.access_token);
      },
    });
    client.requestAccessToken({ prompt: "consent" });
  });
}

function decodeBase64Url(encoded: string): string {
  try {
    const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder("utf-8").decode(bytes);
  } catch {
    return "";
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

interface GmailPayloadPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPayloadPart[];
}

function extractBodyFromPayload(payload?: GmailPayloadPart): string {
  if (!payload) return "";
  if (payload.mimeType === "text/plain" && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  if (payload.parts) {
    for (const part of payload.parts) {
      const plain = extractBodyFromPayload(part);
      if (plain) return plain;
    }
    for (const part of payload.parts) {
      if (part.mimeType === "text/html" && part.body?.data) {
        return stripHtml(decodeBase64Url(part.body.data));
      }
    }
  }
  if (payload.mimeType === "text/html" && payload.body?.data) {
    return stripHtml(decodeBase64Url(payload.body.data));
  }
  return "";
}

export async function fetchGmailOpportunities(
  accessToken: string,
  timeframe: GmailTimeframe
): Promise<FetchedGmailMessage[]> {
  const query = `newer_than:${timeframe} (internship OR intern OR hiring OR "software engineer" OR placement OR "off-campus" OR job OR opportunity OR scholarship OR hackathon OR interview OR assessment OR recruiter) -category:promotions -category:social`;

  const listUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent(
    query
  )}&maxResults=15`;

  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (listRes.status === 401) {
    clearGmailToken(accessToken);
    throw new Error("Gmail session expired. Please reconnect Gmail.");
  }

  if (!listRes.ok) {
    throw new Error(`Gmail API error (${listRes.status}).`);
  }

  const listData = (await listRes.json()) as {
    messages?: Array<{ id: string }>;
  };

  const ids = (listData.messages ?? []).slice(0, 12).map((m) => m.id);
  if (ids.length === 0) return [];

  const details = await Promise.all(
    ids.map(async (id): Promise<FetchedGmailMessage | null> => {
      const msgRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
          id
        )}?format=full`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!msgRes.ok) return null;
      const msg = (await msgRes.json()) as {
        id: string;
        snippet?: string;
        payload?: GmailPayloadPart & {
          headers?: Array<{ name: string; value: string }>;
        };
      };

      const headers = msg.payload?.headers ?? [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name.toLowerCase() === name.toLowerCase())
          ?.value ?? "";

      const body =
        extractBodyFromPayload(msg.payload).trim() || msg.snippet || "";

      return {
        id: msg.id,
        subject: getHeader("Subject") || "(No Subject)",
        sender: getHeader("From") || "Unknown Sender",
        date: getHeader("Date").slice(0, 16) || "Recent",
        body: body.slice(0, 18000),
      };
    })
  );

  return details.filter((m): m is FetchedGmailMessage => Boolean(m));
}

export function getDemoInboxMessages(): FetchedGmailMessage[] {
  return [
    {
      id: "demo-1",
      subject:
        "Invitation to Interview: Senior Full-Stack AI Engineer — Meridian Labs",
      sender: "Maya Patel <maya.patel@meridianlabs.example>",
      date: "Today, 10:15 AM",
      body: `Hi Alex,\n\nWe're building an AI-native compliance copilot at Meridian Labs (Series A, $18M raised) and would love to invite you to fast-track into a 30-minute technical screen for our Senior Full-Stack AI Engineer role.\n\nRequirements:\n- 4+ years TypeScript, React, Next.js (App Router)\n- LLM API integration (structured JSON outputs, evals, or RAG)\n- Python (FastAPI) or Node.js with PostgreSQL\n- Preferred: Kubernetes & Rust\n- Hybrid 3 days/week in San Francisco SoMa\n\nCompensation: $195,000 – $225,000 + 0.35% – 0.60% equity.\nPriority review closes December 18, 2026.`,
    },
    {
      id: "demo-2",
      subject:
        "[Campus Placement] Summer 2027 Software Engineering Internship (PPO) — Kinetix Cloud",
      sender: "Placement Cell <placements@university.edu>",
      date: "Yesterday",
      body: `Dear Students,\n\nKinetix Cloud is hiring Software Engineering Interns (6 months, Internship-to-PPO) for their AI Platform team.\n\nEligibility: B.Tech / B.E. graduates (skill-first, open to recent grads).\nSkills: TypeScript, Next.js, Python, Docker, REST APIs.\nStipend: $2,800/mo.\nOnline Assessment Window: December 14, 2026.`,
    },
    {
      id: "demo-3",
      subject: "Global AI Agents Hackathon 2026 — $50,000 Prize Pool",
      sender: "DevPost Events <events@devpost.example>",
      date: "2 days ago",
      body: `Build autonomous multi-agent workflows using Gemini 2.5 Flash. Submissions due December 22, 2026. Open to students and working engineers worldwide.`,
    },
    {
      id: "demo-4",
      subject: "URGENT: Pay ₹1,999 Registration Fee for Guaranteed MNC Internship",
      sender: "hr.campus.fasttrack@gmail.com",
      date: "3 days ago",
      body: `Congratulations! You are shortlisted for a 100% guaranteed Software Engineer Internship. Pay ₹1,999 training & registration fee via WhatsApp link bit.ly/fast-intern-pay to confirm your seat today.`,
    },
    {
      id: "demo-5",
      subject: "Weekly Tech Digest: 10 CSS Tricks You Missed",
      sender: "Frontend Weekly <newsletter@cssdigest.example>",
      date: "4 days ago",
      body: `Check out this week's top articles on CSS grid, container queries, and typography trends. Unsubscribe anytime.`,
    },
  ];
}
