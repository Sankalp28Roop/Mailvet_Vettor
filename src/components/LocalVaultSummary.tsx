"use client";

import {
  CheckCircle2,
  Eye,
  FileText,
  History,
  Image as ImageIcon,
  KeyRound,
  PenTool,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import type {
  LocalAiConfig,
  LocalFaceVerification,
  SignatureInputMode,
} from "@/lib/local-vault";

interface LocalVaultSummaryProps {
  resumeText: string;
  resumeFileName: string | null;
  resumeUpdatedAt?: string;
  onRemoveResume: () => void;
  onFocusAnalyst: () => void;
  photoDataUrl: string;
  photoFileName: string | null;
  faceVerification: LocalFaceVerification | null;
  onRemovePhoto: () => void;
  signatureDataUrl: string;
  signatureMode: SignatureInputMode;
  onRemoveSignature: () => void;
  aiConfig: LocalAiConfig;
  onOpenKeysGuide: () => void;
  historyCount: number;
  onOpenHistory: () => void;
}

function formatCharCompact(len: number): string {
  if (len >= 1000) {
    return `${(len / 1000).toFixed(1)}k chars`;
  }
  return `${len} chars`;
}

export function LocalVaultSummary({
  resumeText,
  resumeFileName,
  resumeUpdatedAt,
  onRemoveResume,
  onFocusAnalyst,
  photoDataUrl,
  photoFileName,
  faceVerification,
  onRemovePhoto,
  signatureDataUrl,
  signatureMode,
  onRemoveSignature,
  aiConfig,
  onOpenKeysGuide,
  historyCount,
  onOpenHistory,
}: LocalVaultSummaryProps) {
  const [viewResumeOpen, setViewResumeOpen] = useState(false);

  const hasResume = resumeText.trim().length > 0;
  const hasPhoto = photoDataUrl.length > 0;
  const hasSignature = signatureDataUrl.length > 0;

  const apiStatusLabel =
    aiConfig.provider === "ollama"
      ? "Ollama"
      : aiConfig.geminiKey.trim()
        ? "Gemini Ready"
        : "Not Set";

  const apiConfigured =
    aiConfig.provider === "ollama" || aiConfig.geminiKey.trim().length > 0;

  return (
    <>
      <div className="rounded-xl border border-[#26262B] bg-[#0E0E10] p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#FAFAFA]">
            <ShieldCheck className="h-4 w-4 text-[#E5C158]" />
            My Local Vault
          </span>
          <span className="rounded-full border border-[#26262B] bg-[#141417] px-2 py-0.5 text-[11px] font-medium text-[#A1A1AA]">
            On Device
          </span>
        </div>

        <div className="mt-3 space-y-2.5">
          {/* 1. Resume */}
          <div className="rounded-lg border border-[#26262B] bg-[#141417] p-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-2">
                {hasResume ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#6B7280]" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#FAFAFA]">Resume</p>
                  {hasResume ? (
                    <p
                      className="truncate text-xs text-[#A1A1AA]"
                      title={resumeFileName || "Pasted Resume Text"}
                    >
                      {resumeFileName || "Pasted Resume"} ·{" "}
                      {formatCharCompact(resumeText.length)}
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={onFocusAnalyst}
                      className="text-xs text-[#E5C158] hover:underline"
                    >
                      Upload or paste
                    </button>
                  )}
                </div>
              </div>

              {hasResume && (
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setViewResumeOpen(true)}
                    title="View saved resume text"
                    className="inline-flex items-center gap-1 rounded-md border border-[#26262B] bg-[#0E0E10] px-1.5 py-1 text-[11px] font-medium text-[#D4D4D8] transition hover:border-[#E5C158]/40 hover:text-[#FAFAFA]"
                  >
                    <Eye className="h-3 w-3" />
                    View
                  </button>
                  <button
                    type="button"
                    onClick={onRemoveResume}
                    title="Remove saved resume"
                    aria-label="Remove saved resume"
                    className="rounded-md p-1 text-[#A1A1AA] transition hover:bg-rose-950/40 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 2. Photo */}
          <div className="rounded-lg border border-[#26262B] bg-[#141417] p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                {hasPhoto ? (
                  <img
                    src={photoDataUrl}
                    alt={photoFileName || "Candidate thumbnail"}
                    className="h-7 w-7 shrink-0 rounded-md border border-[#E5C158]/35 object-cover"
                  />
                ) : (
                  <ImageIcon className="h-4 w-4 shrink-0 text-[#6B7280]" />
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {hasPhoto && (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    )}
                    <p className="text-xs font-semibold text-[#FAFAFA]">Photo</p>
                  </div>
                  {hasPhoto ? (
                    <span
                      className={`inline-block rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                        faceVerification?.verified
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-amber-500/15 text-[#E5C158]"
                      }`}
                    >
                      {faceVerification?.verified ? "Verified" : "Unverified"}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={onFocusAnalyst}
                      className="text-xs text-[#A1A1AA] hover:text-[#E5C158]"
                    >
                      Not uploaded
                    </button>
                  )}
                </div>
              </div>

              {hasPhoto && (
                <button
                  type="button"
                  onClick={onRemovePhoto}
                  title="Remove saved photograph"
                  aria-label="Remove saved photograph"
                  className="shrink-0 rounded-md p-1 text-[#A1A1AA] transition hover:bg-rose-950/40 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* 3. Signature */}
          <div className="rounded-lg border border-[#26262B] bg-[#141417] p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                {hasSignature ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <PenTool className="h-4 w-4 shrink-0 text-[#6B7280]" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#FAFAFA]">
                    Signature
                  </p>
                  {hasSignature ? (
                    <div className="mt-1 flex items-center gap-2">
                      <div className="h-5 w-14 overflow-hidden rounded border border-[#26262B] bg-white px-1">
                        <img
                          src={signatureDataUrl}
                          alt="Saved signature preview"
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <span className="text-[11px] capitalize text-[#A1A1AA]">
                        {signatureMode}
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={onFocusAnalyst}
                      className="text-xs text-[#A1A1AA] hover:text-[#E5C158]"
                    >
                      Not saved
                    </button>
                  )}
                </div>
              </div>

              {hasSignature && (
                <button
                  type="button"
                  onClick={onRemoveSignature}
                  title="Remove saved signature"
                  aria-label="Remove saved signature"
                  className="shrink-0 rounded-md p-1 text-[#A1A1AA] transition hover:bg-rose-950/40 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* 4. API Key & 5. Saved Reports */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenKeysGuide}
              className="flex flex-col items-start rounded-lg border border-[#26262B] bg-[#141417] p-2.5 text-left transition hover:border-[#E5C158]/40"
            >
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A1A1AA]">
                <KeyRound className="h-3 w-3 text-[#E5C158]" />
                API Key
              </span>
              <span
                className={`mt-1 text-xs font-semibold ${
                  apiConfigured ? "text-emerald-300" : "text-[#E5C158]"
                }`}
              >
                {apiStatusLabel}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenHistory}
              className="flex flex-col items-start rounded-lg border border-[#26262B] bg-[#141417] p-2.5 text-left transition hover:border-[#E5C158]/40"
            >
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A1A1AA]">
                <History className="h-3 w-3 text-[#E5C158]" />
                Reports
              </span>
              <span className="mt-1 text-xs font-semibold text-[#FAFAFA]">
                {historyCount} saved
              </span>
            </button>
          </div>
        </div>

        <p className="mt-3 border-t border-[#26262B] pt-2.5 text-[11px] leading-relaxed text-[#71717A]">
          Stored only in this browser — persists across refreshes.
        </p>
      </div>

      {/* Resume Viewer Modal */}
      {viewResumeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Saved Resume Preview"
        >
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-[#26262B] bg-[#0E0E10] p-6 shadow-2xl shadow-black/70">
            <div className="flex items-start justify-between gap-3 border-b border-[#26262B] pb-4">
              <div>
                <h3 className="text-base font-semibold text-[#FAFAFA]">
                  {resumeFileName || "Saved Resume Text"}
                </h3>
                <p className="mt-0.5 text-xs text-[#A1A1AA]">
                  {resumeText.length.toLocaleString()} characters
                  {resumeUpdatedAt
                    ? ` • Saved ${new Date(resumeUpdatedAt).toLocaleString()}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewResumeOpen(false)}
                aria-label="Close resume preview"
                className="rounded-lg border border-[#26262B] bg-[#141417] p-1.5 text-[#A1A1AA] transition hover:text-[#FAFAFA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <pre className="mt-4 flex-1 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#26262B] bg-[#141417] p-4 font-mono text-xs leading-relaxed text-[#D4D4D8]">
              {resumeText}
            </pre>
          </div>
        </div>
      )}
    </>
  );
}
