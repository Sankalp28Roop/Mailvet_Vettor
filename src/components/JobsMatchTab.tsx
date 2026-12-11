"use client";

import {
  AlertTriangle,
  Bot,
  Briefcase,
  CalendarPlus,
  CheckCircle2,
  Compass,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  MapPin,
  Puzzle,
  Rocket,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { downloadIcsFile } from "@/lib/calendar";
import { extractResumeProfileClient } from "@/lib/client-gemini";
import type { RawJobListing } from "@/lib/job-sources";
import type { LocalAiConfig } from "@/lib/local-vault";
import type {
  JobFilter,
  JobListing,
  JobsMatchResponse,
  ResumeProfile,
} from "@/types/jobs";

interface JobsMatchTabProps {
  resumeText: string;
  aiConfig: LocalAiConfig;
  onRequireAiKey: (reason: string) => void;
  onOpenTailor: (job: JobListing, mode: "manual" | "queue") => void;
}

function scoreJobClient(
  job: RawJobListing,
  profile: ResumeProfile
): JobListing {
  const resumeSkillsLower = profile.skills.map((s) => s.toLowerCase());
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const req of job.requirements) {
    const reqLower = req.toLowerCase();
    const isMatched = resumeSkillsLower.some(
      (rs) => rs === reqLower || rs.includes(reqLower) || reqLower.includes(rs)
    );
    if (isMatched) matchedSkills.push(req);
    else missingSkills.push(req);
  }

  const totalReqs = Math.max(1, job.requirements.length);
  let score = Math.round((matchedSkills.length / totalReqs) * 85) + 10;

  const titleLower = job.title.toLowerCase();
  if (
    profile.targetRoles.some((role) =>
      titleLower.includes(role.toLowerCase().split(" ")[0] ?? "")
    )
  ) {
    score += 8;
  }

  let gapBoosted = false;
  if (profile.isGapDetected) {
    if (job.isBatchLocked) score -= 25;
    else if (
      job.isSkillFirst ||
      job.jobType === "apprenticeship" ||
      job.jobType === "contract" ||
      job.jobType === "internship"
    ) {
      score += 12;
      gapBoosted = true;
    }
  }

  score = Math.max(15, Math.min(98, score));
  const descLower = job.description.toLowerCase();
  const hasScamSignals =
    descLower.includes("registration fee") ||
    descLower.includes("training fee") ||
    descLower.includes("pay to intern");

  return {
    ...job,
    scamRisk: job.scamRisk ?? (hasScamSignals ? "High" : "Low"),
    gapBoosted,
    matchScore: score,
    matchedSkills,
    missingSkills,
  };
}

export function JobsMatchTab({
  resumeText,
  aiConfig,
  onRequireAiKey,
  onOpenTailor,
}: JobsMatchTabProps) {
  const [data, setData] = useState<JobsMatchResponse | null>(null);
  const [filter, setFilter] = useState<JobFilter>("all");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasResume = resumeText.trim().length > 0;

  const handleMatchJobs = async () => {
    setError(null);
    if (!hasResume) {
      setError(
        "Please upload or paste your resume in Tab 1 (or load the sample data) first."
      );
      return;
    }

    if (aiConfig.provider === "gemini" && !aiConfig.geminiKey.trim()) {
      onRequireAiKey(
        "Enter your free Gemini API key (or switch to Local Ollama) to parse your resume profile locally in your browser."
      );
      return;
    }

    setIsLoading(true);
    try {
      const profile = await extractResumeProfileClient(resumeText, aiConfig);
      const primaryQuery = profile.targetRoles[0] || "Software Engineer";

      // Strictly non-PII: sends only the generic role keyword (and optional user-provided JSearch key)
      const feedHeaders: HeadersInit = {
        "Content-Type": "application/json",
      };
      if (aiConfig.jsearchKey?.trim()) {
        feedHeaders["x-jsearch-api-key"] = aiConfig.jsearchKey.trim();
      }

      const feedRes = await fetch("/api/jobs/feed", {
        method: "POST",
        headers: feedHeaders,
        body: JSON.stringify({ query: primaryQuery }),
      });

      const feedData = (await feedRes.json()) as {
        listings?: RawJobListing[];
        sourcesUsed?: string[];
        error?: string;
      };

      if (!feedRes.ok || !feedData.listings) {
        throw new Error(feedData.error || "Failed to load public job feed.");
      }

      const scoredJobs = feedData.listings
        .map((job) => scoreJobClient(job, profile))
        .sort((a, b) => {
          if (profile.isGapDetected) {
            if (a.gapBoosted !== b.gapBoosted) return a.gapBoosted ? -1 : 1;
            if (a.isBatchLocked !== b.isBatchLocked)
              return a.isBatchLocked ? 1 : -1;
          }
          return b.matchScore - a.matchScore;
        });

      const missingCounts = new Map<string, number>();
      for (const job of scoredJobs.slice(0, 10)) {
        for (const skill of job.missingSkills) {
          missingCounts.set(skill, (missingCounts.get(skill) ?? 0) + 1);
        }
      }
      const topMissingSkills = Array.from(missingCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([skill]) => skill);

      const roadmapUrl = `https://ai-roadmapper.vercel.app?role=${encodeURIComponent(
        primaryQuery
      )}&skills=${encodeURIComponent(topMissingSkills.join(","))}`;

      setData({
        profile,
        jobs: scoredJobs,
        topMissingSkills,
        roadmapUrl,
        sourcesUsed: feedData.sourcesUsed ?? ["Curated"],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Job matching failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const filteredJobs = (data?.jobs ?? []).filter((job) => {
    if (filter === "internships") return job.jobType === "internship";
    if (filter === "full-time") return job.jobType === "full-time";
    if (filter === "skill-first") {
      return (
        job.isSkillFirst ||
        job.gapBoosted ||
        job.jobType === "apprenticeship" ||
        job.jobType === "contract"
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Top Action Card */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#26262B] bg-[#0E0E10] p-6">
        <div>
          <h2 className="flex items-center gap-2 text-base sm:text-lg font-semibold text-[#FAFAFA]">
            <Briefcase className="h-5 w-5 text-[#E5C158]" />
            Resume-Matched Jobs &amp; Internships
          </h2>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Parses your resume profile, fetches live listings (Remotive,
            Arbeitnow, optional JSearch), detects career gaps, and ranks
            skill-first roles.
          </p>
        </div>

        <button
          type="button"
          onClick={handleMatchJobs}
          disabled={isLoading}
          className="btn-gold-shimmer inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-5 py-2.5 text-xs font-semibold text-[#09090B] shadow-[0_0_20px_rgba(212,175,55,0.22)] transition disabled:opacity-60"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Scanning Resume &amp; Live Jobs...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              {data ? "Refresh Matched Jobs" : "Find Resume-Matched Jobs"}
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {data && (
        <>
          {/* Parsed Profile Summary */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Detected Resume Profile
                </h3>
                <span className="text-xs text-[#6B7280]">
                  Sources: {data.sourcesUsed.join(", ")}
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
                <span className="rounded-lg border border-[#E5C158]/35 bg-[#141417] px-2.5 py-1 text-[#E5C158]">
                  Target: {data.profile.targetRoles.join(", ")}
                </span>
                <span className="rounded-lg border border-[#26262B] bg-[#141417] px-2.5 py-1 text-[#FAFAFA]">
                  Level: {data.profile.experienceLevel}
                </span>
                {data.profile.graduationYear && (
                  <span className="rounded-lg border border-[#26262B] bg-[#141417] px-2.5 py-1 text-[#FAFAFA]">
                    Graduated: {data.profile.graduationYear}
                  </span>
                )}
              </div>
              <p className="mt-2.5 text-xs text-[#A1A1AA]">
                {data.profile.gapSummary}
              </p>
            </div>

            {/* Module 5: Bridge Your Gap Roadmap Card */}
            <div
              className={`rounded-2xl border p-5 ${
                data.profile.isGapDetected
                  ? "border-[#E5C158]/40 bg-[#141417]"
                  : "border-[#26262B] bg-[#0E0E10]"
              }`}
            >
              <div className="flex items-center gap-2">
                <Compass className="h-4 w-4 text-[#E5C158]" />
                <h3 className="text-xs font-semibold text-[#FAFAFA]">
                  {data.profile.isGapDetected
                    ? "Bridge Your Gap — Action Plan"
                    : "Upskilling & Proof-of-Work"}
                </h3>
              </div>
              <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#A1A1AA]">
                {data.profile.isGapDetected
                  ? "Turn your gap into verifiable proof-of-work: ship deployed projects, consistent GitHub commits, and open-source/freelance PRs targeting these top missing skills:"
                  : "Close your top recurring skill gaps across matched roles with a structured roadmap:"}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {data.topMissingSkills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-md border border-[#E5C158]/30 bg-[#0E0E10] px-2.5 py-0.5 text-xs text-[#E5C158]"
                  >
                    {skill}
                  </span>
                ))}
              </div>
              <a
                href={data.roadmapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-gold-shimmer mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-3 py-2 text-xs font-semibold text-[#09090B] transition"
              >
                <Rocket className="h-3.5 w-3.5" />
                Generate Your Upskilling Roadmap
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["all", "All"],
                ["internships", "Internships"],
                ["full-time", "Full-Time"],
                ["skill-first", "Skill-First / Gap-Friendly"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-xl border px-3.5 py-1.5 text-xs font-medium transition ${
                  filter === key
                    ? "border-[#E5C158]/50 bg-[#18181B] text-[#FAFAFA]"
                    : "border-[#26262B] bg-[#0E0E10] text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#FAFAFA]"
                }`}
              >
                {label}
              </button>
            ))}
            <span className="ml-auto text-xs text-[#6B7280]">
              Showing {filteredJobs.length} listing(s)
            </span>
          </div>

          {/* Job Cards Grid */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filteredJobs.map((job) => (
              <article
                key={job.id}
                className="flex flex-col justify-between rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5 shadow-xl shadow-black/30 transition hover:border-[#E5C158]/35"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-[#FAFAFA]">
                        {job.title}
                      </h3>
                      <p className="mt-0.5 flex items-center gap-2 text-xs sm:text-sm text-[#A1A1AA]">
                        <span>{job.company}</span>
                        <span>&bull;</span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {job.location}
                        </span>
                      </p>
                    </div>

                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        job.matchScore >= 75
                          ? "border-emerald-500/30 bg-emerald-950/40 text-emerald-300"
                          : job.matchScore >= 50
                            ? "border-[#E5C158]/40 bg-[#E5C158]/10 text-[#E5C158]"
                            : "border-rose-500/30 bg-rose-950/40 text-rose-300"
                      }`}
                    >
                      {job.matchScore}% Match
                    </span>
                  </div>

                  {/* Badges */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span className="rounded-md border border-[#26262B] bg-[#141417] px-2.5 py-0.5 text-xs capitalize text-[#D4D4D8]">
                      {job.jobType}
                    </span>
                    <span className="rounded-md border border-[#26262B] bg-[#141417] px-2.5 py-0.5 text-xs text-[#A1A1AA]">
                      {job.source}
                    </span>
                    {job.salary && (
                      <span className="rounded-md border border-emerald-500/20 bg-emerald-950/30 px-2.5 py-0.5 text-xs text-emerald-300">
                        {job.salary}
                      </span>
                    )}
                    {job.gapBoosted && (
                      <span className="rounded-md border border-[#E5C158]/35 bg-[#E5C158]/10 px-2.5 py-0.5 text-xs font-medium text-[#E5C158]">
                        Skill-First / Gap-Friendly Boost
                      </span>
                    )}
                    {data.profile.isGapDetected && job.isBatchLocked && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#E5C158]/40 bg-[#E5C158]/10 px-2.5 py-0.5 text-xs font-medium text-[#E5C158]">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {job.batchWarning ||
                          "High Rejection Risk — Likely Batch Cutoff"}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs ${
                        job.scamRisk === "High"
                          ? "border-rose-500/30 bg-rose-950/40 text-rose-300"
                          : job.scamRisk === "Medium"
                            ? "border-[#E5C158]/40 bg-[#E5C158]/10 text-[#E5C158]"
                            : "border-[#26262B] bg-[#141417] text-[#A1A1AA]"
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-[#E5C158]" />
                      {job.scamRisk} Scam Risk
                    </span>
                    {job.deadlineIso && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadIcsFile({
                            title: `Apply: ${job.title} @ ${job.company}`,
                            dateIso: job.deadlineIso!,
                            description: `Application deadline for ${job.title} at ${job.company}. Link: ${job.url}`,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-[#26262B] bg-[#16161A] px-2.5 py-0.5 text-xs font-medium text-[#FAFAFA] transition hover:border-[#E5C158]/40"
                      >
                        <CalendarPlus className="h-3.5 w-3.5 text-[#E5C158]" />
                        Deadline {job.deadlineIso} (.ics)
                      </button>
                    )}
                  </div>

                  <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-[#A1A1AA]">
                    {job.description}
                  </p>

                  {/* Matched & Missing Skills */}
                  <div className="mt-3 space-y-1.5 text-xs">
                    {job.matchedSkills.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        {job.matchedSkills.map((s) => (
                          <span
                            key={s}
                            className="rounded border border-emerald-500/20 bg-emerald-950/30 px-1.5 py-0.5 text-emerald-300"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    )}
                    {job.missingSkills.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <XCircle className="h-3.5 w-3.5 text-rose-400" />
                        {job.missingSkills.map((s) => (
                          <span
                            key={s}
                            className="rounded border border-rose-500/20 bg-rose-950/30 px-1.5 py-0.5 text-rose-300"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Dual Apply Mode Actions */}
                <div className="mt-4 flex flex-wrap gap-2 border-t border-[#26262B] pt-3.5">
                  <button
                    type="button"
                    onClick={() => onOpenTailor(job, "manual")}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#26262B] bg-[#16161A] px-3 py-2 text-xs font-medium text-[#FAFAFA] transition hover:border-[#3F3F46]"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#E5C158]" />
                    Manual Apply (ATS Tailor)
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenTailor(job, "queue")}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E5C158]/35 bg-[#18181B] px-3 py-2 text-xs font-medium text-[#E5C158] transition hover:border-[#E5C158]/60"
                  >
                    <Bot className="h-3.5 w-3.5" />
                    AI Assisted / Auto-Apply
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {/* Free Downloadable Chrome Extension Card */}
      <div className="rounded-2xl border border-[#E5C158]/30 bg-[#0E0E10] p-6 shadow-xl shadow-black/30">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5C158]/30 bg-[#141417] text-[#E5C158]">
              <Puzzle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-semibold text-[#FAFAFA]">
                Install MailVet Auto-Fill Extension (Free Beta)
              </h3>
              <p className="text-sm text-[#A1A1AA]">
                Auto-fill ATS forms in your logged-in browser — no Chrome Web
                Store account needed.
              </p>
            </div>
          </div>

          <a
            href="/mailvet-extension.zip"
            download="mailvet-extension.zip"
            className="btn-gold-shimmer inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#09090B] shadow-[0_0_20px_rgba(212,175,55,0.22)] transition hover:brightness-105"
          >
            <Download className="h-4 w-4" />
            Download Extension (.zip)
          </a>
        </div>

        <ol className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3 sm:text-sm">
          <li className="rounded-xl border border-[#26262B] bg-[#141417] p-3.5 text-[#D4D4D8]">
            <span className="font-semibold text-[#E5C158]">1. Unzip:</span>{" "}
            Extract{" "}
            <code className="font-mono text-[#FAFAFA]">
              mailvet-extension.zip
            </code>{" "}
            on your laptop.
          </li>
          <li className="rounded-xl border border-[#26262B] bg-[#141417] p-3.5 text-[#D4D4D8]">
            <span className="font-semibold text-[#E5C158]">
              2. Developer Mode:
            </span>{" "}
            Open{" "}
            <code className="font-mono text-[#FAFAFA]">
              chrome://extensions
            </code>{" "}
            in Chrome/Brave/Edge and turn ON <strong>Developer mode</strong>.
          </li>
          <li className="rounded-xl border border-[#26262B] bg-[#141417] p-3.5 text-[#D4D4D8]">
            <span className="font-semibold text-[#E5C158]">
              3. Load Unpacked:
            </span>{" "}
            Click <strong>Load unpacked</strong> and select the unzipped folder.
          </li>
        </ol>
      </div>
    </div>
  );
}
