"use client";

import { Sparkles, X } from "lucide-react";
import { PricingView } from "@/components/PricingView";

interface PricingModalProps {
  onClose: () => void;
  currentPlan: "free" | "sprint" | "pro";
  onSuccess: (plan: "sprint" | "pro", email: string) => void;
}

export function PricingModal({
  onClose,
  currentPlan,
  onSuccess,
}: PricingModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="my-auto max-h-[90dvh] w-full max-w-6xl overflow-y-auto rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5 shadow-2xl shadow-black/70 sm:p-9">
        <div className="mb-6 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#26262B] bg-[#141417] text-[#E5C158]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-semibold text-[#FAFAFA]">
                Upgrade MailVet — Student-Friendly Passes
              </h2>
              <p className="text-sm text-[#A1A1AA]">
                Pay via UPI, GPay, PhonePe, Paytm, or Cards
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close pricing modal"
            className="rounded-lg p-1.5 text-[#A1A1AA] hover:bg-[#18181B] hover:text-[#FAFAFA]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <PricingView
          currentPlan={currentPlan}
          onSuccess={(plan, email) => {
            onSuccess(plan, email);
            setTimeout(onClose, 900);
          }}
        />
      </div>
    </div>
  );
}
