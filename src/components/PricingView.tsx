"use client";

import { CheckCircle2, CreditCard, Loader2, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { useState } from "react";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

interface PricingViewProps {
  currentPlan?: "free" | "sprint" | "pro";
  onSuccess?: (plan: "sprint" | "pro", email: string) => void;
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function PricingView({
  currentPlan = "free",
  onSuccess,
}: PricingViewProps) {
  const [email, setEmail] = useState("");
  const [loadingPlan, setLoadingPlan] = useState<"sprint" | "pro" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleCheckout = async (plan: "sprint" | "pro") => {
    setError(null);
    setSuccessMsg(null);

    if (!email.trim() || !email.includes("@")) {
      setError("Please enter your email address to receive your pass & receipt.");
      return;
    }

    setLoadingPlan(plan);
    try {
      const orderRes = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, email: email.trim() }),
      });

      const orderData = (await orderRes.json()) as {
        demoMode?: boolean;
        keyId?: string;
        orderId?: string;
        amount?: number;
        currency?: string;
        plan?: "sprint" | "pro";
        planName?: string;
        error?: string;
      };

      if (!orderRes.ok || !orderData.orderId) {
        throw new Error(orderData.error || "Could not start checkout.");
      }

      if (orderData.demoMode) {
        const verifyRes = await fetch("/api/payments/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            plan,
            email: email.trim(),
            razorpay_order_id: orderData.orderId,
            razorpay_payment_id: `pay_demo_${Date.now()}`,
            demoMode: true,
          }),
        });

        const verifyData = (await verifyRes.json()) as {
          verified?: boolean;
          error?: string;
        };
        if (!verifyRes.ok || !verifyData.verified) {
          throw new Error(verifyData.error || "Demo verification failed.");
        }

        setSuccessMsg(
          `Demo Payment Verified! ${orderData.planName} is now active.`
        );
        onSuccess?.(plan, email.trim());
        setLoadingPlan(null);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error("Failed to load Razorpay Checkout SDK.");
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        name: "MailVet",
        description: orderData.planName || "MailVet Pass",
        order_id: orderData.orderId,
        prefill: { email: email.trim() },
        theme: { color: "#06b6d4" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch("/api/payments/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              plan,
              email: email.trim(),
              ...response,
            }),
          });
          const verifyData = (await verifyRes.json()) as {
            verified?: boolean;
            error?: string;
          };
          if (!verifyRes.ok || !verifyData.verified) {
            setError(verifyData.error || "Payment signature verification failed.");
            setLoadingPlan(null);
            return;
          }
          setSuccessMsg(`${orderData.planName} unlocked! Welcome to MailVet Pro.`);
          onSuccess?.(plan, email.trim());
          setLoadingPlan(null);
        },
        modal: {
          ondismiss: () => setLoadingPlan(null),
        },
      });

      rzp.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed.");
      setLoadingPlan(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="mx-auto max-w-md">
        <label className="mb-1.5 block text-xs font-medium text-[#A1A1AA]">
          Your Email (for pass activation &amp; Razorpay UPI/Card receipt)
        </label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="student@university.edu"
          className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
        />
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-center text-xs text-rose-200">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-center text-xs text-emerald-200">
          {successMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {/* Free Tier */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#26262B] bg-[#0E0E10] p-6">
          <div>
            <h3 className="text-base font-semibold text-[#FAFAFA]">Free</h3>
            <p className="mt-1 text-2xl font-bold text-[#FAFAFA]">
              ₹0 <span className="text-sm font-normal text-[#A1A1AA]">/ forever</span>
            </p>
            <ul className="mt-4 space-y-2.5 text-sm text-[#D4D4D8]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                3 Email/WhatsApp Analyses/day (unlimited with BYOK)
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                Scam Detector &amp; Calendar Deadline Export (.ics / GCal)
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                Job Feed, Gap-Year Detection &amp; ai-roadmapper link
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                1 Free ATS Tailoring preview with Before/After Match Meter
              </li>
            </ul>
          </div>

          <div className="mt-5 rounded-xl border border-[#26262B] bg-[#141417] py-2.5 text-center text-xs font-medium text-[#A1A1AA]">
            {currentPlan === "free" ? "Current Plan" : "Included"}
          </div>
        </div>

        {/* Sprint Pass */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#26262B] bg-[#0E0E10] p-6 transition hover:border-[#E5C158]/35">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#FAFAFA]">Sprint Pass</h3>
              <span className="rounded-full border border-[#E5C158]/35 bg-[#141417] px-2.5 py-0.5 text-xs font-semibold text-[#E5C158]">
                One-Time UPI
              </span>
            </div>
            <p className="mt-1 text-2xl font-bold text-[#FAFAFA]">
              ₹49 <span className="text-sm font-normal text-[#A1A1AA]">/ 7 days</span>
            </p>
            <p className="mt-1 text-xs text-[#6B7280]">
              No auto-renewal. Ideal for hackathon &amp; placement sprints.
            </p>
            <ul className="mt-4 space-y-2.5 text-sm text-[#D4D4D8]">
              <li className="flex items-start gap-2">
                <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5C158]" />
                Unlimited Email Analyses (7 days)
              </li>
              <li className="flex items-start gap-2">
                <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5C158]" />
                Unlimited ATS Resume Tailoring &amp; PDF/MD downloads
              </li>
              <li className="flex items-start gap-2">
                <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5C158]" />
                AI Assisted / Auto-Apply Queue + Extension sync
              </li>
              <li className="flex items-start gap-2">
                <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5C158]" />
                Proof-of-Submission Receipts to MailVet/Submitted
              </li>
            </ul>
          </div>

          <button
            type="button"
            onClick={() => handleCheckout("sprint")}
            disabled={loadingPlan !== null}
            className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E5C158]/40 bg-[#18181B] px-4 py-2.5 text-xs font-semibold text-[#E5C158] transition hover:border-[#E5C158]/70 disabled:opacity-60"
          >
            {loadingPlan === "sprint" ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <CreditCard className="h-3.5 w-3.5" />
                Unlock 7-Day Sprint (₹49)
              </>
            )}
          </button>
        </div>

        {/* Student Pro */}
        <div className="relative flex flex-col justify-between rounded-2xl border border-[#E5C158]/50 bg-[#0E0E10] p-6 shadow-[0_0_28px_rgba(212,175,55,0.12)]">
          <span className="gold-sparkle pointer-events-none absolute right-6 top-5 h-1.5 w-1.5 rounded-full bg-[#F3D77A]" />
          <span className="absolute -top-3 right-4 rounded-full bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-[#09090B]">
            Best Value
          </span>
          <div>
            <h3 className="text-base font-semibold text-[#FAFAFA]">Student Pro</h3>
            <p className="mt-1 text-2xl font-bold text-[#FAFAFA]">
              ₹79{" "}
              <span className="text-sm font-normal text-[#A1A1AA]">
                first month
              </span>
            </p>
            <p className="mt-0.5 text-xs text-[#E5C158]">
              Then ₹99 / month. Cancel anytime.
            </p>
            <ul className="mt-4 space-y-2.5 text-sm text-[#D4D4D8]">
              <li className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5C158]" />
                Unlimited Email &amp; WhatsApp Forward Analyses
              </li>
              <li className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5C158]" />
                Unlimited ATS Tailoring, PDFs &amp; Cold Email / Referral Notes
              </li>
              <li className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5C158]" />
                AI Assisted / Auto-Apply Queue + Chrome Extension
              </li>
              <li className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5C158]" />
                Proof-of-Submission Receipts &amp; Gmail Folder Sync
              </li>
            </ul>
          </div>

          <button
            type="button"
            onClick={() => handleCheckout("pro")}
            disabled={loadingPlan !== null}
            className="btn-gold-shimmer mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-4 py-2.5 text-xs font-semibold text-[#09090B] shadow-[0_0_20px_rgba(212,175,55,0.25)] transition disabled:opacity-60"
          >
            {loadingPlan === "pro" ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                Start Student Pro (₹79)
              </>
            )}
          </button>
        </div>
      </div>

      <p className="flex items-center justify-center gap-1.5 text-xs text-[#6B7280]">
        <ShieldCheck className="h-3.5 w-3.5 text-[#E5C158]" />
        Secured by Razorpay (UPI, GPay, PhonePe, Paytm, Cards). Zero resume or
        email data stored.
      </p>
    </div>
  );
}
