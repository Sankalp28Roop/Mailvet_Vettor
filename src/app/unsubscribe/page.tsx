"use client";

import { CheckCircle2, Loader2, MailX } from "lucide-react";
import { useEffect, useState } from "react";
import { LegalPageShell } from "@/components/LegalPageShell";

export default function UnsubscribePage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active || typeof window === "undefined") return;
      const params = new URLSearchParams(window.location.search);
      const qEmail = params.get("email");
      if (qEmail) setEmail(qEmail);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setDoneMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/roadmap/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setError(data.error || "Could not process opt-out.");
        return;
      }
      setDoneMsg(
        data.message ||
          "You have been unsubscribed from all optional MailVet emails."
      );
    } catch {
      setError("Network error while unsubscribing.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LegalPageShell
      title="Email Preferences & Unsubscribe"
      subtitle="1-click opt-out from any optional MailVet reminders or communications."
    >
      <div className="rounded-xl border border-[#26262B] bg-[#141417] p-5 sm:p-6">
        <div className="flex items-center gap-2.5 text-base font-semibold text-[#FAFAFA]">
          <MailX className="h-5 w-5 text-[#E5C158]" />
          Opt Out of Optional Emails
        </div>
        <p className="mt-2 text-sm text-[#A1A1AA]">
          MailVet does not send unsolicited marketing newsletters. If you opted
          into optional study reminders during Student Signup, enter your email
          below to unsubscribe immediately.
        </p>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="mt-4 flex flex-col gap-3 sm:flex-row"
        >
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="student@university.edu"
            className="flex-1 rounded-xl border border-[#2A2A30] bg-[#0E0E10] px-4 py-2.5 text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
          />
          <button
            type="submit"
            disabled={submitting}
            className="btn-gold-shimmer inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-5 py-2.5 text-sm font-semibold text-[#09090B] transition disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "Unsubscribe"
            )}
          </button>
        </form>

        {doneMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/30 px-4 py-3 text-sm text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{doneMsg}</span>
          </div>
        )}

        {error && (
          <p className="mt-3 text-xs font-medium text-rose-300">{error}</p>
        )}
      </div>
    </LegalPageShell>
  );
}
