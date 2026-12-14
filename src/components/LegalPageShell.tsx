import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { RulesRegulationsButton } from "@/components/RulesRegulationsButton";

interface LegalPageShellProps {
  title: string;
  subtitle: string;
  lastUpdated?: string;
  children: ReactNode;
}

export function LegalPageShell({
  title,
  subtitle,
  lastUpdated = "December 2026",
  children,
}: LegalPageShellProps) {
  return (
    <div className="bg-dot-grid relative flex min-h-screen w-full flex-col bg-[#050505] text-[#FAFAFA]">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[420px] bg-[radial-gradient(ellipse_at_top,_rgba(255,255,255,0.03),_transparent_70%)]"
      />

      <header className="sticky top-0 z-30 border-b border-[#26262B] bg-[#050505]/90 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-[#26262B] bg-[#141417] px-3.5 py-2 text-sm font-medium text-[#FAFAFA] transition hover:border-[#E5C158]/50 hover:text-[#E5C158]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to MailVet
          </Link>

          <Link href="/" className="inline-flex items-center gap-2.5">
            <Image
              src="/logo.png"
              alt="MailVet"
              width={28}
              height={28}
              className="h-7 w-7 rounded-lg border border-[#E5C158]/30 object-cover"
            />
            <span className="text-sm font-semibold tracking-tight text-[#FAFAFA]">
              MailVet
            </span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-10">
        <div className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-6 shadow-2xl shadow-black/50 sm:p-10">
          <div className="border-b border-[#26262B] pb-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#E5C158]">
              Legal &amp; Compliance &bull; Updated {lastUpdated}
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#FAFAFA] sm:text-3xl">
              {title}
            </h1>
            <p className="mt-2 text-sm text-[#A1A1AA] sm:text-base">
              {subtitle}
            </p>
          </div>

          <div className="mt-6 space-y-6 text-sm leading-relaxed text-[#D4D4D8] sm:text-[15px]">
            {children}
          </div>
        </div>
      </main>

      <footer className="border-t border-[#26262B] bg-[#050505]/90 px-6 py-6 text-center text-sm text-[#A1A1AA]">
        <div className="mx-auto flex max-w-4xl flex-col items-center justify-between gap-3 sm:flex-row">
          <span>&copy; 2026 MailVet. All rights reserved.</span>
          <nav className="flex flex-wrap items-center justify-center gap-4 text-xs sm:text-sm">
            <RulesRegulationsButton />
            <Link href="/privacy" className="hover:text-[#E5C158]">
              Privacy Policy
            </Link>
            <Link href="/cookies" className="hover:text-[#E5C158]">
              Cookie Policy
            </Link>
            <Link href="/terms" className="hover:text-[#E5C158]">
              Terms &amp; Conditions
            </Link>
            <Link href="/refund-policy" className="hover:text-[#E5C158]">
              Refund Policy
            </Link>
            <Link href="/contact" className="hover:text-[#E5C158]">
              Contact Us
            </Link>
            <Link href="/unsubscribe" className="hover:text-[#E5C158]">
              Unsubscribe
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
