"use client";

import { Lock, Sparkles } from "lucide-react";
import type { ReactNode } from "react";

interface SoftLockCardProps {
  title: string;
  description: string;
  onUnlock: () => void;
  children: ReactNode;
}

export function SoftLockCard({
  title,
  description,
  onUnlock,
  children,
}: SoftLockCardProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#26262B] bg-[#0E0E10]">
      <div
        aria-hidden="true"
        className="pointer-events-none select-none blur-[5px] opacity-40"
      >
        {children}
      </div>

      <div className="absolute inset-0 flex items-center justify-center bg-[#050505]/75 p-6 backdrop-blur-[2px]">
        <div className="max-w-md rounded-2xl border border-[#E5C158]/35 bg-[#0E0E10]/95 p-6 text-center shadow-2xl shadow-black/70">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-[#E5C158]/35 bg-[#141417] text-[#E5C158]">
            <Lock className="h-4 w-4" />
          </div>
          <span className="inline-block rounded-full border border-[#E5C158]/35 bg-[#141417] px-3.5 py-1 text-xs font-semibold text-[#E5C158]">
            Unlock with ₹49 Sprint Pass or ₹79 First-Month Pro
          </span>
          <h3 className="mt-3 text-base sm:text-lg font-semibold text-[#FAFAFA]">
            {title}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[#A1A1AA]">
            {description}
          </p>
          <button
            type="button"
            onClick={onUnlock}
            className="btn-gold-shimmer mt-4 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-5 py-2.5 text-xs font-semibold text-[#09090B] shadow-[0_0_18px_rgba(212,175,55,0.25)] transition"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Upgrade with UPI / Cards
          </button>
        </div>
      </div>
    </div>
  );
}
