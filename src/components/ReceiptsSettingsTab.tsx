"use client";

import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Loader2,
  MailCheck,
  Puzzle,
  Send,
  Settings2,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { SoftLockCard } from "@/components/SoftLockCard";

interface ReceiptsSettingsTabProps {
  isPro: boolean;
  onOpenPricing: () => void;
  initialCompany?: string;
  initialRole?: string;
  initialSummary?: string;
}

const GMAIL_FILTER_RULE = `Matches: subject:[MailVet-Applied]
Do this: Skip the Inbox (Archive it), Apply the label "MailVet/Submitted"`;

export function ReceiptsSettingsTab({
  isPro,
  onOpenPricing,
  initialCompany = "",
  initialRole = "",
  initialSummary = "",
}: ReceiptsSettingsTabProps) {
  const [recipientEmail, setRecipientEmail] = useState("");
  const [company, setCompany] = useState(initialCompany);
  const [role, setRole] = useState(initialRole);
  const [tailoredSummary, setTailoredSummary] = useState(initialSummary);
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedFilter, setCopiedFilter] = useState(false);
  const [downloadingExt, setDownloadingExt] = useState(false);
  const [downloadedExt, setDownloadedExt] = useState(false);

  const handleDownloadExtension = async () => {
    if (downloadingExt) return;
    setDownloadingExt(true);
    try {
      const res = await fetch("/mailvet-extension.zip", { cache: "force-cache" });
      if (!res.ok) throw new Error("Download failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "mailvet-extension.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setDownloadedExt(true);
      setTimeout(() => setDownloadedExt(false), 3000);
    } catch {
      const a = document.createElement("a");
      a.href = "/mailvet-extension.zip";
      a.download = "mailvet-extension.zip";
      a.click();
    } finally {
      setDownloadingExt(false);
    }
  };

  const subject = `[MailVet-Applied] ${company || "<Company>"} - ${role || "<Role>"}`;

  const handleOpenMailto = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    if (!recipientEmail.trim() || !company.trim() || !role.trim()) {
      setError("Recipient email, company, and role are required.");
      return;
    }

    const bodyLines = [
      `MailVet Proof-of-Submission Receipt`,
      `Company: ${company.trim()}`,
      `Role: ${role.trim()}`,
      `Submitted At: ${new Date().toISOString()}`,
      "",
      tailoredSummary.trim()
        ? `Tailored Summary:\n${tailoredSummary.trim()}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    const mailtoUrl = `mailto:${encodeURIComponent(
      recipientEmail.trim()
    )}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
      bodyLines
    )}`;
    window.location.href = mailtoUrl;
    setStatusMsg(
      "Opened your email client with the pre-filled [MailVet-Applied] receipt (100% local, zero server upload)."
    );
  };

  const handleDownloadEml = async () => {
    setError(null);
    setStatusMsg(null);
    if (!company.trim() || !role.trim()) {
      setError("Company and role are required to generate an .eml receipt.");
      return;
    }

    const boundary = `----=_MailVet_${Date.now()}`;
    const timestamp = new Date().toUTCString();
    const textBody = [
      "MailVet Proof-of-Submission Receipt",
      `Company: ${company.trim()}`,
      `Role: ${role.trim()}`,
      `Timestamp: ${new Date().toISOString()}`,
      "",
      tailoredSummary.trim()
        ? `Tailored Summary:\n${tailoredSummary.trim()}`
        : "",
    ]
      .filter(Boolean)
      .join("\r\n");

    const emlParts = [
      `To: ${recipientEmail.trim() || "me@example.com"}`,
      `Subject: ${subject}`,
      `Date: ${timestamp}`,
      "MIME-Version: 1.0",
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
      "",
      `--${boundary}`,
      'Content-Type: text/plain; charset="utf-8"',
      "",
      textBody,
    ];

    if (screenshot) {
      const bytes = new Uint8Array(await screenshot.arrayBuffer());
      let binary = "";
      for (let i = 0; i < bytes.length; i += 1) {
        binary += String.fromCharCode(bytes[i]);
      }
      const base64 = btoa(binary);
      emlParts.push(
        `--${boundary}`,
        `Content-Type: ${screenshot.type || "image/png"}; name="${screenshot.name}"`,
        "Content-Transfer-Encoding: base64",
        `Content-Disposition: attachment; filename="${screenshot.name}"`,
        "",
        base64
      );
    }

    emlParts.push(`--${boundary}--`, "");

    const blob = new Blob([emlParts.join("\r\n")], {
      type: "message/rfc822;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mailvet-receipt-${company
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}.eml`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg("Downloaded .eml receipt locally with zero server upload.");
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Left: 100% Local Proof-of-Submission Receipt */}
      <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-6 shadow-xl shadow-black/30">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#26262B] bg-[#141417] text-[#E5C158]">
            <MailCheck className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#FAFAFA]">
              Local Proof-of-Submission Receipt
            </h2>
            <p className="text-sm text-[#A1A1AA]">
              Prepare a timestamped confirmation &amp; screenshot locally in your
              browser
            </p>
          </div>
        </div>

        {!isPro ? (
          <SoftLockCard
            title="Proof-of-Submission Email Receipts"
            description="Generate timestamped [MailVet-Applied] confirmation receipts with your submission screenshot and tailored summary."
            onUnlock={onOpenPricing}
          >
            <div className="space-y-3 p-4">
              <div className="h-9 rounded-xl border border-[#26262B] bg-[#141417]" />
              <div className="grid grid-cols-2 gap-3">
                <div className="h-9 rounded-xl border border-[#26262B] bg-[#141417]" />
                <div className="h-9 rounded-xl border border-[#26262B] bg-[#141417]" />
              </div>
              <div className="h-20 rounded-xl border border-[#26262B] bg-[#141417]" />
            </div>
          </SoftLockCard>
        ) : (
          <form onSubmit={handleOpenMailto} className="space-y-3.5">
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#A1A1AA]">
                Your Email Address
              </label>
              <input
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#A1A1AA]">
                  Company
                </label>
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="e.g. Meridian Labs"
                  className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#A1A1AA]">
                  Role
                </label>
                <input
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="e.g. Full-Stack AI Engineer"
                  className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
                />
              </div>
            </div>

            <div className="rounded-lg border border-[#26262B] bg-[#141417] px-3.5 py-2.5 text-xs text-[#A1A1AA]">
              Subject:{" "}
              <span className="font-mono text-[#E5C158]">{subject}</span>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#A1A1AA]">
                Confirmation Screenshot (Embedded locally into .eml)
              </label>
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-[#2A2A30] bg-[#141417] px-3.5 py-2.5 text-sm text-[#D4D4D8] hover:border-[#E5C158]/40">
                <span className="inline-flex items-center gap-2">
                  <ImageIcon className="h-4 w-4 text-[#E5C158]" />
                  {screenshot
                    ? screenshot.name
                    : "Attach screenshot from Chrome Extension or manual capture"}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => setScreenshot(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                Tailored Resume Summary (Optional)
              </label>
              <textarea
                value={tailoredSummary}
                onChange={(e) => setTailoredSummary(e.target.value)}
                placeholder="Paste the tailored summary submitted with this application..."
                className="h-24 w-full resize-y rounded-xl border border-[#2A2A30] bg-[#141417] p-3 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            {statusMsg && (
              <div className="rounded-xl border border-[#E5C158]/35 bg-[#E5C158]/10 px-3.5 py-2.5 text-xs text-[#F3D77A]">
                {statusMsg}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="btn-gold-shimmer inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-4 py-2.5 text-xs font-semibold text-[#09090B] transition"
              >
                <Send className="h-3.5 w-3.5" />
                Open in Email Client
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadEml()}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#26262B] bg-[#16161A] px-4 py-2.5 text-xs font-semibold text-[#FAFAFA] transition hover:border-[#3F3F46]"
              >
                <Download className="h-3.5 w-3.5 text-[#E5C158]" />
                Download .eml Receipt
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Right: Dedicated Gmail Folder Settings */}
      <section className="space-y-5 rounded-2xl border border-[#26262B] bg-[#0E0E10] p-6 shadow-xl shadow-black/30">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#26262B] bg-[#141417] text-[#E5C158]">
            <Settings2 className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#FAFAFA]">
              Dedicated Gmail Folder Routing
            </h2>
            <p className="text-sm text-[#A1A1AA]">
              Keep receipts out of your primary inbox in{" "}
              <span className="font-mono text-[#FAFAFA]">MailVet/Submitted</span>
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-[#26262B] bg-[#141417] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E5C158]">
              <ShieldCheck className="h-4 w-4" />
              Zero-Auth Gmail Filter (100% Private)
            </span>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(GMAIL_FILTER_RULE);
                setCopiedFilter(true);
                setTimeout(() => setCopiedFilter(false), 1800);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#26262B] bg-[#16161A] px-2.5 py-1 text-[11px] font-medium text-[#FAFAFA] hover:border-[#E5C158]/40"
            >
              {copiedFilter ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  Copied Filter
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3 text-[#E5C158]" />
                  Copy Gmail Filter
                </>
              )}
            </button>
          </div>

          <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs text-[#D4D4D8]">
            <li>
              In Gmail, click the search bar&apos;s{" "}
              <strong>Show search options</strong> icon.
            </li>
            <li>
              In <strong>Subject</strong>, paste{" "}
              <code className="rounded bg-[#0E0E10] px-1.5 py-0.5 font-mono text-[#E5C158]">
                [MailVet-Applied]
              </code>{" "}
              and click <strong>Create filter</strong>.
            </li>
            <li>
              Check <strong>Skip the Inbox (Archive it)</strong> and{" "}
              <strong>Apply the label</strong> &rarr;{" "}
              <code className="rounded bg-[#0E0E10] px-1.5 py-0.5 font-mono text-[#E5C158]">
                MailVet/Submitted
              </code>
              .
            </li>
          </ol>
        </div>

        {/* Free Direct Chrome Extension Download Card */}
        <div className="rounded-xl border border-[#E5C158]/30 bg-[#141417] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Puzzle className="h-4 w-4 text-[#E5C158]" />
              <span className="text-sm font-semibold text-[#FAFAFA]">
                MailVet Auto-Fill Extension
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleDownloadExtension()}
              disabled={downloadingExt}
              className="btn-gold-shimmer inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-3 py-1.5 text-xs font-semibold text-[#09090B] shadow-sm transition hover:brightness-105 disabled:opacity-70"
            >
              {downloadingExt ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Downloading...
                </>
              ) : downloadedExt ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Downloaded!
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5" />
                  Download Extension (.zip)
                </>
              )}
            </button>
          </div>

          <p className="mt-2 text-xs text-[#A1A1AA]">
            Install free on Chrome, Brave, Edge, or Arc in 30 seconds (no store
            account required):
          </p>

          <ol className="mt-2.5 list-decimal space-y-1 pl-4 text-xs text-[#D4D4D8]">
            <li>
              Download and unzip{" "}
              <code className="rounded bg-[#0E0E10] px-1.5 py-0.5 font-mono text-[#E5C158]">
                mailvet-extension.zip
              </code>
              .
            </li>
            <li>
              Open{" "}
              <code className="rounded bg-[#0E0E10] px-1.5 py-0.5 font-mono text-[#FAFAFA]">
                chrome://extensions
              </code>{" "}
              and toggle <strong>Developer mode</strong> ON (top right).
            </li>
            <li>
              Click <strong>Load unpacked</strong> and select the unzipped folder.
            </li>
          </ol>
        </div>
      </section>
    </div>
  );
}
