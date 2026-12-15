"use client";

import Image from "next/image";
import Link from "next/link";
import { useAppLanguage } from "@/components/LanguageProvider";
import { ReplayIntroButton } from "@/components/ReplayIntroButton";
import { RulesRegulationsButton } from "@/components/RulesRegulationsButton";

export function Footer() {
  const { t } = useAppLanguage();

  return (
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
          <span>{t.footer.tagline}</span>
          <ReplayIntroButton />
        </div>

        <nav
          aria-label="Legal and support"
          className="flex flex-wrap items-center justify-center gap-4 text-xs sm:text-sm"
        >
          <RulesRegulationsButton />
          <Link href="/privacy" className="transition hover:text-[#E5C158]">
            {t.footer.privacy}
          </Link>
          <Link href="/cookies" className="transition hover:text-[#E5C158]">
            {t.footer.cookies}
          </Link>
          <Link href="/terms" className="transition hover:text-[#E5C158]">
            {t.footer.terms}
          </Link>
          <Link
            href="/refund-policy"
            className="transition hover:text-[#E5C158]"
          >
            {t.footer.refund}
          </Link>
          <Link href="/contact" className="transition hover:text-[#E5C158]">
            {t.footer.contact}
          </Link>
          <Link
            href="/unsubscribe"
            className="transition hover:text-[#E5C158]"
          >
            {t.footer.unsubscribe}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
