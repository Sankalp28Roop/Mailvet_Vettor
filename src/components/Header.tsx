"use client";

import Image from "next/image";
import {
  Crown,
  FileText,
  KeyRound,
  ShieldCheck,
  X,
} from "lucide-react";
import { useState } from "react";
import { useAppLanguage } from "@/components/LanguageProvider";
import type { AiProviderMode } from "@/lib/local-vault";

interface HeaderProps {
  provider: AiProviderMode;
  hasCustomKey: boolean;
  ollamaModel: string;
  plan: "free" | "sprint" | "pro";
  onOpenByok: () => void;
  onClearKey: () => void;
  onOpenPricing: () => void;
}

export function Header({
  provider,
  hasCustomKey,
  ollamaModel,
  plan,
  onOpenByok,
  onClearKey,
  onOpenPricing,
}: HeaderProps) {
  const [showPrivacyPopover, setShowPrivacyPopover] = useState(false);
  const { t } = useAppLanguage();

  const aiBadgeLabel =
    provider === "ollama"
      ? `Ollama (${ollamaModel || "llama3.1"})`
      : hasCustomKey
        ? "Gemini Direct"
        : "Local Demo";

  const isAiReady = provider === "ollama" || hasCustomKey;

  return (
    <header className="sticky top-0 z-30 w-full border-b border-[#26262B] bg-[#050505]/90 backdrop-blur-md">
      <div className="flex w-full items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-6 sm:py-3">
        {/* Far Left: Logo + Wordmark */}
        <div className="flex min-w-0 shrink-0 items-center gap-2.5 sm:gap-3">
          <div className="btn-gold-shimmer relative h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-[#E5C158]/30 bg-[#050505] shadow-[0_0_16px_rgba(229,193,88,0.18)] transition hover:border-[#E5C158]/60 sm:h-10 sm:w-10">
            <Image
              src="/logo.png"
              alt="MailVet Logo"
              width={40}
              height={40}
              priority
              className="h-full w-full object-cover"
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-tight text-[#FAFAFA] sm:text-xl">
                MailVet
              </span>
              <span className="hidden rounded-md border border-[#E5C158]/30 bg-[#141417] px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-[#E5C158] sm:inline-block">
                {t.header.localFirstBadge}
              </span>
            </div>
            <p className="hidden text-xs sm:text-[13px] text-[#A1A1AA] lg:block">
              {t.header.subtitle}
            </p>
          </div>
        </div>

        {/* Far Right: Single-Row Controls */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2">
          {/* Interactive Verifiable Privacy Pill */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowPrivacyPopover((prev) => !prev)}
              aria-label="Verify Your Privacy"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#26262B] bg-[#141417] px-2.5 py-1.5 text-xs font-medium text-[#D4D4D8] transition hover:border-[#E5C158]/45 sm:px-3.5 sm:py-2 sm:text-sm"
            >
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#E5C158]" />
              <span className="hidden xl:inline">
                {t.header.privacyPillFull}
              </span>
              <span className="hidden md:inline xl:hidden">
                {t.header.privacyPillShort}
              </span>
            </button>

            {showPrivacyPopover && (
              <div className="fixed left-3 right-3 top-14 z-50 rounded-2xl border border-[#E5C158]/40 bg-[#0E0E10] p-4 shadow-2xl shadow-black/80 sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[#E5C158]" />
                    <h3 className="text-xs font-semibold text-[#FAFAFA]">
                      Verify Your Privacy
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPrivacyPopover(false)}
                    className="rounded p-0.5 text-[#A1A1AA] hover:text-[#FAFAFA]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
                  Open <strong className="text-[#FAFAFA]">DevTools &rarr; Network</strong>{" "}
                  tab while analyzing. You&apos;ll see your resume, emails, and
                  API key go directly from your browser to{" "}
                  <span className="font-mono text-[#E5C158]">
                    generativelanguage.googleapis.com
                  </span>{" "}
                  (or local Ollama)—never to our servers.
                </p>
              </div>
            )}
          </div>

          {/* Active AI Provider Pill */}
          <span
            className={`hidden items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-2 text-xs sm:text-sm font-medium sm:inline-flex ${
              isAiReady
                ? "border-[#E5C158]/40 bg-[#141417] text-[#E5C158]"
                : "border-[#26262B] bg-[#141417] text-[#A1A1AA]"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isAiReady ? "bg-[#E5C158]" : "bg-[#6B7280]"
              }`}
            />
            {aiBadgeLabel}
          </span>

          {/* Separate Window: Resume Studio & ATS Checker */}
          <a
            href="/resume-studio"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E5C158]/40 bg-[#141417] px-2.5 py-1.5 text-xs font-semibold text-[#E5C158] transition hover:border-[#E5C158] sm:px-3.5 sm:py-2 sm:text-sm"
          >
            <FileText className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="sm:hidden">{t.header.resumeStudioShort}</span>
            <span className="hidden sm:inline">{t.header.resumeStudio}</span>
          </a>

          {/* Use Your Own API Key */}
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={onOpenByok}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#26262B] bg-[#16161A] px-2.5 py-1.5 text-xs font-semibold text-[#FAFAFA] transition hover:border-[#3F3F46] sm:px-4 sm:py-2 sm:text-sm"
            >
              <KeyRound className="h-3.5 w-3.5 text-[#E5C158] sm:h-4 sm:w-4" />
              <span className="sm:hidden">
                {hasCustomKey || provider === "ollama"
                  ? "AI"
                  : t.header.useOwnKeyShort}
              </span>
              <span className="hidden sm:inline">
                {hasCustomKey || provider === "ollama"
                  ? t.header.aiSettings
                  : t.header.useOwnKey}
              </span>
            </button>

            {hasCustomKey && (
              <button
                type="button"
                onClick={onClearKey}
                title="Clear your API key from browser storage"
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-xl border border-rose-500/30 bg-rose-950/30 px-2.5 py-1.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-950/50 sm:px-3 sm:py-2 sm:text-sm"
              >
                <X className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.header.clear}</span>
              </button>
            )}
          </div>

          {/* Gold Upgrade Button */}
          <button
            type="button"
            onClick={onOpenPricing}
            className={`relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition sm:px-4 sm:py-2 sm:text-sm ${
              plan === "free"
                ? "btn-gold-shimmer bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] text-[#09090B] shadow-[0_0_16px_rgba(212,175,55,0.22)]"
                : "border border-[#E5C158]/45 bg-[#18181B] text-[#E5C158]"
            }`}
          >
            <Crown className="h-3.5 w-3.5" />
            {plan === "free"
              ? t.header.upgrade
              : plan === "sprint"
                ? t.header.sprintActive
                : t.header.proActive}
          </button>
        </div>
      </div>
    </header>
  );
}
