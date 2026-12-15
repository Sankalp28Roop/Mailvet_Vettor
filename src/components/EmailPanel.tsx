"use client";

import {
  CheckSquare,
  Inbox,
  Loader2,
  LogOut,
  Mail,
  Paperclip,
  RefreshCw,
  Sparkles,
  Square,
  Type as TypeIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAppLanguage } from "@/components/LanguageProvider";
import { classifyOpportunitiesClient } from "@/lib/client-gemini";
import {
  clearGmailToken,
  fetchGmailOpportunities,
  getDemoInboxMessages,
  loadGmailToken,
  requestGmailAccessToken,
  type FetchedGmailMessage,
  type GmailTimeframe,
} from "@/lib/client-gmail";
import { MAX_EMAIL_CHARS, parseEmailFileClient } from "@/lib/client-parser";
import type { LocalAiConfig } from "@/lib/local-vault";

interface EmailPanelProps {
  subject: string;
  onSubjectChange: (val: string) => void;
  sender: string;
  onSenderChange: (val: string) => void;
  emailBody: string;
  onEmailBodyChange: (val: string) => void;
  aiConfig: LocalAiConfig;
  isAnalyzing: boolean;
  onAnalyzeEmailItem: (msg: {
    subject: string;
    sender: string;
    body: string;
  }) => Promise<void>;
  onBatchAnalyze: (
    msgs: Array<{ subject: string; sender: string; body: string }>
  ) => Promise<void>;
  onError: (msg: string | null) => void;
}

const TIMEFRAMES: Array<{ value: GmailTimeframe; label: string }> = [
  { value: "1d", label: "Last 24h" },
  { value: "7d", label: "Last 7 days" },
  { value: "14d", label: "Last 14 days" },
  { value: "30d", label: "Last 30 days" },
];

export function EmailPanel({
  subject,
  onSubjectChange,
  sender,
  onSenderChange,
  emailBody,
  onEmailBodyChange,
  aiConfig,
  isAnalyzing,
  onAnalyzeEmailItem,
  onBatchAnalyze,
  onError,
}: EmailPanelProps) {
  const { t } = useAppLanguage();
  const [mode, setMode] = useState<"gmail" | "paste">("gmail");
  const [timeframe, setTimeframe] = useState<GmailTimeframe>("7d");
  const [gmailToken, setGmailToken] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [queue, setQueue] = useState<FetchedGmailMessage[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const googleClientId =
    aiConfig.googleClientId?.trim() ||
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() ||
    "";

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const saved = loadGmailToken();
      if (saved) setGmailToken(saved);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleEmailFile = async (file: File) => {
    try {
      onError(null);
      const parsed = await parseEmailFileClient(file);
      if (parsed.subject) onSubjectChange(parsed.subject);
      if (parsed.sender) onSenderChange(parsed.sender);
      onEmailBodyChange(parsed.body);
      setMode("paste");
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : "Failed to parse the email file. Try pasting the text directly."
      );
    }
  };

  const runClassificationAndSetQueue = async (
    rawMessages: FetchedGmailMessage[]
  ) => {
    const relevant = await classifyOpportunitiesClient(rawMessages, aiConfig);
    setQueue(relevant);
    setSelectedIds(new Set(relevant.map((m) => m.id)));
  };

  const handleConnectAndScan = async () => {
    onError(null);
    if (!googleClientId) {
      await handleDemoInboxScan();
      return;
    }

    setIsScanning(true);
    setIsDemoMode(false);
    try {
      let token = gmailToken;
      if (!token) {
        token = await requestGmailAccessToken(googleClientId);
        setGmailToken(token);
      }
      const rawMessages = await fetchGmailOpportunities(token, timeframe);
      await runClassificationAndSetQueue(rawMessages);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to scan Gmail inbox.";
      if (msg.toLowerCase().includes("expired")) {
        setGmailToken("");
      }
      onError(msg);
    } finally {
      setIsScanning(false);
    }
  };

  const handleDemoInboxScan = async () => {
    onError(null);
    setIsScanning(true);
    setIsDemoMode(true);
    try {
      const rawMessages = getDemoInboxMessages();
      await runClassificationAndSetQueue(rawMessages);
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "Demo inbox scan failed."
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handleDisconnectGmail = () => {
    clearGmailToken(gmailToken);
    setGmailToken("");
    setIsDemoMode(false);
    setQueue([]);
    setSelectedIds(new Set());
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const overLimit = emailBody.length > MAX_EMAIL_CHARS;

  return (
    <section
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) void handleEmailFile(file);
      }}
      className={`flex flex-col rounded-2xl border bg-[#0E0E10] p-6 shadow-2xl shadow-black/40 transition hover:border-[#E5C158]/35 sm:p-7 ${
        isDragging ? "border-[#E5C158]/60 bg-[#18181B]" : "border-[#26262B]"
      }`}
    >
      {/* Header + Dual-Mode Toggle */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#26262B] bg-[#141417] text-[#E5C158]">
            <Mail className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#FAFAFA]">
              {t.panels.emailTitle}
            </h2>
            <p className="text-sm text-[#A1A1AA]">
              {t.panels.emailSub}
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl border border-[#26262B] bg-[#141417] p-1 text-xs sm:text-sm">
          <button
            type="button"
            onClick={() => setMode("gmail")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${
              mode === "gmail"
                ? "border border-[#E5C158]/40 bg-[#18181B] text-[#FAFAFA]"
                : "border border-transparent text-[#A1A1AA] hover:text-[#FAFAFA]"
            }`}
          >
            <Inbox className="h-3.5 w-3.5 text-[#E5C158]" />
            Auto-Scan Gmail
          </button>
          <button
            type="button"
            onClick={() => setMode("paste")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${
              mode === "paste"
                ? "border border-[#E5C158]/40 bg-[#18181B] text-[#FAFAFA]"
                : "border border-transparent text-[#A1A1AA] hover:text-[#FAFAFA]"
            }`}
          >
            <TypeIcon className="h-3.5 w-3.5" />
            Paste / WhatsApp
          </button>
        </div>
      </div>

      {mode === "gmail" ? (
        <div className="flex flex-1 flex-col">
          {/* Controls Row */}
          <div className="mb-4 flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Gmail scan timeframe"
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value as GmailTimeframe)}
              className="rounded-xl border border-[#2A2A30] bg-[#141417] px-3 py-2 text-sm text-[#FAFAFA] focus:border-[#E5C158]/50 focus:outline-none"
            >
              {TIMEFRAMES.map((tf) => (
                <option key={tf.value} value={tf.value}>
                  {tf.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void handleConnectAndScan()}
              disabled={isScanning || isAnalyzing}
              className="btn-gold-shimmer inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-4 py-2 text-sm font-semibold text-[#09090B] shadow-[0_0_16px_rgba(212,175,55,0.2)] transition disabled:opacity-60"
            >
              {isScanning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Scanning &amp; Filtering...
                </>
              ) : gmailToken ? (
                <>
                  <RefreshCw className="h-4 w-4" />
                  Re-Scan Gmail
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Connect Gmail &amp; Auto-Scan
                </>
              )}
            </button>

            {!googleClientId && (
              <button
                type="button"
                onClick={() => void handleDemoInboxScan()}
                disabled={isScanning || isAnalyzing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#26262B] bg-[#16161A] px-3.5 py-2 text-sm font-medium text-[#FAFAFA] transition hover:border-[#E5C158]/40"
              >
                Demo Inbox Mode
              </button>
            )}

            {(gmailToken || isDemoMode) && (
              <button
                type="button"
                onClick={handleDisconnectGmail}
                className="ml-auto inline-flex items-center gap-1 rounded-xl border border-[#26262B] bg-[#16161A] px-3 py-2 text-xs font-medium text-[#A1A1AA] transition hover:border-rose-500/40 hover:text-rose-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                Disconnect
              </button>
            )}
          </div>

          {/* Opportunity Queue List */}
          {queue.length > 0 ? (
            <div className="flex flex-1 flex-col">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#A1A1AA]">
                <span>
                  {isDemoMode ? "Demo Inbox • " : "Gmail Read-Only • "}
                  <strong className="text-[#E5C158]">
                    {queue.length} relevant
                  </strong>{" "}
                  opportunities detected
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={selectedIds.size === 0 || isAnalyzing}
                    onClick={() =>
                      void onBatchAnalyze(
                        queue
                          .filter((m) => selectedIds.has(m.id))
                          .map((m) => ({
                            subject: m.subject,
                            sender: m.sender,
                            body: m.body,
                          }))
                      )
                    }
                    className="rounded-lg border border-[#26262B] bg-[#16161A] px-2.5 py-1 text-xs font-medium text-[#FAFAFA] transition hover:border-[#E5C158]/40 disabled:opacity-50"
                  >
                    Analyze Selected ({selectedIds.size})
                  </button>
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() =>
                      void onBatchAnalyze(
                        queue.map((m) => ({
                          subject: m.subject,
                          sender: m.sender,
                          body: m.body,
                        }))
                      )
                    }
                    className="rounded-lg border border-[#E5C158]/40 bg-[#18181B] px-2.5 py-1 text-xs font-semibold text-[#E5C158] transition hover:border-[#E5C158] disabled:opacity-50"
                  >
                    Auto-Analyze All Relevant ({queue.length})
                  </button>
                </div>
              </div>

              <div className="max-h-[260px] flex-1 space-y-2 overflow-y-auto pr-1">
                {queue.map((msg) => {
                  const checked = selectedIds.has(msg.id);
                  return (
                    <div
                      key={msg.id}
                      className="flex items-start gap-2.5 rounded-xl border border-[#26262B] bg-[#141417] p-3 transition hover:border-[#E5C158]/40"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSelect(msg.id)}
                        aria-label={`Select ${msg.subject}`}
                        className="mt-0.5 text-[#E5C158]"
                      >
                        {checked ? (
                          <CheckSquare className="h-4 w-4" />
                        ) : (
                          <Square className="h-4 w-4 text-[#6B7280]" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void onAnalyzeEmailItem({
                            subject: msg.subject,
                            sender: msg.sender,
                            body: msg.body,
                          })
                        }
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="truncate text-xs font-medium text-[#A1A1AA]">
                            {msg.sender}
                          </span>
                          <span className="rounded-md border border-[#E5C158]/35 bg-[#0E0E10] px-2 py-0.5 text-[11px] font-semibold text-[#E5C158]">
                            {msg.tag || "Opportunity"}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-sm font-semibold text-[#FAFAFA]">
                          {msg.subject}
                        </p>
                        <p className="mt-0.5 text-xs text-[#6B7280]">
                          {msg.date} &bull; Click to run full analysis
                        </p>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex min-h-[245px] flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[#2A2A30] bg-[#141417] p-6 text-center">
              <Inbox className="h-8 w-8 text-[#E5C158]" />
              <p className="mt-3 text-sm font-medium text-[#FAFAFA]">
                100% Client-Side Gmail Opportunity Filter
              </p>
              <p className="mt-1.5 max-w-md text-xs sm:text-sm leading-relaxed text-[#A1A1AA]">
                {googleClientId
                  ? "Click Connect Gmail & Auto-Scan to fetch recent internships, jobs, placements, hackathons, and interviews directly in your browser."
                  : "NEXT_PUBLIC_GOOGLE_CLIENT_ID is not set yet—click Connect Gmail & Auto-Scan or Demo Inbox Mode to preview the filtered queue locally."}
              </p>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="mb-3 flex justify-end">
            <input
              ref={fileInputRef}
              type="file"
              accept=".eml,.txt"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleEmailFile(file);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#26262B] bg-[#16161A] px-3.5 py-2 text-xs font-medium text-[#FAFAFA] transition hover:border-[#3F3F46]"
            >
              <Paperclip className="h-3.5 w-3.5 text-[#E5C158]" />
              Import .eml / .txt
            </button>
          </div>

          <div className="mb-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="email-subject"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#A1A1AA]"
              >
                Subject <span className="text-[#6B7280]">(Optional)</span>
              </label>
              <input
                id="email-subject"
                type="text"
                value={subject}
                onChange={(e) => onSubjectChange(e.target.value)}
                placeholder="e.g. Interview Invitation: Staff Engineer"
                className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3.5 py-2.5 text-sm sm:text-[15px] text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="email-sender"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#A1A1AA]"
              >
                Sender <span className="text-[#6B7280]">(Optional)</span>
              </label>
              <input
                id="email-sender"
                type="text"
                value={sender}
                onChange={(e) => onSenderChange(e.target.value)}
                placeholder="e.g. Recruiter <talent@company.com>"
                className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3.5 py-2.5 text-sm sm:text-[15px] text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-1 flex-col">
            <label
              htmlFor="email-body"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#A1A1AA]"
            >
              Email / Forward Body
            </label>
            <textarea
              id="email-body"
              value={emailBody}
              onChange={(e) => onEmailBodyChange(e.target.value)}
              placeholder="Paste the incoming email or messy WhatsApp / Telegram college placement forward here (auto-cleans emojis & forwarded headers)..."
              className="min-h-[210px] flex-1 resize-y rounded-xl border border-[#2A2A30] bg-[#141417] p-4 text-sm sm:text-[15px] leading-relaxed text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
            />
            <div className="mt-2.5 flex items-center justify-between text-xs sm:text-sm">
              <span className="text-[#6B7280]">
                Supports formal emails, WhatsApp forwards, or .eml drops.
              </span>
              <span
                className={`font-mono ${
                  overLimit ? "font-semibold text-rose-400" : "text-[#6B7280]"
                }`}
              >
                {emailBody.length.toLocaleString()} /{" "}
                {MAX_EMAIL_CHARS.toLocaleString()} chars
              </span>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
