import type { Metadata } from "next";
import { ResumeStudioApp } from "@/components/studio/ResumeStudioApp";

export const metadata: Metadata = {
  title: "Resume Studio & ATS Checker | MailVet",
  description:
    "Build ATS-friendly resumes with 4 templates, multi-language support, AI bullet polishing, and live JD keyword matching.",
};

export default function ResumeStudioPage() {
  return <ResumeStudioApp />;
}
