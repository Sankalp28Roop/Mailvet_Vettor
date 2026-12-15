"use client";

import Image from "next/image";
import {
  Bot,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Printer,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { useState } from "react";
import { useAppLanguage } from "@/components/LanguageProvider";
import { SoftLockCard } from "@/components/SoftLockCard";
import {
  buildApplyBundleClient,
  tailorResumeClient,
} from "@/lib/client-gemini";
import type { LocalAiConfig } from "@/lib/local-vault";
import type {
  ApplyQueueBundle,
  JobListing,
  TailoredResumeResult,
} from "@/types/jobs";

interface TailorDrawerProps {
  job: JobListing | null;
  mode: "manual" | "queue";
  isPro: boolean;
  photoVerified: boolean;
  photoDataUrl: string;
  signatureDataUrl: string;
  resumeText: string;
  aiConfig: LocalAiConfig;
  onRequireAiKey: (reason: string) => void;
  onOpenPricing: () => void;
  onClose: () => void;
  onProceedToReceipt: (company: string, role: string, summary: string) => void;
}

export function TailorDrawer({
  job,
  mode,
  isPro,
  photoVerified,
  photoDataUrl,
  signatureDataUrl,
  resumeText,
  aiConfig,
  onRequireAiKey,
  onOpenPricing,
  onClose,
  onProceedToReceipt,
}: TailorDrawerProps) {
  const { lang } = useAppLanguage();
  const [tailored, setTailored] = useState<TailoredResumeResult | null>(null);
  const [bundle, setBundle] = useState<ApplyQueueBundle | null>(null);
  const [includePhotoAndSig, setIncludePhotoAndSig] = useState(
    Boolean(photoDataUrl || signatureDataUrl)
  );
  const [isLoadingTailor, setIsLoadingTailor] = useState(false);
  const [isLoadingQueue, setIsLoadingQueue] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCover, setCopiedCover] = useState(false);
  const [copiedLinkedin, setCopiedLinkedin] = useState(false);
  const [copiedColdEmail, setCopiedColdEmail] = useState(false);
  const [copiedBundle, setCopiedBundle] = useState(false);

  if (!job) return null;

  const bypassFaceCheck =
    process.env.NEXT_PUBLIC_BYPASS_FACE_CHECK === "true";
  const proUnlocked = isPro && (photoVerified || bypassFaceCheck);
  const needsFaceVerifyOnly = isPro && !photoVerified && !bypassFaceCheck;

  const handleTailor = async () => {
    setError(null);
    if (aiConfig.provider === "gemini" && !aiConfig.geminiKey.trim()) {
      onRequireAiKey(
        "Enter your Gemini API key (or switch to Local Ollama) to tailor your resume directly in your browser."
      );
      return;
    }

    setIsLoadingTailor(true);
    try {
      const result = await tailorResumeClient(resumeText, job, aiConfig, lang);
      setTailored(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tailoring failed.");
    } finally {
      setIsLoadingTailor(false);
    }
  };

  const handleQueueForExtension = () => {
    setError(null);
    setIsLoadingQueue(true);
    try {
      const nextBundle = buildApplyBundleClient({
        resumeText,
        job,
        tailored,
      });
      if (includePhotoAndSig) {
        (nextBundle as ApplyQueueBundle & {
          candidatePhotoDataUrl?: string;
          candidateSignatureDataUrl?: string;
        }).candidatePhotoDataUrl = photoDataUrl || undefined;
        (nextBundle as ApplyQueueBundle & {
          candidatePhotoDataUrl?: string;
          candidateSignatureDataUrl?: string;
        }).candidateSignatureDataUrl = signatureDataUrl || undefined;
      }
      setBundle(nextBundle);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Queue bundling failed.");
    } finally {
      setIsLoadingQueue(false);
    }
  };

  const downloadMarkdown = () => {
    if (!tailored) return;
    const blob = new Blob([tailored.tailored_markdown], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${job.company.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-tailored-resume.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printTailoredPdf = () => {
    if (!tailored) return;
    const win = window.open("", "_blank");
    if (!win) return;
    const photoHtml =
      includePhotoAndSig && photoDataUrl
        ? `<img src="${photoDataUrl}" alt="Candidate Photo" style="width:76px;height:76px;object-fit:cover;border-radius:8px;border:1px solid #cbd5e1;" />`
        : "";
    const sigHtml =
      includePhotoAndSig && signatureDataUrl
        ? `<div style="margin-top:28px;border-top:1px solid #e2e8f0;padding-top:14px;"><img src="${signatureDataUrl}" alt="Signature" style="height:48px;object-fit:contain;" /><div style="font-size:11px;color:#64748b;margin-top:4px;">Candidate Signature</div></div>`
        : "";
    win.document.write(`
      <html>
        <head>
          <title>${job.company} — ${job.title} Tailored Resume</title>
          <style>
            body { font-family: system-ui, sans-serif; max-width: 780px; margin: 32px auto; padding: 0 20px; color: #0f172a; line-height: 1.5; }
            pre { white-space: pre-wrap; font-family: system-ui, sans-serif; font-size: 13px; }
          </style>
        </head>
        <body>
          ${photoHtml ? `<div style="display:flex;justify-content:flex-end;margin-bottom:12px;">${photoHtml}</div>` : ""}
          <pre>${tailored.tailored_markdown.replace(/</g, "&lt;")}</pre>
          ${sigHtml}
        </body>
      </html>
    `);
    win.document.close();
    win.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-[#26262B] bg-[#050505] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#26262B] px-6 py-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5C158]/35 bg-[#141417] px-3 py-0.5 text-xs font-medium text-[#E5C158]">
              {mode === "queue"
                ? "AI Assisted / Auto-Apply Mode"
                : "Manual Apply + ATS Tailor"}
            </span>
            <h2 className="mt-1.5 text-base sm:text-lg font-semibold text-[#FAFAFA]">
              {job.title}
            </h2>
            <p className="text-sm text-[#A1A1AA]">
              {job.company} &bull; {job.location}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg p-1.5 text-[#A1A1AA] hover:bg-[#18181B] hover:text-[#FAFAFA]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Job Description */}
          <div className="rounded-xl border border-[#26262B] bg-[#0E0E10] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
              Job Description &amp; Requirements
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#D4D4D8]">
              {job.description}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {job.requirements.map((req) => (
                <span
                  key={req}
                  className="rounded-md border border-[#26262B] bg-[#141417] px-2.5 py-0.5 text-xs text-[#D4D4D8]"
                >
                  {req}
                </span>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleTailor}
              disabled={isLoadingTailor}
              className="btn-gold-shimmer inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-4 py-2.5 text-xs font-semibold text-[#09090B] shadow-[0_0_18px_rgba(212,175,55,0.22)] transition disabled:opacity-60"
            >
              {isLoadingTailor ? (
                <>
                  <span className="relative flex h-4 w-4 items-center justify-center">
                    <span className="absolute inset-0 animate-ping rounded-full bg-[#09090B]/35" />
                    <Image
                      src="/logo.png"
                      alt=""
                      width={16}
                      height={16}
                      className="relative h-4 w-4 rounded object-cover"
                    />
                  </span>
                  Tailoring Resume...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Generate ATS-Tailored Resume
                </>
              )}
            </button>

            {proUnlocked ? (
              <button
                type="button"
                onClick={handleQueueForExtension}
                disabled={isLoadingQueue}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5C158]/40 bg-[#18181B] px-4 py-2.5 text-xs font-semibold text-[#E5C158] transition hover:border-[#E5C158]/70 disabled:opacity-60"
              >
                <Bot className="h-3.5 w-3.5" />
                {isLoadingQueue
                  ? "Bundling Q&A..."
                  : "Bundle for Chrome Extension"}
              </button>
            ) : needsFaceVerifyOnly ? (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-2.5 text-xs font-semibold text-rose-200"
              >
                <Bot className="h-3.5 w-3.5" />
                Verify Webcam in Panel 3 to Unlock
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenPricing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5C158]/40 bg-[#18181B] px-4 py-2.5 text-xs font-semibold text-[#E5C158] transition hover:border-[#E5C158]/70"
              >
                <Bot className="h-3.5 w-3.5" />
                Pro: Auto-Apply Queue
              </button>
            )}

            <a
              href={job.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#26262B] bg-[#16161A] px-4 py-2.5 text-xs font-medium text-[#FAFAFA] transition hover:border-[#3F3F46]"
            >
              External Apply Link
              <ExternalLink className="h-3.5 w-3.5 text-[#E5C158]" />
            </a>
          </div>

          {/* Include Photo & Signature Toggle */}
          {(photoDataUrl || signatureDataUrl) && (
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#26262B] bg-[#141417] px-4 py-2.5 text-xs text-[#D4D4D8]">
              <span>
                Include Photo &amp; Signature on Tailored Resume / Application
                Packet
              </span>
              <input
                type="checkbox"
                checked={includePhotoAndSig}
                onChange={(e) => setIncludePhotoAndSig(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[#2A2A30] bg-[#0E0E10]"
              />
            </label>
          )}

          {/* Tailored Resume Output */}
          {tailored && (
            <div className="space-y-4 rounded-2xl border border-cyan-500/25 bg-slate-900/60 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <FileText className="h-4 w-4 text-cyan-400" />
                  Truthful ATS-Tailored Resume
                </h3>
                <div className="flex items-center gap-2">
                  {proUnlocked ? (
                    <>
                      <button
                        type="button"
                        onClick={downloadMarkdown}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0B0F19] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-cyan-500/50"
                      >
                        <Download className="h-3 w-3" />
                        Download .md
                      </button>
                      <button
                        type="button"
                        onClick={printTailoredPdf}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0B0F19] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-cyan-500/50"
                      >
                        <Printer className="h-3 w-3" />
                        Save / Print PDF
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenPricing}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-medium text-amber-200 hover:bg-amber-500/25"
                    >
                      <Download className="h-3 w-3" />
                      Pro: Download PDF / .md
                    </button>
                  )}
                </div>
              </div>

              {/* Before-vs-After ATS Match Meter */}
              <div className="rounded-xl border border-slate-800 bg-[#0B0F19] p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-300">
                    Before-vs-After ATS Match Meter
                  </span>
                  <span className="font-mono font-bold text-emerald-300">
                    {tailored.match_before}% &rarr; {tailored.match_after}% JD
                    Match
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all"
                    style={{
                      width: `${Math.min(100, Math.max(5, tailored.match_after))}%`,
                    }}
                  />
                </div>
                {tailored.added_honest_keywords?.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-slate-400">
                      Surfaced honest keywords:
                    </span>
                    {tailored.added_honest_keywords.map((kw) => (
                      <span
                        key={kw}
                        className="rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-xs text-cyan-300"
                      >
                        +{kw}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Tailored Summary
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-200">
                  {tailored.tailored_summary}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Highlighted Resume Skills
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {tailored.highlighted_skills.map((s) => (
                    <span
                      key={s}
                      className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-300"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0B0F19] p-3.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Copy-Ready Cover Note
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(tailored.cover_note);
                      setCopiedCover(true);
                      setTimeout(() => setCopiedCover(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-300"
                  >
                    {copiedCover ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy Note
                      </>
                    )}
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-slate-300">
                  {tailored.cover_note}
                </p>
              </div>

              {/* Cold Email & LinkedIn Referral Note (Pro Feature) */}
              {isPro ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-800 bg-[#0B0F19] p-3.5">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                        LinkedIn Referral Note
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(
                            tailored.linkedin_referral_note
                          );
                          setCopiedLinkedin(true);
                          setTimeout(() => setCopiedLinkedin(false), 1800);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] text-cyan-400"
                      >
                        {copiedLinkedin ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        {copiedLinkedin ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <p className="whitespace-pre-line text-xs leading-relaxed text-slate-300">
                      {tailored.linkedin_referral_note}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-[#0B0F19] p-3.5">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
                        Recruiter Cold Email
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(
                            tailored.recruiter_cold_email
                          );
                          setCopiedColdEmail(true);
                          setTimeout(() => setCopiedColdEmail(false), 1800);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] text-indigo-400"
                      >
                        {copiedColdEmail ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        {copiedColdEmail ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <p className="whitespace-pre-line text-xs leading-relaxed text-slate-300">
                      {tailored.recruiter_cold_email}
                    </p>
                  </div>
                </div>
              ) : (
                <SoftLockCard
                  title="Cold Email & LinkedIn Referral Note"
                  description="Generate crisp, non-generic 3-line LinkedIn referral requests and recruiter cold emails grounded in your real projects."
                  onUnlock={onOpenPricing}
                >
                  <div className="grid grid-cols-2 gap-3 p-4">
                    <div className="h-20 rounded-xl border border-slate-800 bg-[#0B0F19]" />
                    <div className="h-20 rounded-xl border border-slate-800 bg-[#0B0F19]" />
                  </div>
                </SoftLockCard>
              )}
            </div>
          )}

          {!isPro && mode === "queue" && (
            <SoftLockCard
              title="AI Assisted / Auto-Apply & Chrome Extension Sync"
              description="Bundle your tailored resume, pre-filled ATS Q&A answers, and application URL directly into the MailVet Chrome Extension."
              onUnlock={onOpenPricing}
            >
              <div className="space-y-2 p-5">
                <p className="text-sm font-semibold text-white">
                  Chrome Extension Apply Bundle Ready
                </p>
                <p className="text-xs text-slate-300">
                  Pre-filled candidate contact info, tailored cover note, and 3
                  ATS Q&amp;A answers ready for 1-click form auto-fill.
                </p>
              </div>
            </SoftLockCard>
          )}

          {/* Chrome Extension Queue Bundle */}
          {bundle && (
            <div className="space-y-3 rounded-2xl border border-indigo-500/30 bg-indigo-500/5 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Bot className="h-4 w-4 text-indigo-400" />
                  Chrome Extension Apply Bundle Ready
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(
                      JSON.stringify(bundle, null, 2)
                    );
                    setCopiedBundle(true);
                    setTimeout(() => setCopiedBundle(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/20 px-3 py-1.5 text-[11px] font-medium text-indigo-200 hover:bg-indigo-500/30"
                >
                  {copiedBundle ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      Copied JSON
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy Extension JSON
                    </>
                  )}
                </button>
              </div>
              <p className="text-xs text-slate-300">
                1. Click <strong>Copy Extension JSON</strong> above. 2. Open the{" "}
                <strong>MailVet Auto-Fill</strong> Chrome Extension, paste the
                bundle, click <strong>Open Apply URL</strong> &rarr;{" "}
                <strong>Auto-Fill Active Tab</strong>, review before submitting,
                and capture your confirmation screenshot.
              </p>
              {bundle.qaAnswers.length > 0 && (
                <div className="space-y-2">
                  {bundle.qaAnswers.map((qa, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-800 bg-[#0B0F19] p-2.5 text-xs"
                    >
                      <p className="font-medium text-slate-200">
                        {qa.question}
                      </p>
                      <p className="mt-1 text-slate-400">{qa.answer}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 px-6 py-3.5">
          <span className="text-xs text-[#6B7280]">
            Zero fabricated claims &bull; Grounded strictly in your resume
          </span>
          <button
            type="button"
            onClick={() =>
              onProceedToReceipt(
                job.company,
                job.title,
                tailored?.tailored_summary || ""
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20"
          >
            <Send className="h-3.5 w-3.5" />
            Log Proof-of-Submission Receipt
          </button>
        </div>
      </div>
    </div>
  );
}
