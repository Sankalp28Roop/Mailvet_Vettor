import type { Metadata } from "next";
import { LegalPageShell } from "@/components/LegalPageShell";

export const metadata: Metadata = {
  title: "Cancellation & Refund Policy | MailVet",
  description:
    "Cancellation and refund terms for MailVet Sprint Pass and Student Pro.",
};

export default function RefundPolicyPage() {
  return (
    <LegalPageShell
      title="Cancellation & Refund Policy"
      subtitle="Transparent pricing, instant digital delivery, and refund eligibility."
    >
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#FAFAFA]">
          1. Plans &amp; Pricing
        </h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Sprint Pass:</strong> ₹49 for 7 days (one-time UPI / card
            payment, <strong>no auto-renewal</strong>).
          </li>
          <li>
            <strong>Student Pro:</strong> ₹79 for the first month, then ₹99 per
            month.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#FAFAFA]">
          2. Refund Eligibility
        </h2>
        <p>
          Because Sprint Pass and Student Pro unlock digital AI tooling and
          exports immediately upon payment confirmation, passes are{" "}
          <strong>non-refundable once used</strong>.
        </p>
        <p>
          However, you are eligible for a <strong>100% full refund</strong> in
          any of the following cases:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Duplicate charges for the same pass.</li>
          <li>
            Amount debited from your bank/UPI account without Pro access being
            unlocked.
          </li>
          <li>Verified prolonged technical outage preventing service access.</li>
        </ul>
        <p>
          To request a refund, email us at{" "}
          <strong className="text-[#E5C158]">
            iitsprojectsankalp@gmail.com
          </strong>{" "}
          with your registered email and transaction details. Approved refunds
          are processed within <strong>5–7 business days</strong> to the
          original payment method.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-[#FAFAFA]">
          3. Cancellation Policy
        </h2>
        <p>
          <strong>Sprint Passes</strong> expire automatically after 7 days with
          no auto-renewal. <strong>Student Pro</strong> monthly passes can be
          cancelled anytime before the next billing cycle—you retain full Pro
          access until the end of your current paid period.
        </p>
      </section>
    </LegalPageShell>
  );
}
