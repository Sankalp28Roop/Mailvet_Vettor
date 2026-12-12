export function RulesContent() {
  return (
    <div className="space-y-5 text-sm leading-relaxed text-[#D4D4D8] sm:text-[15px]">
      <section className="space-y-1.5">
        <h3 className="text-base font-semibold text-[#FAFAFA]">
          1. Privacy &amp; 100% Browser-Local Processing
        </h3>
        <p>
          Resumes (<code>.pdf</code>, <code>.docx</code>, <code>.txt</code>,{" "}
          <code>.md</code>, max 5 MB), incoming emails or WhatsApp forwards (max
          25,000 characters), candidate photographs (max 2 MB), signatures (max 1
          MB), and personal API keys are processed strictly inside your own
          browser and stored locally in IndexedDB / browser storage. You can
          erase everything at any time using{" "}
          <strong className="text-[#E5C158]">Wipe All Local Data</strong>.
        </p>
      </section>

      <section className="space-y-1.5">
        <h3 className="text-base font-semibold text-[#FAFAFA]">
          2. Bring-Your-Own-Key (BYOK) &amp; Shared Computer Safety
        </h3>
        <p>
          AI analysis, ATS resume tailoring, and roadmap generation run directly
          from your browser using your own Google Gemini API key or Local
          Ollama. On public or college lab computers, uncheck{" "}
          <strong>&ldquo;Remember key on this device&rdquo;</strong> and click{" "}
          <strong>Clear Key</strong> / <strong>Wipe Local Data</strong> before
          leaving.
        </p>
      </section>

      <section className="space-y-1.5">
        <h3 className="text-base font-semibold text-[#FAFAFA]">
          3. Strict Resume Grounding &amp; No Hiring Guarantee
        </h3>
        <p>
          MailVet evaluates eligibility and tailors resumes strictly from the
          qualifications present in your uploaded resume—never fabricating
          skills, degrees, or metrics. All verdicts, scam warnings, and job
          matches are advisory only and do not guarantee shortlisting or job
          offers.
        </p>
      </section>

      <section className="space-y-1.5">
        <h3 className="text-base font-semibold text-[#FAFAFA]">
          4. Upskilling Roadmap &amp; 2-Minute Study Rule
        </h3>
        <p>
          Roadmap progress is linked to your individual Student Login
          credentials. To prevent accidental or fake completions, a topic{" "}
          <strong>cannot be marked Completed</strong> (and the progress bar /
          green tick will remain locked) until you spend at least{" "}
          <strong className="text-[#E5C158]">2 minutes (2:00)</strong>{" "}
          actively studying the topic explanation or reading its external
          reference guide.
        </p>
      </section>

      <section className="space-y-1.5">
        <h3 className="text-base font-semibold text-[#FAFAFA]">
          5. Single-User Pro Pass, Face Verification &amp; Refund Rules
        </h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Sprint Pass (₹49 / 7 days, one-time)</strong> and{" "}
            <strong>Student Pro (₹79 first month, then ₹99/mo)</strong> are
            single-user licenses; sharing accounts or passes is prohibited.
          </li>
          <li>
            <strong>Live Webcam Face Verification</strong> (processed 100%
            locally in your browser) is required to unlock Pro ATS exports and
            Auto-Apply features.
          </li>
          <li>
            Passes are non-refundable once used, except for duplicate charges,
            failed unlock after debit, or verified technical outages (contact{" "}
            <strong className="text-[#E5C158]">
              iitsprojectsankalp@gmail.com
            </strong>
            ; approved refunds process in 5–7 business days).
          </li>
        </ul>
      </section>

      <section className="space-y-1.5">
        <h3 className="text-base font-semibold text-[#FAFAFA]">
          6. Chrome Extension &amp; Responsible Application Conduct
        </h3>
        <p>
          The MailVet Auto-Fill Extension pauses before final ATS form
          submission. You are solely responsible for reviewing all pre-filled
          details before submitting any job or internship application.
        </p>
      </section>

      <section className="space-y-1.5">
        <h3 className="text-base font-semibold text-[#FAFAFA]">
          7. Age Gate (DPDP Act), Self-Hosted Fonts, Zero Session Replay &amp;
          Opt-Out
        </h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>18+ Age Verification (India DPDP Act, Section 9):</strong>{" "}
            Student account registration requires Date of Birth verification;
            users under 18 cannot self-register without verifiable parental
            consent.
          </li>
          <li>
            <strong>Self-Hosted Fonts (GDPR):</strong> All web fonts are bundled
            and served locally at build time—your browser never contacts{" "}
            <code>fonts.googleapis.com</code>.
          </li>
          <li>
            <strong>Zero Session Replay (CIPA / Privacy):</strong> MailVet does
            not load Hotjar, Clarity, FullStory, PostHog, or any keystroke /
            screen-recording trackers.
          </li>
          <li>
            <strong>1-Click Unsubscribe:</strong> Study reminders are opt-in
            only and can be disabled anytime at{" "}
            <a
              href="/unsubscribe"
              className="text-[#E5C158] underline underline-offset-2"
            >
              /unsubscribe
            </a>
            .
          </li>
        </ul>
      </section>
    </div>
  );
}
