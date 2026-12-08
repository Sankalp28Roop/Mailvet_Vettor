import Image from "next/image";
import { MailVetWorkspace } from "@/components/MailVetWorkspace";
import { ReplayIntroButton } from "@/components/ReplayIntroButton";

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

      <footer className="border-t border-[#26262B] bg-[#050505]/90 px-6 pt-4 pb-20 text-center text-sm text-[#A1A1AA] lg:py-4">
        <div className="inline-flex items-center justify-center gap-2">
          <Image
            src="/logo.png"
            alt="MailVet"
            width={24}
            height={24}
            className="h-6 w-6 rounded-md border border-[#E5C158]/25 object-cover"
          />
          <span>
            MailVet &bull; 100% Local-First Executive Email Analyst &amp; Career
            Advisor
          </span>
          <ReplayIntroButton />
        </div>
      </footer>
    </div>
  );
}
