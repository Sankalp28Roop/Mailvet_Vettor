import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { PricingView } from "@/components/PricingView";

export default function PricingPage() {
  return (
    <div className="relative min-h-screen bg-[#050505] px-4 py-10 sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[420px] bg-[radial-gradient(ellipse_at_top,_rgba(255,255,255,0.03),_transparent_70%)]"
      />

      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#26262B] bg-[#16161A] px-3.5 py-2 text-xs font-medium text-[#FAFAFA] transition hover:border-[#3F3F46]"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#E5C158]" />
            Back to MailVet
          </Link>

          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E5C158]">
            <Sparkles className="h-3.5 w-3.5" />
            MailVet Pricing
          </span>
        </div>

        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-[#FAFAFA] sm:text-3xl">
            Student-Friendly AI Career Copilot Plans
          </h1>
          <p className="mt-2 text-sm text-[#A1A1AA]">
            Start free with BYOK or 3 daily analyses, or unlock unlimited ATS
            tailoring, auto-apply bundling, and Gmail receipts via UPI.
          </p>
        </div>

        <PricingView />
      </div>
    </div>
  );
}
