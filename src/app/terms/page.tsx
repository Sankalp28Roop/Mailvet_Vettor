import type { Metadata } from "next";
import { LegalPageShell } from "@/components/LegalPageShell";

export const metadata: Metadata = {
  title: "Terms & Conditions | MailVet",
  description:
    "Terms of use for MailVet AI Career Copilot, BYOK usage, and Pro passes.",
};

export default function TermsPage() {
  return (
    <LegalPageShell
      title="Terms & Conditions"
      subtitle="Guidelines for using MailVet, Bring-Your-Own-Key (BYOK) AI tools, and Pro passes."
    >
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#FAFAFA]">
          1. Service Scope &amp; Advisory Disclaimer
        </h2>
        <p>
          MailVet provides AI-assisted executive email analysis, scam red-flag
          detection, job/internship matching, and truthful ATS resume tailoring.
          All insights are decision-support tools based strictly on the resume
          and text you supply. MailVet does not guarantee job interviews,
          shortlisting, or hiring outcomes.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#FAFAFA]">
          2. Bring-Your-Own-Key (BYOK) Responsibility
        </h2>
        <p>
          AI inference in MailVet runs directly from your browser using your
          own Google Gemini API key or a local Ollama installation. You are
          responsible for keeping your API key secure on shared computers and
          complying with your AI provider&apos;s usage terms and quota limits.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#FAFAFA]">
          3. Acceptable Use &amp; Single-User Pass Policy
        </h2>
        <p>
          Paid Sprint Pass and Student Pro entitlements are licensed strictly
          for individual, single-user career use. Sharing paid passes across
          multiple users, attempting to bypass local verification guardrails, or
          automating abusive scraping against external job feeds or MailVet
          endpoints is prohibited and may result in pass revocation.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#FAFAFA]">
          4. Digital Service Delivery
        </h2>
        <p>
          MailVet is a 100% digital web application. Upon successful Razorpay
          payment verification, your Sprint Pass or Student Pro access is
          unlocked immediately in your browser session with no physical shipping
          involved.
        </p>
      </section>
    </LegalPageShell>
  );
}
