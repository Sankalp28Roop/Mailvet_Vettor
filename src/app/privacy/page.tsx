import type { Metadata } from "next";
import { LegalPageShell } from "@/components/LegalPageShell";

export const metadata: Metadata = {
  title: "Privacy Policy | MailVet",
  description:
    "How MailVet processes resumes, emails, and Razorpay payments with zero server-side PII storage.",
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPageShell
      title="Privacy Policy"
      subtitle="MailVet is built with a 100% browser-local, zero-server PII architecture."
    >
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#FAFAFA]">
          1. Zero-Server Storage for Career Documents
        </h2>
        <p>
          MailVet processes your uploaded resumes (<code>.pdf</code>,{" "}
          <code>.docx</code>, <code>.txt</code>, <code>.md</code>), incoming
          emails or WhatsApp forwards, candidate photographs, live webcam face
          verification descriptors, signatures, and personal API keys{" "}
          <strong>100% locally inside your browser</strong> (using{" "}
          <code>IndexedDB</code>, <code>sessionStorage</code>, and{" "}
          <code>localStorage</code>). None of these files or credentials are
          uploaded to or stored on MailVet servers.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#FAFAFA]">
          2. Direct Browser-to-AI Inference
        </h2>
        <p>
          When you run an analysis or ATS resume tailoring check, your browser
          communicates directly with your configured AI provider (Google Gemini
          using your Bring-Your-Own-Key, or your local Ollama instance). Your
          requests do not pass through MailVet&apos;s backend.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#FAFAFA]">
          3. Payment &amp; Razorpay Transaction Data
        </h2>
        <p>
          When you purchase a <strong>Sprint Pass (₹49)</strong> or{" "}
          <strong>Student Pro (₹79 first month / ₹99 monthly)</strong> via
          Razorpay, MailVet processes only minimal transaction metadata—your
          email address, selected plan, Razorpay payment/order ID, and pass
          expiry timestamp—strictly to verify payment signatures and unlock Pro
          entitlements via an <code>HttpOnly</code> session cookie. MailVet
          never sees or stores your card numbers, bank details, or UPI PIN.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#FAFAFA]">
          4. Children&apos;s Data &amp; Age Verification (India DPDP Act, Section 9)
        </h2>
        <p>
          Student account registration requires Date of Birth verification. For
          users under 18, MailVet does <strong>not</strong> create an account
          until verifiable parental consent is completed by a parent or legal
          guardian (storing <code>parent_consent</code>,{" "}
          <code>parent_email</code>, and <code>consent_timestamp</code>).
          MailVet <strong>never</strong> enables tracking, targeted ads, or
          behavioral monitoring for users under 18.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#FAFAFA]">
          5. Self-Hosted Fonts &amp; Zero Session Replay (GDPR / CIPA)
        </h2>
        <p>
          All fonts are self-hosted locally at build time (zero requests to{" "}
          <code>fonts.googleapis.com</code>). MailVet does not use Hotjar,
          Microsoft Clarity, FullStory, PostHog, or any keystroke/session-replay
          trackers.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#FAFAFA]">
          6. Deleting or Exporting Your Data (GDPR Rights)
        </h2>
        <p>
          Click <strong className="text-[#E5C158]">Wipe All Local Data</strong>{" "}
          in the workspace to erase all browser-stored resumes, photos,
          signatures, and keys. Signed-in students can also click{" "}
          <strong>Download My Data</strong> (JSON export) or{" "}
          <strong>Delete My Account</strong> in the Upskilling Roadmap tab to
          permanently erase their account and roadmap records.
        </p>
      </section>
    </LegalPageShell>
  );
}
