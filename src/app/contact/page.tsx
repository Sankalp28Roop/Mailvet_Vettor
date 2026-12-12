import type { Metadata } from "next";
import { Clock, Globe, Mail, MapPin, ShieldCheck } from "lucide-react";
import { LegalPageShell } from "@/components/LegalPageShell";

export const metadata: Metadata = {
  title: "Contact Us | MailVet",
  description: "Official support contact details for MailVet.",
};

export default function ContactPage() {
  return (
    <LegalPageShell
      title="Contact Us"
      subtitle="Need help with a Razorpay pass, refund, or MailVet setup? Reach out below."
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[#26262B] bg-[#141417] p-5">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[#FAFAFA]">
            <ShieldCheck className="h-4 w-4 text-[#E5C158]" />
            Brand Name
          </div>
          <p className="mt-2 text-base font-medium text-[#FAFAFA]">MailVet</p>
          <p className="mt-0.5 text-xs text-[#A1A1AA]">
            100% Local-First Executive Email Analyst &amp; Career Copilot
          </p>
        </div>

        <div className="rounded-xl border border-[#26262B] bg-[#141417] p-5">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[#FAFAFA]">
            <Mail className="h-4 w-4 text-[#E5C158]" />
            Support Email
          </div>
          <a
            href="mailto:iitsprojectsankalp@gmail.com"
            className="mt-2 inline-block font-mono text-sm text-[#E5C158] underline decoration-[#E5C158]/40 underline-offset-4 hover:text-[#F3D77A]"
          >
            iitsprojectsankalp@gmail.com
          </a>
          <p className="mt-1 text-xs text-[#A1A1AA]">
            For setup, roadmap, or billing support, email us directly.
          </p>
        </div>

        <div className="rounded-xl border border-[#26262B] bg-[#141417] p-5">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[#FAFAFA]">
            <MapPin className="h-4 w-4 text-[#E5C158]" />
            Operating Location
          </div>
          <p className="mt-2 text-sm text-[#FAFAFA]">Ranchi, Jharkhand, India</p>
        </div>

        <div className="rounded-xl border border-[#26262B] bg-[#141417] p-5">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[#FAFAFA]">
            <Clock className="h-4 w-4 text-[#E5C158]" />
            Support Hours
          </div>
          <p className="mt-2 text-sm text-[#FAFAFA]">
            Mon–Sat, 10:00 AM – 7:00 PM IST
          </p>
          <p className="mt-0.5 text-xs text-[#A1A1AA]">
            Typical response within 24–48 hours
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-[#26262B] bg-[#141417] p-5">
        <div className="flex items-center gap-2.5 text-sm font-semibold text-[#FAFAFA]">
          <Globe className="h-4 w-4 text-[#E5C158]" />
          Official Website
        </div>
        <a
          href="https://mailvet-vettor.vercel.app"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-block font-mono text-sm text-[#E5C158] underline decoration-[#E5C158]/40 underline-offset-4 hover:text-[#F3D77A]"
        >
          https://mailvet-vettor.vercel.app
        </a>
      </div>
    </LegalPageShell>
  );
}
