"use client";

import { CheckCircle2, Loader2, ShieldAlert, ShieldCheck, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { LegalPageShell } from "@/components/LegalPageShell";

interface ConsentDetails {
  childName: string;
  childEmail: string;
  parentName: string;
  parentEmail: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  decidedAt?: string;
}

export default function ParentConsentPage() {
  const [token, setToken] = useState("");
  const [details, setDetails] = useState<ConsentDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const t = params.get("token") ?? "";
    Promise.resolve().then(() => {
      if (active) setToken(t);
    });
    if (!t) {
      Promise.resolve().then(() => {
        if (active) {
          setError("Missing parental consent verification token.");
          setLoading(false);
        }
      });
      return;
    }

    fetch(`/api/roadmap/parent-consent?token=${encodeURIComponent(t)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        const data = (await res.json()) as {
          consent?: ConsentDetails;
          error?: string;
        };
        if (!active) return;
        if (!res.ok || !data.consent) {
          setError(data.error || "Consent request not found.");
        } else {
          setDetails(data.consent);
        }
      })
      .catch(() => {
        if (active) setError("Network error loading consent details.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleDecision = async (decision: "approve" | "reject") => {
    if (!token) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/roadmap/parent-consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, decision }),
      });
      const data = (await res.json()) as {
        status?: "approved" | "rejected";
        childEmail?: string;
        error?: string;
      };
      if (!res.ok || !data.status) {
        setError(data.error || "Failed to submit decision.");
        return;
      }
      setDetails((prev) =>
        prev ? { ...prev, status: data.status! } : prev
      );
      setResultMsg(
        data.status === "approved"
          ? `Approved! Student account for ${data.childEmail} is now active. They can sign in on MailVet.`
          : "Consent rejected. No account was created."
      );
    } catch {
      setError("Network error submitting parental consent.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LegalPageShell
      title="Verifiable Parental Consent (DPDP Act, Section 9)"
      subtitle="Parent or legal guardian approval for student users under 18 years of age."
    >
      {loading ? (
        <div className="flex items-center gap-2 text-sm text-[#E5C158]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading consent request...
        </div>
      ) : error ? (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-950/30 p-4 text-sm text-rose-200">
          <ShieldAlert className="h-5 w-5 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      ) : details ? (
        <div className="space-y-5 rounded-xl border border-[#26262B] bg-[#141417] p-5 sm:p-6">
          <div className="flex items-center gap-2.5 text-base font-semibold text-[#FAFAFA]">
            <ShieldCheck className="h-5 w-5 text-[#E5C158]" />
            Consent Request Summary
          </div>

          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-lg border border-[#26262B] bg-[#0E0E10] p-3">
              <dt className="text-xs text-[#A1A1AA]">Student Name</dt>
              <dd className="mt-1 font-medium text-[#FAFAFA]">
                {details.childName}
              </dd>
            </div>
            <div className="rounded-lg border border-[#26262B] bg-[#0E0E10] p-3">
              <dt className="text-xs text-[#A1A1AA]">Student Email</dt>
              <dd className="mt-1 font-mono text-xs text-[#E5C158]">
                {details.childEmail}
              </dd>
            </div>
            <div className="rounded-lg border border-[#26262B] bg-[#0E0E10] p-3">
              <dt className="text-xs text-[#A1A1AA]">Parent / Guardian</dt>
              <dd className="mt-1 font-medium text-[#FAFAFA]">
                {details.parentName}
              </dd>
            </div>
            <div className="rounded-lg border border-[#26262B] bg-[#0E0E10] p-3">
              <dt className="text-xs text-[#A1A1AA]">Status</dt>
              <dd className="mt-1 font-semibold capitalize text-[#E5C158]">
                {details.status}
              </dd>
            </div>
          </dl>

          <p className="text-xs leading-relaxed text-[#A1A1AA] sm:text-sm">
            By approving, you confirm you are the parent or legal guardian of{" "}
            <strong className="text-[#FAFAFA]">{details.childName}</strong> and
            consent to creating their MailVet study roadmap account. MailVet
            enforces <strong>zero tracking, zero targeted ads, and zero
            behavioral monitoring</strong> for users under 18.
          </p>

          {resultMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/30 p-4 text-sm text-emerald-300">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>{resultMsg}</span>
            </div>
          )}

          {details.status === "pending" && (
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDecision("approve")}
                className="btn-gold-shimmer inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-5 py-2.5 text-sm font-semibold text-[#09090B] transition disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                Approve Student Account
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDecision("reject")}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/30 px-5 py-2.5 text-sm font-semibold text-rose-300 transition hover:bg-rose-950/50 disabled:opacity-60"
              >
                <XCircle className="h-4 w-4" />
                Reject Request
              </button>
            </div>
          )}
        </div>
      ) : null}
    </LegalPageShell>
  );
}
