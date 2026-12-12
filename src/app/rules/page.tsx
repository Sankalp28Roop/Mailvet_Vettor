import type { Metadata } from "next";
import { LegalPageShell } from "@/components/LegalPageShell";
import { RulesContent } from "@/components/RulesContent";

export const metadata: Metadata = {
  title: "Rules & Regulations | MailVet",
  description:
    "All current platform rules, 2-minute roadmap study verification, privacy boundaries, and Pro pass guidelines for MailVet.",
};

export default function RulesPage() {
  return (
    <LegalPageShell
      title="Rules & Regulations"
      subtitle="All current platform rules, study verification policies, and student usage guidelines."
    >
      <RulesContent />
    </LegalPageShell>
  );
}
