import Image from "next/image";
import Link from "next/link";
import { MailVetWorkspace } from "@/components/MailVetWorkspace";
import { ReplayIntroButton } from "@/components/ReplayIntroButton";
import { RulesRegulationsButton } from "@/components/RulesRegulationsButton";

export default function Home() {
  return (
    <div className="bg-dot-grid relative flex min-h-screen w-full flex-col overflow-x-hidden bg-[#050505]">
      {/* Subtle dark charcoal top glow + faint champagne-gold ambient corner glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(ellipse_at_top,_rgba(255,255,255,0.03),_transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -right-32 -top-32 -z-10 h-[480px] w-[480px] rounded-full bg-[radial-gradient(circle,_#E5C158,_transparent_70%)] opacity-[0.04] blur-3xl"
      />

      <MailVetWorkspace />

      <footer className="border-t border-[#26262B] bg-[#050505]/90 px-6 pt-5 pb-20 text-sm text-[#A1A1AA] lg:py-5">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="inline-flex items-center justify-center gap-2.5">
            <Image
              src="/logo.png"
              alt="MailVet"
              width={24}
              height={24}
              className="h-6 w-6 rounded-md border border-[#E5C158]/25 object-cover"
            />
            <span>
              &copy; 2026 MailVet &bull; 100% Local-First Executive Email
              Analyst &amp; Career Advisor
            </span>
            <ReplayIntroButton />
          </div>

          <nav
            aria-label="Legal and support"
            className="flex flex-wrap items-center justify-center gap-4 text-xs sm:text-sm"
          >
            <RulesRegulationsButton />
            <Link
              href="/privacy"
              className="transition hover:text-[#E5C158]"
            >
              Privacy Policy
            </Link>
            <Link
              href="/cookies"
              className="transition hover:text-[#E5C158]"
            >
              Cookie Policy
            </Link>
            <Link
              href="/terms"
              className="transition hover:text-[#E5C158]"
            >
              Terms &amp; Conditions
            </Link>
            <Link
              href="/refund-policy"
              className="transition hover:text-[#E5C158]"
            >
              Refund Policy
            </Link>
            <Link
              href="/contact"
              className="transition hover:text-[#E5C158]"
            >
              Contact Us
            </Link>
            <Link
              href="/unsubscribe"
              className="transition hover:text-[#E5C158]"
            >
              Unsubscribe
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
