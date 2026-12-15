"use client";

import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bot,
  Briefcase,
  Check,
  CheckCircle2,
  Compass,
  Download,
  Eye,
  EyeOff,
  FileCode,
  FileText,
  Globe,
  HelpCircle,
  Loader2,
  Palette,
  Plus,
  Printer,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ResumePreview } from "@/components/studio/ResumePreview";
import {
  analyzeStuckActivityClient,
  suggestGroundedRewriteClient,
  translateStudioContentClient,
  type GroundedRewriteSuggestion,
} from "@/lib/client-gemini";
import { parseResumeFileClient } from "@/lib/client-parser";
import {
  DEFAULT_AI_CONFIG,
  loadAiConfig,
  loadResumeLocally,
  type LocalAiConfig,
} from "@/lib/local-vault";
import {
  parseRawTextToStudioResume,
  resumeDataToRawAtsText,
  runClientAtsScan,
} from "@/lib/studio-ats";
import {
  COLOR_THEMES,
  EMPTY_STUDIO_RESUME,
  LANGUAGE_LABELS,
  TEMPLATE_META,
  type StudioColorId,
  type StudioLanguage,
  type StudioResumeData,
  type StudioSectionKey,
  type StudioTemplateId,
} from "@/types/resume-studio";

const STUDIO_VERSIONS_KEY = "mailvet_studio_versions_v1";

interface PendingRewrite {
  targetType: "summary" | "bullet";
  expId?: string;
  bulletIdx?: number;
  suggestion: GroundedRewriteSuggestion;
  draftEdit: string;
  isEditing: boolean;
}

export function ResumeStudioApp() {
  const [versions, setVersions] = useState<StudioResumeData[]>([
    EMPTY_STUDIO_RESUME,
  ]);
  const [activeVersionId, setActiveVersionId] = useState<string>(
    EMPTY_STUDIO_RESUME.id
  );
  const [aiConfig, setAiConfig] = useState<LocalAiConfig>(DEFAULT_AI_CONFIG);
  const [rightTab, setRightTab] = useState<"visual" | "raw-ats" | "checker">(
    "visual"
  );
  const [mobilePane, setMobilePane] = useState<"editor" | "preview" | "ats">(
    "editor"
  );
  const [jobDescription, setJobDescription] = useState("");
  const [polishingKey, setPolishingKey] = useState<string | null>(null);
  const [pendingRewrite, setPendingRewrite] = useState<PendingRewrite | null>(
    null
  );
  const [translating, setTranslating] = useState(false);
  const [translatedAtsNote, setTranslatedAtsNote] = useState<string | null>(
    null
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // LinkedIn Import Modal
  const [linkedinOpen, setLinkedinOpen] = useState(false);
  const [linkedinDraft, setLinkedinDraft] = useState("");

  // AI Activity Analyzer & Website Guide Modal
  const [helpOpen, setHelpOpen] = useState(false);
  const [stuckIssue, setStuckIssue] = useState("");
  const [diagnosing, setDiagnosing] = useState(false);
  const [diagnosisResult, setDiagnosisResult] = useState<{
    diagnosis: string;
    stepsToFix: string[];
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const cfg = loadAiConfig();
      if (!active) return;
      setAiConfig(cfg);

      try {
        const raw = localStorage.getItem(STUDIO_VERSIONS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as StudioResumeData[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setVersions(parsed);
            setActiveVersionId(parsed[0].id);
            return;
          }
        }
      } catch {
        // Ignore storage errors
      }

      // If no studio versions yet, hydrate from user's own MailVet local resume (never fake data)
      const saved = await loadResumeLocally();
      if (active && saved.resumeText.trim()) {
        const hydrated = parseRawTextToStudioResume(
          saved.resumeText,
          EMPTY_STUDIO_RESUME
        );
        setVersions([hydrated]);
        setActiveVersionId(hydrated.id);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const data = useMemo(
    () =>
      versions.find((v) => v.id === activeVersionId) ??
      versions[0] ??
      EMPTY_STUDIO_RESUME,
    [versions, activeVersionId]
  );

  const persistVersions = (nextList: StudioResumeData[]) => {
    setVersions(nextList);
    try {
      localStorage.setItem(STUDIO_VERSIONS_KEY, JSON.stringify(nextList));
    } catch {
      // Ignore storage errors
    }
  };

  const updateData = (
    updater:
      | StudioResumeData
      | ((prev: StudioResumeData) => StudioResumeData)
  ) => {
    const nextList = versions.map((v) => {
      if (v.id !== data.id) return v;
      return typeof updater === "function" ? updater(v) : updater;
    });
    persistVersions(nextList);
  };

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3500);
  };

  const atsReport = useMemo(
    () => runClientAtsScan(data, jobDescription),
    [data, jobDescription]
  );

  const handleCreateVersion = () => {
    const label = window.prompt(
      "Name for this resume version (e.g., Cybersecurity Resume, Internship Resume):",
      `Version ${versions.length + 1}`
    );
    if (!label?.trim()) return;
    const cloned: StudioResumeData = {
      ...data,
      id: `ver-${Date.now()}`,
      versionName: label.trim(),
    };
    const next = [cloned, ...versions];
    persistVersions(next);
    setActiveVersionId(cloned.id);
    flash(`Created version "${cloned.versionName}".`);
  };

  const handleMoveSection = (key: StudioSectionKey, dir: -1 | 1) => {
    updateData((prev) => {
      const idx = prev.sectionOrder.indexOf(key);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= prev.sectionOrder.length) {
        return prev;
      }
      const nextOrder = [...prev.sectionOrder];
      [nextOrder[idx], nextOrder[target]] = [nextOrder[target], nextOrder[idx]];
      return { ...prev, sectionOrder: nextOrder };
    });
  };

  const handleToggleSection = (key: StudioSectionKey) => {
    updateData((prev) => {
      const hidden = prev.hiddenSections.includes(key)
        ? prev.hiddenSections.filter((k) => k !== key)
        : [...prev.hiddenSections, key];
      return { ...prev, hiddenSections: hidden };
    });
  };

  const handleImportResume = async (file: File) => {
    try {
      const text = await parseResumeFileClient(file);
      updateData((prev) => parseRawTextToStudioResume(text, prev));
      flash(`Imported "${file.name}" locally in your browser.`);
    } catch (err) {
      flash(
        err instanceof Error ? err.message : "Failed to import resume file."
      );
    }
  };

  const handleApplyLinkedinImport = () => {
    if (!linkedinDraft.trim()) return;
    updateData((prev) => parseRawTextToStudioResume(linkedinDraft, prev));
    setLinkedinOpen(false);
    setLinkedinDraft("");
    flash("LinkedIn profile normalized into your resume. Please verify fields.");
  };

  const handleRequestRewrite = async (
    targetType: "summary" | "bullet",
    originalText: string,
    roleContext: string,
    expId?: string,
    bulletIdx?: number
  ) => {
    if (!originalText.trim()) {
      flash("Enter some text first so AI can rewrite from your real facts.");
      return;
    }
    const key =
      targetType === "summary" ? "summary" : `${expId}-${bulletIdx}`;
    setPolishingKey(key);
    try {
      const suggestion = await suggestGroundedRewriteClient(
        targetType,
        originalText,
        roleContext,
        jobDescription,
        aiConfig
      );
      setPendingRewrite({
        targetType,
        expId,
        bulletIdx,
        suggestion,
        draftEdit: suggestion.suggested,
        isEditing: false,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "AI suggestion failed.";
      flash(
        msg === "GEMINI_KEY_MISSING"
          ? "Add your Gemini API key (or Ollama) in MailVet's top header / Keys Guide to use AI rewrites."
          : msg
      );
    } finally {
      setPolishingKey(null);
    }
  };

  const handleAcceptRewrite = (finalText: string) => {
    if (!pendingRewrite) return;
    if (pendingRewrite.targetType === "summary") {
      updateData((prev) => ({ ...prev, summary: finalText }));
    } else if (
      pendingRewrite.expId !== undefined &&
      pendingRewrite.bulletIdx !== undefined
    ) {
      const { expId, bulletIdx } = pendingRewrite;
      updateData((prev) => ({
        ...prev,
        experience: prev.experience.map((item) =>
          item.id !== expId
            ? item
            : {
                ...item,
                bullets: item.bullets.map((b, i) =>
                  i === bulletIdx ? finalText : b
                ),
              }
        ),
      }));
    }
    setPendingRewrite(null);
    flash("Applied verified rewrite.");
  };

  const handleTranslateResume = async () => {
    if (data.language !== "hi" && data.language !== "ur" && data.language !== "en") {
      flash("AI translation is enabled for English, Hindi, and Urdu.");
      return;
    }
    setTranslating(true);
    try {
      const bullets = data.experience.flatMap((e) => e.bullets);
      const atsSummary = `Parseability ${atsReport.parseabilityScore}/100, Job Match ${atsReport.jobMatchScore}/100, Content Impact ${atsReport.contentImpactScore}/100, ATS Risk: ${atsReport.atsRisk}.`;
      const translated = await translateStudioContentClient(
        data.language,
        data.summary,
        bullets,
        atsSummary,
        aiConfig
      );

      let cursor = 0;
      updateData((prev) => ({
        ...prev,
        summary: translated.summary || prev.summary,
        experience: prev.experience.map((exp) => {
          const nextBullets = exp.bullets.map((_, idx) => {
            const val = translated.bullets[cursor + idx];
            return val || exp.bullets[idx];
          });
          cursor += exp.bullets.length;
          return { ...exp, bullets: nextBullets };
        }),
      }));
      setTranslatedAtsNote(translated.atsFeedbackTranslated);
      flash(
        `Translated resume & ATS feedback to ${LANGUAGE_LABELS[data.language].name}.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Translation failed.";
      flash(
        msg === "GEMINI_KEY_MISSING"
          ? "Add your Gemini API key (or Ollama) in MailVet's Keys Guide to translate into Hindi/Urdu."
          : msg
      );
    } finally {
      setTranslating(false);
    }
  };

  const handleDiagnoseActivity = async () => {
    setDiagnosing(true);
    const contextSummary = [
      `Active Version: ${data.versionName} (${data.template})`,
      `AI Provider: ${aiConfig.provider} (Gemini Key Set: ${Boolean(aiConfig.geminiKey.trim())})`,
      `Name: ${atsReport.detectedEntities.name || "Missing"}, Email: ${atsReport.detectedEntities.email || "Missing"}, Phone: ${atsReport.detectedEntities.phone || "Missing"}`,
      `Sections Filled: ${atsReport.detectedEntities.sections.join(", ") || "None"}`,
      `Scores -> Parseability: ${atsReport.parseabilityScore}, Job Match: ${atsReport.jobMatchScore}, Keyword Coverage: ${atsReport.keywordCoverageScore}, Impact: ${atsReport.contentImpactScore}, Risk: ${atsReport.atsRisk}`,
      `JD Provided: ${jobDescription.trim().length > 0 ? "Yes" : "No"}`,
    ].join("\n");

    const hasAi =
      aiConfig.provider === "ollama" || aiConfig.geminiKey.trim().length > 0;

    if (!hasAi) {
      const steps: string[] = [];
      if (!atsReport.detectedEntities.name || !atsReport.detectedEntities.email) {
        steps.push(
          "1. Fill in your Full Name, Email, and Phone in Personal Details (or import your PDF/DOCX)."
        );
      }
      if (atsReport.detectedEntities.sections.length < 3) {
        steps.push(
          "2. Add at least Work Experience/Projects, Skills, and Education."
        );
      }
      if (!jobDescription.trim()) {
        steps.push(
          "3. Paste a target Job Description in the ATS Checker tab to unlock weighted keyword matching."
        );
      }
      steps.push(
        "4. Add a free Gemini API key in MailVet's bottom-left Keys & Setup Guide to enable AI grounded rewrites and Hindi/Urdu translation."
      );
      setDiagnosisResult({
        diagnosis:
          "Diagnostic completed locally (no API key needed for basic checks).",
        stepsToFix: steps,
      });
      setDiagnosing(false);
      return;
    }

    try {
      const res = await analyzeStuckActivityClient(
        contextSummary,
        stuckIssue,
        aiConfig
      );
      setDiagnosisResult(res);
    } catch (err) {
      flash(err instanceof Error ? err.message : "AI diagnosis failed.");
    } finally {
      setDiagnosing(false);
    }
  };

  const downloadBlob = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportTxt = () => {
    downloadBlob(
      resumeDataToRawAtsText(data),
      "mailvet-ats-resume.txt",
      "text/plain;charset=utf-8"
    );
  };

  const handleExportWord = () => {
    const html = `<html><head><meta charset="utf-8"><title>${data.personal.fullName || "Resume"}</title></head><body style="font-family:Arial,sans-serif;line-height:1.5;"><pre style="font-family:Arial,sans-serif;white-space:pre-wrap;">${resumeDataToRawAtsText(
      data
    )}</pre></body></html>`;
    downloadBlob(html, "mailvet-resume.doc", "application/msword");
  };

  const handleExportJson = () => {
    downloadBlob(
      JSON.stringify(data, null, 2),
      "mailvet-resume-backup.json",
      "application/json"
    );
  };

  const activeTemplateMeta = TEMPLATE_META[data.template];

  return (
    <div className="min-h-screen bg-[#050505] text-[#FAFAFA]">
      {/* Studio Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#26262B] bg-[#050505]/95 px-4 py-3 backdrop-blur-md print:hidden sm:px-6">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#26262B] bg-[#141417] px-3 py-1.5 text-xs font-medium text-[#FAFAFA] transition hover:border-[#E5C158]/50 hover:text-[#E5C158]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to MailVet
            </Link>
            <div className="flex items-center gap-2">
              <Image
                src="/logo.png"
                alt="MailVet"
                width={28}
                height={28}
                className="h-7 w-7 rounded-lg border border-[#E5C158]/30 object-cover"
              />
              <div>
                <h1 className="text-sm font-bold text-[#FAFAFA] sm:text-base">
                  MailVet Resume Studio &amp; ATS Simulator
                </h1>
                <p className="hidden text-xs text-[#A1A1AA] sm:block">
                  Zero Fake Defaults &bull; Multi-Version Career Vault &bull;
                  Weighted ATS Engine
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5C158]/40 bg-[#141417] px-3 py-1.5 text-xs font-semibold text-[#E5C158] transition hover:border-[#E5C158]"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              AI Activity Fix &amp; Guide
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImportResume(file);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#26262B] bg-[#141417] px-3 py-1.5 text-xs font-medium text-[#FAFAFA] transition hover:border-[#E5C158]/40"
            >
              <Upload className="h-3.5 w-3.5 text-[#E5C158]" />
              Import PDF/DOCX
            </button>
            <button
              type="button"
              onClick={() => setLinkedinOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#26262B] bg-[#141417] px-3 py-1.5 text-xs font-medium text-[#FAFAFA] transition hover:border-[#E5C158]/40"
            >
              <Briefcase className="h-3.5 w-3.5 text-[#E5C158]" />
              Import LinkedIn
            </button>
            <button
              type="button"
              onClick={() => {
                setRightTab("visual");
                setTimeout(() => window.print(), 80);
              }}
              className="btn-gold-shimmer inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-3.5 py-1.5 text-xs font-semibold text-[#09090B]"
            >
              <Printer className="h-3.5 w-3.5" />
              Save PDF
            </button>
            <button
              type="button"
              onClick={handleExportWord}
              className="inline-flex items-center gap-1 rounded-xl border border-[#26262B] bg-[#141417] px-2.5 py-1.5 text-xs font-medium text-[#FAFAFA] hover:border-[#E5C158]/40"
            >
              <FileText className="h-3.5 w-3.5 text-[#E5C158]" />
              .doc
            </button>
            <button
              type="button"
              onClick={handleExportTxt}
              className="inline-flex items-center gap-1 rounded-xl border border-[#26262B] bg-[#141417] px-2.5 py-1.5 text-xs font-medium text-[#FAFAFA] hover:border-[#E5C158]/40"
            >
              <Download className="h-3.5 w-3.5 text-[#E5C158]" />
              .txt
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1 rounded-xl border border-[#26262B] bg-[#141417] px-2.5 py-1.5 text-xs font-medium text-[#FAFAFA] hover:border-[#E5C158]/40"
            >
              <FileCode className="h-3.5 w-3.5 text-[#E5C158]" />
              JSON
            </button>
          </div>
        </div>
      </header>

      {statusMsg && (
        <div className="mx-auto mt-3 max-w-[1600px] px-4 print:hidden sm:px-6">
          <div className="rounded-xl border border-[#E5C158]/40 bg-[#141417] px-4 py-2 text-xs text-[#F3D77A]">
            {statusMsg}
          </div>
        </div>
      )}

      {/* Grounded AI Rewrite Confirmation Card ([Accept] [Edit] [Reject]) */}
      {pendingRewrite && (
        <div className="mx-auto mt-4 max-w-[1600px] px-4 print:hidden sm:px-6">
          <div className="rounded-2xl border border-[#E5C158]/50 bg-[#0E0E10] p-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#E5C158]">
                  Fact-Grounded AI Suggestion (Review Before Applying)
                </p>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  <strong>Why:</strong> {pendingRewrite.suggestion.reason} &bull;{" "}
                  <strong>Source Evidence:</strong> &ldquo;
                  {pendingRewrite.suggestion.sourceEvidence}&rdquo;
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingRewrite(null)}
                className="rounded p-1 text-[#A1A1AA] hover:text-[#FAFAFA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-[#26262B] bg-[#141417] p-3 text-xs text-[#A1A1AA]">
                <span className="mb-1 block font-semibold text-[#FAFAFA]">
                  Original:
                </span>
                {pendingRewrite.suggestion.original}
              </div>
              <div className="rounded-xl border border-[#E5C158]/30 bg-[#141417] p-3 text-xs text-[#FAFAFA]">
                <span className="mb-1 block font-semibold text-[#E5C158]">
                  Suggested:
                </span>
                {pendingRewrite.isEditing ? (
                  <textarea
                    rows={3}
                    value={pendingRewrite.draftEdit}
                    onChange={(e) =>
                      setPendingRewrite((p) =>
                        p ? { ...p, draftEdit: e.target.value } : p
                      )
                    }
                    className="w-full rounded-lg border border-[#2A2A30] bg-[#0E0E10] p-2 text-xs text-[#FAFAFA]"
                  />
                ) : (
                  pendingRewrite.draftEdit
                )}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleAcceptRewrite(pendingRewrite.draftEdit)}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <Check className="h-3.5 w-3.5" />
                Accept
              </button>
              <button
                type="button"
                onClick={() =>
                  setPendingRewrite((p) =>
                    p ? { ...p, isEditing: !p.isEditing } : p
                  )
                }
                className="rounded-lg border border-[#26262B] bg-[#16161A] px-3 py-1.5 text-xs font-medium text-[#FAFAFA]"
              >
                {pendingRewrite.isEditing ? "Done Editing" : "Edit"}
              </button>
              <button
                type="button"
                onClick={() => setPendingRewrite(null)}
                className="rounded-lg border border-rose-500/35 bg-rose-950/30 px-3 py-1.5 text-xs font-medium text-rose-300"
              >
                Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile / Tablet View Switcher */}
      <div className="mx-auto mt-4 flex max-w-[1600px] gap-2 px-4 print:hidden lg:hidden">
        {(
          [
            { id: "editor", label: "1. Builder" },
            { id: "preview", label: "2. Preview" },
            { id: "ats", label: `3. ATS (${atsReport.jobMatchScore}%)` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setMobilePane(tab.id);
              if (tab.id === "ats") setRightTab("checker");
              if (tab.id === "preview") setRightTab("visual");
            }}
            className={`flex-1 rounded-xl border py-2 text-xs font-semibold ${
              mobilePane === tab.id
                ? "border-[#E5C158]/50 bg-[#18181B] text-[#FAFAFA]"
                : "border-[#26262B] bg-[#0E0E10] text-[#A1A1AA]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main 2-Pane Studio Workspace */}
      <main className="mx-auto grid max-w-[1600px] grid-cols-1 gap-6 p-4 print:block print:p-0 sm:p-6 lg:grid-cols-12">
        {/* LEFT: Career Vault Versions + Modular Editor */}
        <div
          className={`space-y-5 print:hidden lg:col-span-5 ${
            mobilePane === "editor" ? "block" : "hidden lg:block"
          }`}
        >
          {/* Multi-Version Switcher */}
          <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#E5C158]">
                Resume Versions ({versions.length})
              </span>
              <button
                type="button"
                onClick={handleCreateVersion}
                className="inline-flex items-center gap-1 rounded-lg border border-[#26262B] bg-[#141417] px-2.5 py-1 text-xs font-medium text-[#FAFAFA] hover:border-[#E5C158]/40"
              >
                <Plus className="h-3.5 w-3.5 text-[#E5C158]" />
                New Version
              </button>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {versions.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setActiveVersionId(v.id)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    v.id === data.id
                      ? "border-[#E5C158]/50 bg-[#18181B] text-[#FAFAFA]"
                      : "border-[#26262B] bg-[#141417] text-[#A1A1AA]"
                  }`}
                >
                  {v.versionName}
                </button>
              ))}
            </div>
          </section>

          {/* Design, Smart Template Classification & Language */}
          <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#FAFAFA]">
                <Palette className="h-4 w-4 text-[#E5C158]" />
                Template, Palette &amp; Language
              </div>
              <span className="rounded-full border border-[#E5C158]/40 bg-[#141417] px-2.5 py-0.5 text-[11px] font-semibold text-[#E5C158]">
                {activeTemplateMeta.atsClass}
              </span>
            </div>

            <p className="mb-3 text-xs text-[#A1A1AA]">
              {activeTemplateMeta.tradeoff}
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-[#A1A1AA]">
                  Layout Template
                </label>
                <select
                  value={data.template}
                  onChange={(e) =>
                    updateData((p) => ({
                      ...p,
                      template: e.target.value as StudioTemplateId,
                    }))
                  }
                  className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3 py-2 text-xs text-[#FAFAFA]"
                >
                  {Object.entries(TEMPLATE_META).map(([id, meta]) => (
                    <option key={id} value={id}>
                      {meta.name} ({meta.atsClass})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs text-[#A1A1AA]">
                  Color Theme
                </label>
                <select
                  value={data.color}
                  onChange={(e) =>
                    updateData((p) => ({
                      ...p,
                      color: e.target.value as StudioColorId,
                    }))
                  }
                  className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3 py-2 text-xs text-[#FAFAFA]"
                >
                  {Object.entries(COLOR_THEMES).map(([id, t]) => (
                    <option key={id} value={id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1 text-xs text-[#A1A1AA]">
                  <Globe className="h-3 w-3 text-[#E5C158]" />
                  Language (English Default / Hindi / Urdu)
                </label>
                <select
                  value={data.language}
                  onChange={(e) =>
                    updateData((p) => ({
                      ...p,
                      language: e.target.value as StudioLanguage,
                    }))
                  }
                  className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3 py-2 text-xs text-[#FAFAFA]"
                >
                  {Object.entries(LANGUAGE_LABELS).map(([id, lang]) => (
                    <option key={id} value={id}>
                      {lang.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  disabled={translating}
                  onClick={() => void handleTranslateResume()}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E5C158]/40 bg-[#141417] px-3 py-2 text-xs font-semibold text-[#E5C158] hover:border-[#E5C158] disabled:opacity-50"
                >
                  {translating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  AI Translate to {LANGUAGE_LABELS[data.language].name}
                </button>
              </div>
            </div>
          </section>

          {/* Flexible Section Arrangement */}
          <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
            <p className="mb-3 text-sm font-semibold text-[#FAFAFA]">
              Modular Section Order &amp; Visibility
            </p>
            <div className="space-y-2">
              {data.sectionOrder.map((key, idx) => {
                const isHidden = data.hiddenSections.includes(key);
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between rounded-xl border border-[#26262B] bg-[#141417] px-3 py-2 text-xs"
                  >
                    <span
                      className={
                        isHidden
                          ? "text-[#71717A] line-through"
                          : "font-medium text-[#FAFAFA]"
                      }
                    >
                      {LANGUAGE_LABELS[data.language].sections[key]}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveSection(key, -1)}
                        className="rounded p-1 text-[#A1A1AA] hover:text-[#FAFAFA] disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === data.sectionOrder.length - 1}
                        onClick={() => handleMoveSection(key, 1)}
                        className="rounded p-1 text-[#A1A1AA] hover:text-[#FAFAFA] disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleSection(key)}
                        className="rounded p-1 text-[#A1A1AA] hover:text-[#E5C158]"
                      >
                        {isHidden ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Personal Info */}
          <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
            <p className="mb-3 text-sm font-semibold text-[#FAFAFA]">
              Personal Details
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {(
                [
                  ["fullName", "Full Name"],
                  ["title", "Target Role Title"],
                  ["email", "Email Address"],
                  ["phone", "Phone Number"],
                  ["location", "City, Country"],
                  ["linkedin", "LinkedIn URL"],
                  ["website", "GitHub / Portfolio"],
                ] as const
              ).map(([field, placeholder]) => (
                <input
                  key={field}
                  type="text"
                  value={data.personal[field]}
                  onChange={(e) =>
                    updateData((p) => ({
                      ...p,
                      personal: { ...p.personal, [field]: e.target.value },
                    }))
                  }
                  placeholder={placeholder}
                  className="rounded-xl border border-[#2A2A30] bg-[#141417] px-3 py-2 text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
                />
              ))}
            </div>
          </section>

          {/* Summary + Grounded AI Polish */}
          <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold text-[#FAFAFA]">
                Professional Summary
              </p>
              <button
                type="button"
                disabled={polishingKey === "summary"}
                onClick={() =>
                  void handleRequestRewrite(
                    "summary",
                    data.summary,
                    data.personal.title
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5C158]/40 bg-[#141417] px-2.5 py-1 text-xs font-medium text-[#E5C158] hover:border-[#E5C158]"
              >
                {polishingKey === "summary" ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Sparkles className="h-3 w-3" />
                )}
                AI Suggest
              </button>
            </div>
            <textarea
              rows={3}
              value={data.summary}
              placeholder="Write your 2–3 sentence summary based on your real background..."
              onChange={(e) =>
                updateData((p) => ({ ...p, summary: e.target.value }))
              }
              className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] p-3 text-xs leading-relaxed text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
            />
          </section>

          {/* Work Experience */}
          <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-[#FAFAFA]">
                Work Experience
              </p>
              <button
                type="button"
                onClick={() =>
                  updateData((p) => ({
                    ...p,
                    experience: [
                      ...p.experience,
                      {
                        id: `exp-${Date.now()}`,
                        role: "",
                        company: "",
                        location: "",
                        startDate: "",
                        endDate: "",
                        bullets: [""],
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#26262B] bg-[#141417] px-2.5 py-1 text-xs font-medium text-[#E5C158] hover:border-[#E5C158]/40"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Role
              </button>
            </div>

            {data.experience.length === 0 ? (
              <p className="text-xs text-[#71717A]">
                No experience added yet. Click &ldquo;+ Add Role&rdquo; to enter
                your real work or internship history.
              </p>
            ) : (
              <div className="space-y-4">
                {data.experience.map((exp) => (
                  <div
                    key={exp.id}
                    className="space-y-2.5 rounded-xl border border-[#26262B] bg-[#141417] p-3.5"
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={exp.role}
                        placeholder="Role Title"
                        onChange={(e) =>
                          updateData((p) => ({
                            ...p,
                            experience: p.experience.map((x) =>
                              x.id === exp.id
                                ? { ...x, role: e.target.value }
                                : x
                            ),
                          }))
                        }
                        className="rounded-lg border border-[#2A2A30] bg-[#0E0E10] px-2.5 py-1.5 text-xs text-[#FAFAFA]"
                      />
                      <input
                        type="text"
                        value={exp.company}
                        placeholder="Company"
                        onChange={(e) =>
                          updateData((p) => ({
                            ...p,
                            experience: p.experience.map((x) =>
                              x.id === exp.id
                                ? { ...x, company: e.target.value }
                                : x
                            ),
                          }))
                        }
                        className="rounded-lg border border-[#2A2A30] bg-[#0E0E10] px-2.5 py-1.5 text-xs text-[#FAFAFA]"
                      />
                      <input
                        type="text"
                        value={exp.startDate}
                        placeholder="Start (MM/YYYY)"
                        onChange={(e) =>
                          updateData((p) => ({
                            ...p,
                            experience: p.experience.map((x) =>
                              x.id === exp.id
                                ? { ...x, startDate: e.target.value }
                                : x
                            ),
                          }))
                        }
                        className="rounded-lg border border-[#2A2A30] bg-[#0E0E10] px-2.5 py-1.5 text-xs text-[#FAFAFA]"
                      />
                      <input
                        type="text"
                        value={exp.endDate}
                        placeholder="End (MM/YYYY or Present)"
                        onChange={(e) =>
                          updateData((p) => ({
                            ...p,
                            experience: p.experience.map((x) =>
                              x.id === exp.id
                                ? { ...x, endDate: e.target.value }
                                : x
                            ),
                          }))
                        }
                        className="rounded-lg border border-[#2A2A30] bg-[#0E0E10] px-2.5 py-1.5 text-xs text-[#FAFAFA]"
                      />
                    </div>

                    <div className="space-y-2">
                      {exp.bullets.map((bullet, bIdx) => (
                        <div key={bIdx} className="flex items-start gap-1.5">
                          <textarea
                            rows={2}
                            value={bullet}
                            placeholder="Describe what you built and its measurable result..."
                            onChange={(e) =>
                              updateData((p) => ({
                                ...p,
                                experience: p.experience.map((x) =>
                                  x.id !== exp.id
                                    ? x
                                    : {
                                        ...x,
                                        bullets: x.bullets.map((b, i) =>
                                          i === bIdx ? e.target.value : b
                                        ),
                                      }
                                ),
                              }))
                            }
                            className="flex-1 rounded-lg border border-[#2A2A30] bg-[#0E0E10] p-2 text-xs text-[#FAFAFA]"
                          />
                          <button
                            type="button"
                            title="AI Grounded Rewrite"
                            onClick={() =>
                              void handleRequestRewrite(
                                "bullet",
                                bullet,
                                exp.role || data.personal.title,
                                exp.id,
                                bIdx
                              )
                            }
                            className="rounded-lg border border-[#E5C158]/35 bg-[#0E0E10] p-2 text-[#E5C158] hover:border-[#E5C158]"
                          >
                            {polishingKey === `${exp.id}-${bIdx}` ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateData((p) => ({
                            ...p,
                            experience: p.experience.map((x) =>
                              x.id === exp.id
                                ? { ...x, bullets: [...x.bullets, ""] }
                                : x
                            ),
                          }))
                        }
                        className="text-xs text-[#E5C158] hover:underline"
                      >
                        + Add Bullet
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateData((p) => ({
                            ...p,
                            experience: p.experience.filter(
                              (x) => x.id !== exp.id
                            ),
                          }))
                        }
                        className="inline-flex items-center gap-1 text-xs text-rose-300 hover:underline"
                      >
                        <Trash2 className="h-3 w-3" />
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Skills, Education, Certifications, Languages */}
          <section className="space-y-4 rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-[#FAFAFA]">
                Skills (comma-separated)
              </label>
              <input
                type="text"
                value={data.skills.join(", ")}
                placeholder="e.g. TypeScript, React, Python, SQL"
                onChange={(e) =>
                  updateData((p) => ({
                    ...p,
                    skills: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  }))
                }
                className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3 py-2 text-xs text-[#FAFAFA]"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-sm font-semibold text-[#FAFAFA]">
                  Education
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateData((p) => ({
                      ...p,
                      education: [
                        ...p.education,
                        {
                          id: `edu-${Date.now()}`,
                          degree: "",
                          institution: "",
                          year: "",
                          details: "",
                        },
                      ],
                    }))
                  }
                  className="text-xs text-[#E5C158] hover:underline"
                >
                  + Add Education
                </button>
              </div>
              <div className="space-y-2">
                {data.education.map((edu) => (
                  <div
                    key={edu.id}
                    className="grid grid-cols-1 gap-2 rounded-xl border border-[#26262B] bg-[#141417] p-3 sm:grid-cols-2"
                  >
                    <input
                      type="text"
                      value={edu.degree}
                      placeholder="Degree (e.g. B.Tech CSE)"
                      onChange={(e) =>
                        updateData((p) => ({
                          ...p,
                          education: p.education.map((x) =>
                            x.id === edu.id
                              ? { ...x, degree: e.target.value }
                              : x
                          ),
                        }))
                      }
                      className="rounded-lg border border-[#2A2A30] bg-[#0E0E10] px-2.5 py-1.5 text-xs text-[#FAFAFA]"
                    />
                    <input
                      type="text"
                      value={edu.institution}
                      placeholder="University / College"
                      onChange={(e) =>
                        updateData((p) => ({
                          ...p,
                          education: p.education.map((x) =>
                            x.id === edu.id
                              ? { ...x, institution: e.target.value }
                              : x
                          ),
                        }))
                      }
                      className="rounded-lg border border-[#2A2A30] bg-[#0E0E10] px-2.5 py-1.5 text-xs text-[#FAFAFA]"
                    />
                    <input
                      type="text"
                      value={edu.year}
                      placeholder="Graduation Year (e.g. 2026)"
                      onChange={(e) =>
                        updateData((p) => ({
                          ...p,
                          education: p.education.map((x) =>
                            x.id === edu.id ? { ...x, year: e.target.value } : x
                          ),
                        }))
                      }
                      className="rounded-lg border border-[#2A2A30] bg-[#0E0E10] px-2.5 py-1.5 text-xs text-[#FAFAFA]"
                    />
                    <input
                      type="text"
                      value={edu.details}
                      placeholder="CGPA / Honors (optional)"
                      onChange={(e) =>
                        updateData((p) => ({
                          ...p,
                          education: p.education.map((x) =>
                            x.id === edu.id
                              ? { ...x, details: e.target.value }
                              : x
                          ),
                        }))
                      }
                      className="rounded-lg border border-[#2A2A30] bg-[#0E0E10] px-2.5 py-1.5 text-xs text-[#FAFAFA]"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-[#FAFAFA]">
                Certifications (one per line)
              </label>
              <textarea
                rows={2}
                value={data.certifications.join("\n")}
                placeholder="e.g. AWS Certified Cloud Practitioner"
                onChange={(e) =>
                  updateData((p) => ({
                    ...p,
                    certifications: e.target.value.split("\n"),
                  }))
                }
                className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] p-2.5 text-xs text-[#FAFAFA]"
              />
            </div>
          </section>
        </div>

        {/* RIGHT: Visual Preview, Raw ATS Stream & Multi-Dimensional ATS Simulator */}
        <div
          className={`space-y-5 lg:col-span-7 print:col-span-12 print:block ${
            mobilePane !== "editor" ? "block" : "hidden lg:block"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#26262B] bg-[#0E0E10] p-3 print:hidden">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setRightTab("visual")}
                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  rightTab === "visual"
                    ? "border-[#E5C158]/50 bg-[#18181B] text-[#FAFAFA]"
                    : "border-[#26262B] bg-[#141417] text-[#A1A1AA]"
                }`}
              >
                Visual Preview
              </button>
              <button
                type="button"
                onClick={() => setRightTab("raw-ats")}
                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  rightTab === "raw-ats"
                    ? "border-[#E5C158]/50 bg-[#18181B] text-[#FAFAFA]"
                    : "border-[#26262B] bg-[#141417] text-[#A1A1AA]"
                }`}
              >
                Raw ATS Parser View
              </button>
              <button
                type="button"
                onClick={() => setRightTab("checker")}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  rightTab === "checker"
                    ? "border-[#E5C158]/50 bg-[#18181B] text-[#E5C158]"
                    : "border-[#26262B] bg-[#141417] text-[#A1A1AA]"
                }`}
              >
                <Target className="h-3.5 w-3.5" />
                ATS Simulator &amp; Evidence ({atsReport.jobMatchScore}%)
              </button>
            </div>

            <span className="inline-flex items-center gap-1.5 text-xs text-[#A1A1AA]">
              <ShieldCheck className="h-4 w-4 text-[#E5C158]" />
              Actual Data Only
            </span>
          </div>

          {rightTab === "checker" ? (
            <div className="space-y-5 print:hidden">
              {/* Target JD Input */}
              <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
                <label className="mb-2 block text-sm font-semibold text-[#FAFAFA]">
                  Paste Target Job Description (Weighted Keyword &amp; Context
                  Verification)
                </label>
                <textarea
                  rows={4}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste any real Job Description here to compute weighted match (Required=5, Preferred=3, Soft=1), synonym mapping (AWS ↔ Amazon Web Services), and context evidence..."
                  className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] p-3 text-xs leading-relaxed text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
                />
                {translatedAtsNote && (
                  <p className="mt-2 rounded-lg border border-[#E5C158]/30 bg-[#141417] p-2.5 text-xs text-[#F3D77A]">
                    {translatedAtsNote}
                  </p>
                )}
              </section>

              {/* Multi-Dimensional Score Cards */}
              <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {[
                  {
                    label: "Parseability",
                    val: `${atsReport.parseabilityScore}/100`,
                  },
                  { label: "Job Match", val: `${atsReport.jobMatchScore}/100` },
                  {
                    label: "Keywords",
                    val: `${atsReport.keywordCoverageScore}/100`,
                  },
                  {
                    label: "Content Impact",
                    val: `${atsReport.contentImpactScore}/100`,
                  },
                  { label: "ATS Risk", val: atsReport.atsRisk },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-3.5 text-center"
                  >
                    <p className="text-xl font-bold text-[#E5C158]">
                      {metric.val}
                    </p>
                    <p className="mt-1 text-[11px] text-[#A1A1AA]">
                      {metric.label}
                    </p>
                  </div>
                ))}
              </section>

              {/* Transparent Parser Simulation (Detected Entities) */}
              <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
                <p className="mb-3 text-sm font-semibold text-[#FAFAFA]">
                  ATS Parser Simulation — What Automated Systems Detect
                </p>
                <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-3">
                  <div className="rounded-xl border border-[#26262B] bg-[#141417] p-3">
                    <span className="text-[#A1A1AA]">Detected Name:</span>{" "}
                    <strong className="text-[#FAFAFA]">
                      {atsReport.detectedEntities.name || "Missing"}
                    </strong>
                  </div>
                  <div className="rounded-xl border border-[#26262B] bg-[#141417] p-3">
                    <span className="text-[#A1A1AA]">Detected Email:</span>{" "}
                    <strong className="text-[#FAFAFA]">
                      {atsReport.detectedEntities.email || "Missing"}
                    </strong>
                  </div>
                  <div className="rounded-xl border border-[#26262B] bg-[#141417] p-3">
                    <span className="text-[#A1A1AA]">Detected Phone:</span>{" "}
                    <strong className="text-[#FAFAFA]">
                      {atsReport.detectedEntities.phone || "Missing"}
                    </strong>
                  </div>
                </div>
                <p className="mt-2.5 text-xs text-[#A1A1AA]">
                  <strong>Detected Sections:</strong>{" "}
                  {atsReport.detectedEntities.sections.length > 0
                    ? atsReport.detectedEntities.sections.join(", ")
                    : "None yet"}
                </p>
              </section>

              {/* Context-Verified Keyword Evidence */}
              <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
                <p className="mb-3 text-sm font-semibold text-[#FAFAFA]">
                  Keyword Evidence &amp; Context Verification
                </p>
                {atsReport.keywordEvidence.length === 0 ? (
                  <p className="text-xs text-[#A1A1AA]">
                    Add skills or paste a Job Description above to inspect
                    weighted keyword evidence.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {atsReport.keywordEvidence.map((item) => (
                      <div
                        key={item.keyword}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#26262B] bg-[#141417] px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#FAFAFA]">
                            {item.keyword}
                          </span>
                          <span className="rounded bg-[#0E0E10] px-1.5 py-0.5 text-[10px] text-[#A1A1AA]">
                            {item.tier} ({item.weight} pts)
                          </span>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            item.status === "Strong Evidence"
                              ? "bg-emerald-950/50 text-emerald-300"
                              : item.status === "Present but Weak"
                                ? "bg-amber-950/50 text-[#E5C158]"
                                : item.status === "Potential Stuffing"
                                  ? "bg-rose-950/50 text-rose-300"
                                  : "bg-zinc-800 text-zinc-400"
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Export Validation Checklist */}
              <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
                <p className="mb-3 text-sm font-semibold text-[#FAFAFA]">
                  Pre-Export Validation Checks
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {[
                    ["PDF Text Extraction", atsReport.exportValidation.pdfTextExtraction],
                    ["DOCX / Word Structure", atsReport.exportValidation.docxStructure],
                    ["Contact Detection", atsReport.exportValidation.contactDetection],
                    ["Section Detection", atsReport.exportValidation.sectionDetection],
                    ["Linear Reading Order", atsReport.exportValidation.readingOrder],
                  ].map(([label, pass]) => (
                    <div
                      key={String(label)}
                      className="flex items-center justify-between rounded-xl border border-[#26262B] bg-[#141417] px-3 py-2 text-xs"
                    >
                      <span className="text-[#D4D4D8]">{label}</span>
                      <span
                        className={
                          pass
                            ? "font-semibold text-emerald-300"
                            : "font-semibold text-rose-300"
                        }
                      >
                        {pass ? "PASS" : "NEEDS DATA"}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Diagnostics List */}
              {atsReport.checks.length > 0 && (
                <section className="space-y-2 rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
                  <p className="mb-2 text-sm font-semibold text-[#FAFAFA]">
                    Detailed Diagnostics
                  </p>
                  {atsReport.checks.map((chk) => (
                    <div
                      key={chk.id}
                      className="flex items-start gap-2.5 rounded-xl border border-[#26262B] bg-[#141417] p-3 text-xs"
                    >
                      {chk.status === "pass" ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      ) : chk.status === "warn" ? (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E5C158]" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                      )}
                      <div>
                        <p className="font-semibold text-[#FAFAFA]">
                          {chk.title}
                        </p>
                        <p className="mt-0.5 text-[#A1A1AA]">{chk.detail}</p>
                      </div>
                    </div>
                  ))}
                </section>
              )}
            </div>
          ) : (
            <ResumePreview data={data} viewMode={rightTab} />
          )}
        </div>
      </main>

      {/* LinkedIn Profile Import Modal */}
      {linkedinOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl rounded-2xl border border-[#26262B] bg-[#0E0E10] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#26262B] pb-3">
              <div className="flex items-center gap-2 text-base font-semibold text-[#FAFAFA]">
                <Briefcase className="h-5 w-5 text-[#E5C158]" />
                Import LinkedIn Profile Text
              </div>
              <button
                type="button"
                onClick={() => setLinkedinOpen(false)}
                className="rounded p-1 text-[#A1A1AA] hover:text-[#FAFAFA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-xs text-[#A1A1AA]">
              Paste your LinkedIn profile text (or Save-to-PDF text). MailVet
              extracts your Name, Headline, Contact Info, Summary, and Skills so
              you can verify them before exporting.
            </p>
            <textarea
              rows={8}
              value={linkedinDraft}
              onChange={(e) => setLinkedinDraft(e.target.value)}
              placeholder="Paste your LinkedIn profile content here..."
              className="mt-3 w-full rounded-xl border border-[#2A2A30] bg-[#141417] p-3 text-xs text-[#FAFAFA]"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLinkedinOpen(false)}
                className="rounded-xl border border-[#26262B] bg-[#16161A] px-4 py-2 text-xs font-medium text-[#FAFAFA]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyLinkedinImport}
                className="btn-gold-shimmer rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-4 py-2 text-xs font-semibold text-[#09090B]"
              >
                Normalize &amp; Import
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI Activity Analyzer & Full Website Guide Modal */}
      {helpOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#26262B] bg-[#0E0E10] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#26262B] px-6 py-4">
              <div className="flex items-center gap-2.5 text-base font-semibold text-[#FAFAFA]">
                <Bot className="h-5 w-5 text-[#E5C158]" />
                AI Activity Analyzer &amp; Full MailVet Website Guide
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="rounded p-1 text-[#A1A1AA] hover:text-[#FAFAFA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              {/* Part 1: AI Activity Analyzer */}
              <section className="rounded-xl border border-[#E5C158]/35 bg-[#141417] p-4">
                <p className="text-sm font-semibold text-[#FAFAFA]">
                  1. Stuck Somewhere? AI Activity Analyzer &amp; Troubleshooter
                </p>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  Describe what feels stuck (e.g., &ldquo;My ATS score is low&rdquo;,
                  &ldquo;AI polish needs a key&rdquo;, &ldquo;PDF export check failed&rdquo;)
                  and MailVet will inspect your current state and give exact steps.
                </p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={stuckIssue}
                    onChange={(e) => setStuckIssue(e.target.value)}
                    placeholder="Optional: describe where you're stuck..."
                    className="flex-1 rounded-xl border border-[#2A2A30] bg-[#0E0E10] px-3 py-2 text-xs text-[#FAFAFA]"
                  />
                  <button
                    type="button"
                    disabled={diagnosing}
                    onClick={() => void handleDiagnoseActivity()}
                    className="btn-gold-shimmer inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-4 py-2 text-xs font-semibold text-[#09090B]"
                  >
                    {diagnosing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    Analyze My Activity
                  </button>
                </div>

                {diagnosisResult && (
                  <div className="mt-3 space-y-2 rounded-xl border border-[#26262B] bg-[#0E0E10] p-3.5 text-xs">
                    <p className="font-medium text-[#F3D77A]">
                      {diagnosisResult.diagnosis}
                    </p>
                    <ul className="list-disc space-y-1 pl-4 text-[#D4D4D8]">
                      {diagnosisResult.stepsToFix.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>

              {/* Part 2: Complete Website Overview */}
              <section className="space-y-3 text-xs leading-relaxed text-[#D4D4D8]">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#FAFAFA]">
                  <Compass className="h-4 w-4 text-[#E5C158]" />
                  2. Overview of the Entire MailVet Website &amp; How to Use It
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#26262B] bg-[#141417] p-3.5">
                    <p className="font-semibold text-[#E5C158]">
                      Tab 1 — Executive Email Analyst
                    </p>
                    <p className="mt-1 text-[#A1A1AA]">
                      Upload your resume (Panel 1), paste or auto-scan Gmail
                      emails/WhatsApp forwards (Panel 2), verify photo &amp;
                      signature locally (Panels 3–4), and get strict eligibility
                      verdicts, scam detection, and `.ics` calendar deadlines.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#26262B] bg-[#141417] p-3.5">
                    <p className="font-semibold text-[#E5C158]">
                      Tab 2 — Jobs, Tailoring &amp; Gap Copilot
                    </p>
                    <p className="mt-1 text-[#A1A1AA]">
                      Matches live jobs/internships to your resume, flags
                      gap-year batch cutoffs, generates truthful ATS-tailored
                      resumes, and lets you download the free Chrome Auto-Fill
                      Extension.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#26262B] bg-[#141417] p-3.5">
                    <p className="font-semibold text-[#E5C158]">
                      Tab 3 — Upskilling Roadmap
                    </p>
                    <p className="mt-1 text-[#A1A1AA]">
                      Sign in (18+ / parental consent DPDP compliant), generate
                      topic roadmaps from missing JD skills, study explanations
                      &amp; real-life examples, and unlock completion after 2+
                      minutes of active study.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#26262B] bg-[#141417] p-3.5">
                    <p className="font-semibold text-[#E5C158]">
                      Resume Studio (/resume-studio)
                    </p>
                    <p className="mt-1 text-[#A1A1AA]">
                      Build multiple resume versions from zero fake defaults,
                      switch templates (`ATS Safe` to `Creative`), translate to
                      Hindi/Urdu, run weighted JD ATS simulation, and export
                      validated PDF, `.doc`, `.txt`, or JSON.
                    </p>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
