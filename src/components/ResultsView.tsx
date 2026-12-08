"use client";

import {
  AlertTriangle,
  CalendarPlus,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  Info,
  ShieldAlert,
  Sparkles,
  Target,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { buildGoogleCalendarUrl, downloadIcsFile } from "@/lib/calendar";
import { formatAnalysisMarkdown } from "@/lib/markdown-report";
import type {
  AnalysisResult,
  EligibilityStatus,
  RecommendationVerdict,
} from "@/types/analysis";

interface ResultsViewProps {
  result: AnalysisResult;
  meta?: { subject?: string; sender?: string };
}

function getEligibilityPillClass(status: EligibilityStatus): string {
  switch (status) {
    case "Eligible":
      return "border-emerald-500/30 bg-emerald-950/40 text-emerald-300";
    case "Partially Eligible":
      return "border-[#E5C158]/40 bg-[#E5C158]/10 text-[#E5C158]";
    case "Not Eligible":
      return "border-rose-500/30 bg-rose-950/40 text-rose-300";
    case "N/A":
    default:
      return "border-[#26262B] bg-[#141417] text-[#A1A1AA]";
  }
}

function getVerdictPillClass(verdict: RecommendationVerdict): string {
  switch (verdict) {
    case "Apply":
      return "border-emerald-500/30 bg-emerald-950/40 text-emerald-300";
    case "Consider Applying":
      return "border-[#E5C158]/40 bg-[#E5C158]/10 text-[#E5C158]";
    case "Skip":
      return "border-rose-500/30 bg-rose-950/40 text-rose-300";
    case "N/A":
    default:
      return "border-[#26262B] bg-[#141417] text-[#A1A1AA]";
  }
}

export function ResultsView({ result, meta }: ResultsViewProps) {
  const [copied, setCopied] = useState(false);

  const markdown = formatAnalysisMarkdown(result, meta);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard permission denied
    }
  };

  const handleDownload = () => {
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "mailvet-analysis-report.md";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const breakdown = result.detailed_breakdown;
  const breakdownItems: Array<{
    label: string;
    value: string | string[];
  }> = [];

  if (breakdown.sender_organization?.trim()) {
    breakdownItems.push({
      label: "Sender / Organization",
      value: breakdown.sender_organization.trim(),
    });
  }
  if (breakdown.opportunity_topic?.trim()) {
    breakdownItems.push({
      label: "Opportunity / Topic",
      value: breakdown.opportunity_topic.trim(),
    });
  }
  if (breakdown.key_requirements && breakdown.key_requirements.length > 0) {
    breakdownItems.push({
      label: "Key Requirements / Qualifications",
      value: breakdown.key_requirements,
    });
  }
  if (breakdown.deadlines_dates?.trim()) {
    breakdownItems.push({
      label: "Deadlines & Important Dates",
      value: breakdown.deadlines_dates.trim(),
    });
  }
  if (breakdown.compensation_benefits?.trim()) {
    breakdownItems.push({
      label: "Compensation / Benefits / Details",
      value: breakdown.compensation_benefits.trim(),
    });
  }
  if (breakdown.links_next_steps && breakdown.links_next_steps.length > 0) {
    breakdownItems.push({
      label: "Links / Next Steps",
      value: breakdown.links_next_steps,
    });
  }

  return (
    <section className="mt-10 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#26262B] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#26262B] bg-[#141417] text-[#E5C158]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#FAFAFA]">
              Executive Intelligence Report
            </h2>
            <p className="text-sm text-[#A1A1AA]">
              {result.is_opportunity
                ? "Opportunity detected — evaluated strictly against your resume"
                : "Non-opportunity email — summary & extracted details only"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#26262B] bg-[#16161A] px-3.5 py-2 text-xs font-medium text-[#FAFAFA] transition hover:border-[#3F3F46]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Copied Markdown
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#E5C158]" />
                Copy Markdown Report
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5C158]/35 bg-[#18181B] px-3.5 py-2 text-xs font-medium text-[#E5C158] transition hover:border-[#E5C158]/60"
          >
            <Download className="h-3.5 w-3.5" />
            Download Report (.md)
          </button>

          {result.calendar_event && (
            <>
              <a
                href={buildGoogleCalendarUrl({
                  title: result.calendar_event.title,
                  dateIso: result.calendar_event.date_iso,
                  description: result.calendar_event.description ?? undefined,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#26262B] bg-[#16161A] px-3.5 py-2 text-xs font-medium text-[#FAFAFA] transition hover:border-[#3F3F46]"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-[#E5C158]" />
                Add to Google Calendar
                <ExternalLink className="h-3 w-3 text-[#A1A1AA]" />
              </a>

              <button
                type="button"
                onClick={() =>
                  downloadIcsFile({
                    title: result.calendar_event!.title,
                    dateIso: result.calendar_event!.date_iso,
                    description:
                      result.calendar_event!.description ?? undefined,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#26262B] bg-[#16161A] px-3.5 py-2 text-xs font-medium text-[#FAFAFA] transition hover:border-[#3F3F46]"
              >
                <Download className="h-3.5 w-3.5 text-[#E5C158]" />
                Download .ics
              </button>
            </>
          )}
        </div>
      </div>

      {/* Scam & Paid-Internship Red-Flag Detector Banner */}
      {(result.scam_risk === "Medium" || result.scam_risk === "High") && (
        <div
          role="alert"
          className={`rounded-2xl border p-4 ${
            result.scam_risk === "High"
              ? "border-rose-500/35 bg-rose-950/35 text-rose-200"
              : "border-[#E5C158]/40 bg-[#E5C158]/10 text-[#F3D77A]"
          }`}
        >
          <div className="flex items-start gap-3">
            <ShieldAlert
              className={`mt-0.5 h-5 w-5 shrink-0 ${
                result.scam_risk === "High" ? "text-rose-400" : "text-[#E5C158]"
              }`}
            />
            <div>
              <h3 className="text-sm font-semibold">
                {result.scam_risk} Scam / Paid-Internship Risk Detected
              </h3>
              {result.red_flags.length > 0 && (
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs opacity-90">
                  {result.red_flags.map((flag, idx) => (
                    <li key={idx}>{flag}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Card 1: Executive Summary */}
        <article className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-6 shadow-xl shadow-black/30">
          <div className="mb-3 flex items-center gap-2">
            <Info className="h-4 w-4 text-[#E5C158]" />
            <h3 className="text-base sm:text-lg font-semibold text-[#FAFAFA]">
              1. Executive Summary
            </h3>
          </div>
          <p className="text-sm sm:text-[15px] leading-relaxed text-[#D4D4D8]">
            {result.executive_summary}
          </p>
        </article>

        {/* Card 4: Application Recommendation */}
        <article className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-6 shadow-xl shadow-black/30">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-[#E5C158]" />
              <h3 className="text-base sm:text-lg font-semibold text-[#FAFAFA]">
                4. Application Recommendation
              </h3>
            </div>
            <span
              className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-semibold ${getVerdictPillClass(
                result.application_recommendation.verdict
              )}`}
            >
              {result.application_recommendation.verdict}
            </span>
          </div>
          <p className="text-sm sm:text-[15px] leading-relaxed text-[#D4D4D8]">
            {result.is_opportunity
              ? result.application_recommendation.reasoning
              : result.application_recommendation.reasoning ||
                "N/A — No opportunity detected"}
          </p>
        </article>

        {/* Card 2: Detailed Breakdown */}
        <article className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-6 shadow-xl shadow-black/30">
          <div className="mb-4 flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-[#E5C158]" />
            <h3 className="text-base sm:text-lg font-semibold text-[#FAFAFA]">
              2. Detailed Breakdown
            </h3>
          </div>
          {breakdownItems.length > 0 ? (
            <dl className="space-y-3.5">
              {breakdownItems.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-[#26262B] bg-[#141417] p-3.5"
                >
                  <dt className="text-xs font-medium uppercase tracking-wider text-[#A1A1AA]">
                    {item.label}
                  </dt>
                  <dd className="mt-1 text-sm leading-relaxed text-[#FAFAFA]">
                    {Array.isArray(item.value) ? (
                      <ul className="list-disc space-y-1 pl-4">
                        {item.value.map((entry, idx) => (
                          <li key={`${item.label}-${idx}`}>{entry}</li>
                        ))}
                      </ul>
                    ) : (
                      item.value
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-xs text-[#A1A1AA]">
              No structured metadata fields were explicitly mentioned in this
              email.
            </p>
          )}
        </article>

        {/* Card 3: Eligibility Assessment */}
        <article className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-6 shadow-xl shadow-black/30">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-[#E5C158]" />
              <h3 className="text-base sm:text-lg font-semibold text-[#FAFAFA]">
                3. Eligibility Assessment (Resume Match)
              </h3>
            </div>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getEligibilityPillClass(
                result.eligibility_assessment.eligibility_status
              )}`}
            >
              {result.eligibility_assessment.eligibility_status}
            </span>
          </div>

          {!result.is_opportunity ? (
            <div className="rounded-xl border border-[#26262B] bg-[#141417] p-4 text-xs text-[#A1A1AA]">
              {result.eligibility_assessment.summary_note ||
                "N/A — No opportunity detected"}
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Matched Qualifications
                </h4>
                {result.eligibility_assessment.matched_qualifications.length >
                0 ? (
                  <ul className="space-y-1.5">
                    {result.eligibility_assessment.matched_qualifications.map(
                      (item, idx) => (
                        <li
                          key={`match-${idx}`}
                          className="flex items-start gap-2 rounded-lg border border-emerald-500/20 bg-emerald-950/25 px-3 py-2 text-sm text-[#FAFAFA]"
                        >
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span>{item}</span>
                        </li>
                      )
                    )}
                  </ul>
                ) : (
                  <p className="text-xs text-[#6B7280]">
                    No explicit matches found in the provided resume.
                  </p>
                )}
              </div>

              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-rose-400">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Missing Qualifications / Gaps
                </h4>
                {result.eligibility_assessment.missing_qualifications.length >
                0 ? (
                  <ul className="space-y-1.5">
                    {result.eligibility_assessment.missing_qualifications.map(
                      (item, idx) => (
                        <li
                          key={`gap-${idx}`}
                          className="flex items-start gap-2 rounded-lg border border-rose-500/20 bg-rose-950/25 px-3 py-2 text-sm text-[#FAFAFA]"
                        >
                          <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                          <span>{item}</span>
                        </li>
                      )
                    )}
                  </ul>
                ) : (
                  <p className="text-xs text-[#6B7280]">
                    No missing qualifications identified.
                  </p>
                )}
              </div>
            </div>
          )}
        </article>
      </div>
    </section>
  );
}
