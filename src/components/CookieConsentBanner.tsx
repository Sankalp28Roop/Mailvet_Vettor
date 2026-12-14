"use client";

import { Cookie, Settings2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CONSENT_CHANGED_EVENT,
  loadPrivacyConsent,
  savePrivacyConsent,
} from "@/lib/privacy-consent";

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let active = true;
    const sync = () => {
      if (!active) return;
      const state = loadPrivacyConsent();
      setVisible(state.status === "unset");
    };
    Promise.resolve().then(sync);
    window.addEventListener(CONSENT_CHANGED_EVENT, sync);
    return () => {
      active = false;
      window.removeEventListener(CONSENT_CHANGED_EVENT, sync);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Cookie and privacy consent"
      className="fixed bottom-4 right-4 z-40 w-[calc(100%-2rem)] max-w-md rounded-2xl border border-[#E5C158]/40 bg-[#0E0E10]/95 p-4 shadow-2xl shadow-black/80 backdrop-blur-md sm:bottom-5 sm:right-5 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E5C158]/30 bg-[#141417] text-[#E5C158]">
          <Cookie className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[#FAFAFA]">
            Privacy &amp; Cookie Preferences
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
            MailVet runs 100% locally for your resume &amp; emails and keeps{" "}
            <strong className="text-[#FAFAFA]">session replay OFF</strong>.
            Choose whether to allow optional privacy-safe analytics.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                savePrivacyConsent("accepted", { analyticsEnabled: true });
                setVisible(false);
              }}
              className="btn-gold-shimmer rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-3.5 py-1.5 text-xs font-semibold text-[#09090B]"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={() => {
                savePrivacyConsent("rejected", { analyticsEnabled: false });
                setVisible(false);
              }}
              className="rounded-xl border border-[#26262B] bg-[#16161A] px-3.5 py-1.5 text-xs font-semibold text-[#FAFAFA] transition hover:border-[#3F3F46]"
            >
              Reject
            </button>
            <Link
              href="/cookies"
              className="inline-flex items-center gap-1 rounded-xl border border-[#26262B] bg-[#141417] px-3 py-1.5 text-xs font-medium text-[#E5C158] transition hover:border-[#E5C158]/40"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Manage
            </Link>
          </div>

          <p className="mt-2 inline-flex items-center gap-1 text-[11px] text-[#71717A]">
            <ShieldCheck className="h-3 w-3 text-[#E5C158]" />
            Inputs &amp; personal text are never recorded.
          </p>
        </div>
      </div>
    </div>
  );
}
