"use client";

import { ExternalLink, Scale, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useAppLanguage } from "@/components/LanguageProvider";
import { RulesContent } from "@/components/RulesContent";

export function RulesRegulationsButton() {
  const [open, setOpen] = useState(false);
  const { t } = useAppLanguage();

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5C158]/35 bg-[#141417] px-2.5 py-1 text-xs font-medium text-[#E5C158] transition hover:border-[#E5C158] hover:bg-[#18181B]"
      >
        <Scale className="h-3.5 w-3.5" />
        {t.footer.rules}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rules-modal-title"
        >
          <div className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#26262B] bg-[#0E0E10] text-left shadow-2xl shadow-black/80">
            <div className="flex items-start justify-between gap-3 border-b border-[#26262B] px-5 py-4 sm:px-7 sm:py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E5C158]/35 bg-[#141417] text-[#E5C158]">
                  <Scale className="h-5 w-5" />
                </div>
                <div>
                  <h2
                    id="rules-modal-title"
                    className="text-base font-semibold text-[#FAFAFA] sm:text-lg"
                  >
                    MailVet Rules &amp; Regulations
                  </h2>
                  <p className="text-xs text-[#A1A1AA] sm:text-sm">
                    Official platform rules, study verification &amp; student
                    guidelines
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close rules and regulations"
                className="rounded-lg border border-[#26262B] bg-[#141417] p-1.5 text-[#A1A1AA] transition hover:text-[#FAFAFA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7">
              <RulesContent />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#26262B] px-5 py-3.5 sm:px-7">
              <Link
                href="/rules"
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E5C158] hover:underline"
              >
                Open as full page (/rules)
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="btn-gold-shimmer rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-4 py-2 text-xs font-semibold text-[#09090B] sm:text-sm"
              >
                I Understand
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
