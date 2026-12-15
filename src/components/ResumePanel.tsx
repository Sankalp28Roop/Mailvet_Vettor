"use client";

import {
  CheckCircle2,
  Database,
  FileText,
  Loader2,
  Type as TypeIcon,
  Upload,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { useAppLanguage } from "@/components/LanguageProvider";
import { parseResumeFileClient } from "@/lib/client-parser";

interface ResumePanelProps {
  mode: "file" | "text";
  onModeChange: (mode: "file" | "text") => void;
  resumeFileName: string | null;
  onParsedResume: (text: string, fileName: string | null, fileSize?: number) => void;
  resumeText: string;
  onTextChange: (text: string) => void;
  saveToIndexedDb: boolean;
  onToggleIndexedDb: (save: boolean) => void;
  onError: (msg: string | null) => void;
}

export function ResumePanel({
  mode,
  onModeChange,
  resumeFileName,
  onParsedResume,
  resumeText,
  onTextChange,
  saveToIndexedDb,
  onToggleIndexedDb,
  onError,
}: ResumePanelProps) {
  const { t } = useAppLanguage();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);

  const handleFile = async (file: File) => {
    setIsParsing(true);
    onError(null);
    try {
      const extracted = await parseResumeFileClient(file);
      onParsedResume(extracted, file.name, file.size);
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "Failed to parse resume file."
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  return (
    <section className="flex flex-col rounded-2xl border border-[#26262B] bg-[#0E0E10] p-6 shadow-2xl shadow-black/40 transition hover:border-[#E5C158]/35 sm:p-7">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#26262B] bg-[#141417] text-[#E5C158]">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#FAFAFA]">
              {t.panels.resumeTitle}
            </h2>
            <p className="text-sm text-[#A1A1AA]">
              {t.panels.resumeSub}
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl border border-[#26262B] bg-[#141417] p-1 text-xs sm:text-sm">
          <button
            type="button"
            onClick={() => onModeChange("file")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${
              mode === "file"
                ? "border border-[#E5C158]/40 bg-[#18181B] text-[#FAFAFA]"
                : "border border-transparent text-[#A1A1AA] hover:text-[#FAFAFA]"
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            {t.panels.uploadFile}
          </button>
          <button
            type="button"
            onClick={() => onModeChange("text")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${
              mode === "text"
                ? "border border-[#E5C158]/40 bg-[#18181B] text-[#FAFAFA]"
                : "border border-transparent text-[#A1A1AA] hover:text-[#FAFAFA]"
            }`}
          >
            <TypeIcon className="h-3.5 w-3.5" />
            {t.panels.pasteText}
          </button>
        </div>
      </div>

      {mode === "file" ? (
        <div className="flex flex-1 flex-col">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            className={`flex flex-1 min-h-[300px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition ${
              isDragging
                ? "border-[#E5C158]/60 bg-[#18181B]"
                : resumeFileName && resumeText
                  ? "border-emerald-500/40 bg-emerald-950/15"
                  : "border-[#2A2A30] bg-[#141417] hover:border-[#E5C158]/35"
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
                e.target.value = "";
              }}
            />

            {isParsing ? (
              <div className="flex flex-col items-center gap-3">
                <Loader2 className="h-8 w-8 animate-spin text-[#E5C158]" />
                <p className="text-sm font-medium text-[#FAFAFA]">
                  Parsing resume locally in your browser...
                </p>
              </div>
            ) : resumeFileName && resumeText ? (
              <div className="flex flex-col items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm font-medium text-[#FAFAFA] break-all">
                    {resumeFileName}
                  </p>
                  <p className="mt-0.5 text-xs text-[#A1A1AA]">
                    Extracted {resumeText.length.toLocaleString()} chars locally
                    &bull; Zero server upload
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onParsedResume("", null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#26262B] bg-[#16161A] px-3 py-1.5 text-xs font-medium text-[#FAFAFA] transition hover:border-rose-500/40 hover:text-rose-300"
                >
                  <X className="h-3.5 w-3.5" />
                  Remove file
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#26262B] bg-[#18181B] text-[#E5C158]">
                  <Upload className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-base font-medium text-[#FAFAFA]">
                    Drop your resume here, or{" "}
                    <span className="text-[#E5C158] underline decoration-[#E5C158]/40 underline-offset-4">
                      browse
                    </span>
                  </p>
                  <p className="mt-2 text-sm text-[#A1A1AA]">
                    Supports <span className="font-mono text-[#FAFAFA]">.pdf</span>,{" "}
                    <span className="font-mono text-[#FAFAFA]">.docx</span>,{" "}
                    <span className="font-mono text-[#FAFAFA]">.txt</span>,{" "}
                    <span className="font-mono text-[#FAFAFA]">.md</span> &bull; Max 5
                    MB
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col">
          <textarea
            value={resumeText}
            onChange={(e) => onTextChange(e.target.value)}
            placeholder="Paste your plain-text or Markdown resume here (experience, education, skills, certifications)..."
            className="min-h-[300px] flex-1 resize-y rounded-xl border border-[#2A2A30] bg-[#141417] p-4 font-mono text-sm sm:text-[15px] leading-relaxed text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
          />
          <div className="mt-2.5 flex items-center justify-between text-xs sm:text-sm text-[#A1A1AA]">
            <span>Tip: Include concrete years, tools, and degrees.</span>
            <span className="font-mono">
              {resumeText.length.toLocaleString()} chars
            </span>
          </div>
        </div>
      )}

      {/* Opt-in IndexedDB Local Vault Toggle */}
      <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#26262B] bg-[#141417] px-3.5 py-2.5 text-xs sm:text-sm text-[#A1A1AA]">
        <span className="inline-flex items-center gap-2">
          <Database className="h-3.5 w-3.5 text-[#E5C158]" />
          <span>{t.panels.saveIndexedDb}</span>
        </span>
        <input
          type="checkbox"
          checked={saveToIndexedDb}
          onChange={(e) => onToggleIndexedDb(e.target.checked)}
          className="h-3.5 w-3.5 rounded border-[#2A2A30] bg-[#0E0E10]"
        />
      </label>
    </section>
  );
}
