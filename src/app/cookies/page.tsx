"use client";

import { CheckCircle2, Cookie, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { LegalPageShell } from "@/components/LegalPageShell";
import {
  DEFAULT_PRIVACY_CONSENT,
  loadPrivacyConsent,
  savePrivacyConsent,
  type PrivacyConsentState,
} from "@/lib/privacy-consent";

export default function CookiesPage() {
  const [consent, setConsent] = useState<PrivacyConsentState>(
    DEFAULT_PRIVACY_CONSENT
  );
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) setConsent(loadPrivacyConsent());
    });
    return () => {
      active = false;
    };
  }, []);

  const handleToggleAnalytics = (enabled: boolean) => {
    const next = savePrivacyConsent(enabled ? "accepted" : "rejected", {
      analyticsEnabled: enabled,
    });
    setConsent(next);
    setSavedMsg(
      next.isMinorLocked
        ? "Tracking & analytics remain permanently disabled for under-18 accounts."
        : enabled
          ? "Optional analytics enabled (session replay & input capture remain OFF)."
          : "All optional analytics disabled."
    );
    setTimeout(() => setSavedMsg(null), 3500);
  };

  return (
    <LegalPageShell
      title="Cookie Policy & Privacy Settings"
      subtitle="Manage your consent preferences. Session replay and keystroke capture are permanently disabled."
    >
      <section className="space-y-3 rounded-xl border border-[#E5C158]/35 bg-[#141417] p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-base font-semibold text-[#FAFAFA]">
            <Cookie className="h-5 w-5 text-[#E5C158]" />
            Privacy Settings
          </div>
          <span className="rounded-full border border-[#26262B] bg-[#0E0E10] px-3 py-0.5 text-xs font-medium text-[#E5C158]">
            Status: {consent.status}
          </span>
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#26262B] bg-[#0E0E10] p-4">
          <div>
            <p className="text-sm font-semibold text-[#FAFAFA]">
              Optional Privacy-Safe Analytics
            </p>
            <p className="mt-0.5 text-xs text-[#A1A1AA]">
              {consent.isMinorLocked
                ? "Locked OFF for users under 18 (India DPDP Act, Section 9)."
                : "Disabled by default until you click Accept. Never records form inputs or personal text."}
            </p>
          </div>
          <input
            type="checkbox"
            disabled={consent.isMinorLocked}
            checked={consent.analyticsEnabled}
            onChange={(e) => handleToggleAnalytics(e.target.checked)}
            className="h-4 w-4 rounded border-[#2A2A30] bg-[#141417]"
          />
        </label>

        {savedMsg && (
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            <span>{savedMsg}</span>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#FAFAFA]">
          1. Essential Cookies &amp; Local Storage
        </h2>
        <p>
          MailVet uses strictly necessary <code>HttpOnly</code> session cookies
          for Student Login (<code>mailvet_student_session</code>) and Pro Pass
          entitlements (<code>mailvet_entitlement</code>), plus local browser
          storage (<code>IndexedDB</code>, <code>sessionStorage</code>,{" "}
          <code>localStorage</code>) to store your resume, photo, signature, and
          API keys on your own device.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#FAFAFA]">
          2. Zero Session Replay &amp; Zero Input Capture (CIPA Compliance)
        </h2>
        <p className="flex items-start gap-2">
          <ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-[#E5C158]" />
          <span>
            MailVet does <strong>not</strong> load Hotjar, Microsoft Clarity,
            FullStory, PostHog, LogRocket, Smartlook, Heap, or Mixpanel session
            replay. Keystrokes, passwords, OTPs, payment fields, and personal
            messages are never recorded (<code>maskAllInputs: true</code>,{" "}
            <code>maskText: true</code>).
          </span>
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#FAFAFA]">
          3. Self-Hosted Fonts (EU GDPR)
        </h2>
        <p>
          All typography is bundled locally at build time and served from
          MailVet&apos;s own origin. Your browser never contacts{" "}
          <code>fonts.googleapis.com</code> or leaks your IP address to
          external font servers.
        </p>
      </section>
    </LegalPageShell>
  );
}
