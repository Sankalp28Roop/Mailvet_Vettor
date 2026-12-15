"use client";

import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bot,
  Briefcase,
  Check,
  CheckCircle2,
  Compass,
  Database,
  Download,
  Eye,
  EyeOff,
  FileCode,
  FileText,
  Globe,
  HelpCircle,
  LayoutGrid,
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
import { useAppLanguage } from "@/components/LanguageProvider";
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
  type LocalAiConfig,
} from "@/lib/local-vault";
import {
  parseRawTextToStudioResume,
  resumeDataToRawAtsText,
  runClientAtsScan,
} from "@/lib/studio-ats";
import {
  loadCareerVaultIdb,
  loadStudioActivityIdb,
  loadStudioVersionsIdb,
  saveCareerVaultIdb,
  saveStudioActivityIdb,
  saveStudioVersionsIdb,
  wipeStudioDb,
} from "@/lib/studio-vault";
import {
  COLOR_THEMES,
  EMPTY_CAREER_VAULT,
  EMPTY_STUDIO_RESUME,
  LANGUAGE_LABELS,
  TEMPLATE_META,
  TEMPLATE_REGISTRY,
  type ActivityEventType,
  type ActivityState,
  type CareerVaultData,
  type ErrorCategory,
  type StudioActivityEvent,
  type StudioColorId,
  type StudioLanguage,
  type StudioResumeData,
  type StudioSectionKey,
  type StudioTemplateId,
} from "@/types/resume-studio";

interface PendingRewrite {
  targetType: "summary" | "bullet";
  expId?: string;
  bulletIdx?: number;
  suggestion: GroundedRewriteSuggestion;
  draftEdit: string;
  isEditing: boolean;
}

interface PendingImportReview {
  sourceLabel: string;
  draft: StudioResumeData;
  saveToVault: boolean;
}

export function ResumeStudioApp() {
  const [vault, setVault] = useState<CareerVaultData>(EMPTY_CAREER_VAULT);
  const [versions, setVersions] = useState<StudioResumeData[]>([
    EMPTY_STUDIO_RESUME,
  ]);
  const [activeVersionId, setActiveVersionId] = useState<string>(
    EMPTY_STUDIO_RESUME.id
  );
  const [activityLog, setActivityLog] = useState<StudioActivityEvent[]>([]);
  const [aiConfig, setAiConfig] = useState<LocalAiConfig>(DEFAULT_AI_CONFIG);
  const [rightTab, setRightTab] = useState<
    "visual" | "raw-ats" | "checker" | "activity"
  >("visual");
  const [mobilePane, setMobilePane] = useState<"editor" | "preview" | "ats">(
    "editor"
  );
  const [jobDescription, setJobDescription] = useState("");
  const [polishingKey, setPolishingKey] = useState<string | null>(null);
  const [pendingRewrite, setPendingRewrite] = useState<PendingRewrite | null>(
    null
  );
  const [pendingImport, setPendingImport] =
    useState<PendingImportReview | null>(null);
  const [translating, setTranslating] = useState(false);
  const [translatedAtsNote, setTranslatedAtsNote] = useState<string | null>(
    null
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Template Gallery Modal
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [gallerySearch, setGallerySearch] = useState("");
  const [galleryCategory, setGalleryCategory] = useState<string>("All");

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

  const recordActivity = (
    type: ActivityEventType,
    state: ActivityState,
    detail: string,
    errorCategory?: ErrorCategory
  ) => {
    const evt: StudioActivityEvent = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      state,
      detail,
      errorCategory,
      timestamp: new Date().toISOString(),
    };
    setActivityLog((prev) => {
      const next = [evt, ...prev].slice(0, 50);
      void saveStudioActivityIdb(next);
      return next;
    });
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const [cfg, savedVault, savedVersions, savedActivity] = await Promise.all(
        [
          Promise.resolve(loadAiConfig()),
          loadCareerVaultIdb(),
          loadStudioVersionsIdb(),
          loadStudioActivityIdb(),
        ]
      );
      if (!active) return;
      setAiConfig(cfg);
      if (savedVault) setVault(savedVault);
      if (Array.isArray(savedVersions) && savedVersions.length > 0) {
        setVersions(savedVersions);
        setActiveVersionId(savedVersions[0].id);
      }
      if (savedActivity.length > 0) setActivityLog(savedActivity);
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
    void saveStudioVersionsIdb(nextList);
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

  const handleSaveToCareerVault = async () => {
    const nextVault: CareerVaultData = {
      basics: { ...data.personal },
      summary: data.summary,
      experience: data.experience,
      projects: data.projects,
      skills: data.skills,
      education: data.education,
      certifications: data.certifications,
      languages: data.languages,
      achievements: vault.achievements,
      publications: vault.publications,
      awards: vault.awards,
      updatedAt: new Date().toISOString(),
    };
    setVault(nextVault);
    await saveCareerVaultIdb(nextVault);
    recordActivity(
      "SECTION_EDITED",
      "Completed",
      `Saved "${data.versionName}" entries to central Career Vault.`
    );
    flash("Saved current entries into your central Career Vault (IndexedDB).");
  };

  const handleLoadFromCareerVault = () => {
    if (!vault.updatedAt) {
      flash(
        "Your Career Vault is empty. Add your details first and click Save to Vault."
      );
      return;
    }
    updateData((prev) => ({
      ...prev,
      personal: { ...vault.basics },
      summary: vault.summary,
      experience: vault.experience,
      projects: vault.projects,
      skills: vault.skills,
      education: vault.education,
      certifications: vault.certifications,
      languages: vault.languages,
    }));
    flash("Loaded verified entries from your Career Vault.");
  };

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
    recordActivity(
      "RESUME_CREATED",
      "Completed",
      `Created resume version "${cloned.versionName}".`
    );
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
    recordActivity(
      "IMPORT_STARTED",
      "Processing",
      `Started local parsing of "${file.name}".`
    );
    try {
      const text = await parseResumeFileClient(file);
      const parsedDraft = parseRawTextToStudioResume(text, data);
      setPendingImport({
        sourceLabel: file.name,
        draft: parsedDraft,
        saveToVault: true,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to parse resume file.";
      recordActivity("IMPORT_FAILED", "Failed", msg, "Parsing Error");
      flash(msg);
    }
  };

  const handleStartLinkedinReview = () => {
    if (!linkedinDraft.trim()) return;
    const parsedDraft = parseRawTextToStudioResume(linkedinDraft, data);
    setLinkedinOpen(false);
    setLinkedinDraft("");
    setPendingImport({
      sourceLabel: "LinkedIn Profile Paste",
      draft: parsedDraft,
      saveToVault: true,
    });
  };

  const handleApproveImport = async () => {
    if (!pendingImport) return;
    const approved = pendingImport.draft;
    updateData(approved);
    if (pendingImport.saveToVault) {
      const nextVault: CareerVaultData = {
        ...vault,
        basics: { ...approved.personal },
        summary: approved.summary,
        experience: approved.experience,
        projects: approved.projects,
        skills: approved.skills,
        education: approved.education,
        certifications: approved.certifications,
        languages: approved.languages,
        updatedAt: new Date().toISOString(),
      };
      setVault(nextVault);
      await saveCareerVaultIdb(nextVault);
    }
    recordActivity(
      "IMPORT_COMPLETED",
      "Completed",
      `Verified and imported "${pendingImport.sourceLabel}".`
    );
    setPendingImport(null);
    flash("Verified & imported into your resume and Career Vault.");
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
    recordActivity(
      "AI_ANALYSIS_STARTED",
      "Processing",
      `Requesting grounded AI rewrite for ${targetType}.`
    );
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
      recordActivity(
        "AI_ANALYSIS_COMPLETED",
        "Completed",
        `Generated grounded rewrite suggestion for ${targetType}.`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "AI suggestion failed.";
      recordActivity("AI_ANALYSIS_FAILED", "Failed", msg, "AI Error");
      flash(
        msg === "GEMINI_KEY_MISSING"
          ? "Add your Gemini API key (or Ollama) in MailVet's Keys Guide to use AI rewrites."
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

  const handleCreateTranslatedCopy = async () => {
    const targetLang = data.language;
    if (targetLang !== "hi" && targetLang !== "ur" && targetLang !== "en") {
      flash("AI copy translation supports English, Hindi, and Urdu.");
      return;
    }
    if (!atsReport.hasResumeData) {
      flash("Add your resume content first before translating.");
      return;
    }
    setTranslating(true);
    try {
      const bullets = data.experience.flatMap((e) => e.bullets);
      const atsSummary = `Parseability ${atsReport.parseabilityScore ?? "N/A"}/100, Job Match ${atsReport.jobMatchScore ?? "Unavailable"}, Content Impact ${atsReport.contentImpactScore ?? "N/A"}/100, ATS Risk: ${atsReport.atsRisk}.`;
      const translated = await translateStudioContentClient(
        targetLang,
        data.summary,
        bullets,
        atsSummary,
        aiConfig
      );

      let cursor = 0;
      const copy: StudioResumeData = {
        ...data,
        id: `ver-${Date.now()}`,
        versionName: `${data.versionName} (${LANGUAGE_LABELS[targetLang].name})`,
        language: targetLang,
        summary: translated.summary || data.summary,
        experience: data.experience.map((exp) => {
          const nextBullets = exp.bullets.map((_, idx) => {
            const val = translated.bullets[cursor + idx];
            return val || exp.bullets[idx];
          });
          cursor += exp.bullets.length;
          return { ...exp, bullets: nextBullets };
        }),
      };

      const nextList = [copy, ...versions];
      persistVersions(nextList);
      setActiveVersionId(copy.id);
      setTranslatedAtsNote(translated.atsFeedbackTranslated);
      recordActivity(
        "TRANSLATION_CREATED",
        "Completed",
        `Created translated copy "${copy.versionName}".`
      );
      flash(`Created separate translated copy "${copy.versionName}".`);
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
    const recentEvt = activityLog[0];
    const contextSummary = [
      `Active Version: ${data.versionName} (${data.template})`,
      `AI Provider: ${aiConfig.provider} (Gemini Key Set: ${Boolean(aiConfig.geminiKey.trim())})`,
      `Last Activity: ${recentEvt ? `${recentEvt.type} (${recentEvt.state}) - ${recentEvt.detail}` : "None yet"}`,
      `Has Resume Data: ${atsReport.hasResumeData}`,
      `Has Job Description: ${atsReport.hasJobDescription}`,
      `Export Validation: PDF=${atsReport.exportValidation.pdfTextExtraction}, Contact=${atsReport.exportValidation.contactDetection}`,
    ].join("\n");

    const hasAi =
      aiConfig.provider === "ollama" || aiConfig.geminiKey.trim().length > 0;

    if (!hasAi) {
      const steps: string[] = [];
      if (!atsReport.hasResumeData) {
        steps.push(
          "1. Your Career Vault and Resume are currently empty. Import a PDF/DOCX/LinkedIn profile or enter your Personal Details."
        );
      } else if (!atsReport.exportValidation.contactDetection) {
        steps.push(
          "1. Add both a valid Email and Phone number so ATS Contact Detection passes."
        );
      }
      if (!atsReport.hasJobDescription) {
        steps.push(
          "2. Paste a target Job Description in the ATS Simulator tab to calculate Job Match."
        );
      }
      steps.push(
        "3. Add a free Gemini API key in MailVet's bottom-left Keys & Setup Guide for AI grounded rewrites and Hindi/Urdu translation."
      );
      setDiagnosisResult({
        diagnosis:
          "Local state inspection completed (no external AI key required for basic checks).",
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

  const handleExportPdf = () => {
    if (!atsReport.hasResumeData) {
      flash("Cannot export an empty resume. Add your career data first.");
      return;
    }
    recordActivity(
      "PDF_EXPORT_STARTED",
      "Completed",
      `Triggered text-selectable PDF print export for "${data.versionName}".`
    );
    setRightTab("visual");
    setTimeout(() => window.print(), 80);
  };

  const handleExportTxt = () => {
    if (!atsReport.hasResumeData) {
      flash("Add your resume data first before exporting .txt.");
      return;
    }
    downloadBlob(
      resumeDataToRawAtsText(data),
      "mailvet-ats-resume.txt",
      "text/plain;charset=utf-8"
    );
  };

  const handleExportWord = () => {
    if (!atsReport.hasResumeData) {
      flash("Add your resume data first before exporting .doc.");
      return;
    }
    const html = `<html><head><meta charset="utf-8"><title>${data.personal.fullName || "Resume"}</title></head><body style="font-family:Arial,sans-serif;line-height:1.5;"><pre style="font-family:Arial,sans-serif;white-space:pre-wrap;">${resumeDataToRawAtsText(
      data
    )}</pre></body></html>`;
    downloadBlob(html, "mailvet-resume.doc", "application/msword");
  };

  const handleExportJson = () => {
    downloadBlob(
      JSON.stringify({ vault, versions }, null, 2),
      "mailvet-career-vault-backup.json",
      "application/json"
    );
  };

  const handleWipeStudio = async () => {
    if (
      !window.confirm(
        "Delete all Resume Studio versions, Career Vault entries, and Activity logs from IndexedDB?"
      )
    ) {
      return;
    }
    await wipeStudioDb();
    setVault(EMPTY_CAREER_VAULT);
    setVersions([EMPTY_STUDIO_RESUME]);
    setActiveVersionId(EMPTY_STUDIO_RESUME.id);
    setActivityLog([]);
    setJobDescription("");
    flash("Studio IndexedDB Vault wiped cleanly.");
  };

  const filteredTemplates = TEMPLATE_REGISTRY.filter((t) => {
    const matchesSearch =
      !gallerySearch.trim() ||
      t.name.toLowerCase().includes(gallerySearch.toLowerCase()) ||
      t.tradeoff.toLowerCase().includes(gallerySearch.toLowerCase());
    const matchesCat =
      galleryCategory === "All" ||
      t.category === galleryCategory ||
      t.atsRisk === galleryCategory;
    return matchesSearch && matchesCat;
  });

  const { t } = useAppLanguage();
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
              {t.studio.backToMailVet}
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
                  {t.studio.title}
                </h1>
                <p className="hidden text-xs text-[#A1A1AA] sm:block">
                  {t.studio.subtitle}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setGalleryOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#26262B] bg-[#141417] px-3 py-1.5 text-xs font-medium text-[#FAFAFA] transition hover:border-[#E5C158]/40"
            >
              <LayoutGrid className="h-3.5 w-3.5 text-[#E5C158]" />
              Templates
            </button>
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
              Import File
            </button>
            <button
              type="button"
              onClick={() => setLinkedinOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#26262B] bg-[#141417] px-3 py-1.5 text-xs font-medium text-[#FAFAFA] transition hover:border-[#E5C158]/40"
            >
              <Briefcase className="h-3.5 w-3.5 text-[#E5C158]" />
              LinkedIn Import
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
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
              Backup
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
                  AI Suggestion &bull; Fact-Grounded Review
                </p>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  <strong>Reason:</strong> {pendingRewrite.suggestion.reason}{" "}
                  &bull; <strong>Source Evidence:</strong> &ldquo;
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
                  Actual Data (Original):
                </span>
                {pendingRewrite.suggestion.original}
              </div>
              <div className="rounded-xl border border-[#E5C158]/30 bg-[#141417] p-3 text-xs text-[#FAFAFA]">
                <span className="mb-1 block font-semibold text-[#E5C158]">
                  AI Suggestion:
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
            {
              id: "ats",
              label: atsReport.hasResumeData
                ? `3. ATS (${atsReport.parseabilityScore}%)`
                : "3. ATS",
            },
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
        {/* LEFT: Career Vault + Resume Versions + Modular Editor */}
        <div
          className={`space-y-5 print:hidden lg:col-span-5 ${
            mobilePane === "editor" ? "block" : "hidden lg:block"
          }`}
        >
          {/* Central Career Vault + Multi-Version Switcher */}
          <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#E5C158]">
                <Database className="h-3.5 w-3.5" />
                Career Vault &amp; Versions ({versions.length})
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleSaveToCareerVault()}
                  className="rounded-lg border border-[#E5C158]/35 bg-[#141417] px-2.5 py-1 text-[11px] font-medium text-[#E5C158] hover:border-[#E5C158]"
                >
                  Save to Vault
                </button>
                <button
                  type="button"
                  onClick={handleLoadFromCareerVault}
                  className="rounded-lg border border-[#26262B] bg-[#141417] px-2.5 py-1 text-[11px] font-medium text-[#FAFAFA] hover:border-[#3F3F46]"
                >
                  Reuse Vault
                </button>
                <button
                  type="button"
                  onClick={handleCreateVersion}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#26262B] bg-[#141417] px-2.5 py-1 text-[11px] font-medium text-[#FAFAFA] hover:border-[#E5C158]/40"
                >
                  <Plus className="h-3 w-3 text-[#E5C158]" />
                  New Version
                </button>
              </div>
            </div>

            {!vault.updatedAt && !atsReport.hasResumeData && (
              <p className="mt-2.5 rounded-lg border border-[#26262B] bg-[#141417] px-3 py-2 text-xs text-[#A1A1AA]">
                Your Career Vault is empty. Add your education, experience,
                projects, skills, or certifications below—or import a document.
              </p>
            )}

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
                {activeTemplateMeta.atsRisk}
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
                  onChange={(e) => {
                    const nextTpl = e.target.value as StudioTemplateId;
                    updateData((p) => ({ ...p, template: nextTpl }));
                    recordActivity(
                      "TEMPLATE_CHANGED",
                      "Completed",
                      `Switched template to ${TEMPLATE_META[nextTpl].name}.`
                    );
                  }}
                  className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3 py-2 text-xs text-[#FAFAFA]"
                >
                  {TEMPLATE_REGISTRY.map((meta) => (
                    <option key={meta.id} value={meta.id}>
                      {meta.name} ({meta.atsRisk})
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
                  Resume Language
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
                  onClick={() => void handleCreateTranslatedCopy()}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E5C158]/40 bg-[#141417] px-3 py-2 text-xs font-semibold text-[#E5C158] hover:border-[#E5C158] disabled:opacity-50"
                >
                  {translating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Create Translated Copy
                </button>
              </div>
            </div>
          </section>

          {/* Modular Section Order & Visibility */}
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

          {/* Personal Info (Actual Data) */}
          <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-[#FAFAFA]">
                Personal Details
              </p>
              <span className="rounded bg-[#141417] px-2 py-0.5 text-[10px] font-medium text-[#A1A1AA]">
                Actual Data
              </span>
            </div>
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

          {/* Summary + Grounded AI Suggest */}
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
                onClick={() => {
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
                  }));
                  recordActivity(
                    "SECTION_ADDED",
                    "Completed",
                    "Added a new Work Experience entry."
                  );
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#26262B] bg-[#141417] px-2.5 py-1 text-xs font-medium text-[#E5C158] hover:border-[#E5C158]/40"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Role
              </button>
            </div>

            {data.experience.length === 0 ? (
              <p className="text-xs text-[#71717A]">
                No experience added yet. Add your first experience entry to
                begin building your Career Vault.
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

          {/* Skills, Education, Certifications & Wipe */}
          <section className="space-y-4 rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-[#FAFAFA]">
                Skills (comma-separated)
              </label>
              <input
                type="text"
                value={data.skills.join(", ")}
                placeholder="Enter your real technical and soft skills..."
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
              {data.education.length === 0 ? (
                <p className="text-xs text-[#71717A]">No education added yet.</p>
              ) : (
                <div className="space-y-2">
                  {data.education.map((edu) => (
                    <div
                      key={edu.id}
                      className="grid grid-cols-1 gap-2 rounded-xl border border-[#26262B] bg-[#141417] p-3 sm:grid-cols-2"
                    >
                      <input
                        type="text"
                        value={edu.degree}
                        placeholder="Degree"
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
                        placeholder="Year"
                        onChange={(e) =>
                          updateData((p) => ({
                            ...p,
                            education: p.education.map((x) =>
                              x.id === edu.id
                                ? { ...x, year: e.target.value }
                                : x
                            ),
                          }))
                        }
                        className="rounded-lg border border-[#2A2A30] bg-[#0E0E10] px-2.5 py-1.5 text-xs text-[#FAFAFA]"
                      />
                      <input
                        type="text"
                        value={edu.details}
                        placeholder="GPA / Honors (optional)"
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
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleWipeStudio()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-950/20 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-950/40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete All Studio &amp; Vault Data
            </button>
          </section>
        </div>

        {/* RIGHT: Visual Preview, Raw ATS Stream, ATS Simulator & Activity Dashboard */}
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
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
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
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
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
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  rightTab === "checker"
                    ? "border-[#E5C158]/50 bg-[#18181B] text-[#E5C158]"
                    : "border-[#26262B] bg-[#141417] text-[#A1A1AA]"
                }`}
              >
                <Target className="h-3.5 w-3.5" />
                ATS Simulator
              </button>
              <button
                type="button"
                onClick={() => setRightTab("activity")}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  rightTab === "activity"
                    ? "border-[#E5C158]/50 bg-[#18181B] text-[#E5C158]"
                    : "border-[#26262B] bg-[#141417] text-[#A1A1AA]"
                }`}
              >
                <Activity className="h-3.5 w-3.5" />
                Activity ({activityLog.length})
              </button>
            </div>

            <span className="inline-flex items-center gap-1.5 text-xs text-[#A1A1AA]">
              <ShieldCheck className="h-4 w-4 text-[#E5C158]" />
              IndexedDB Local
            </span>
          </div>

          {rightTab === "activity" ? (
            <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5 print:hidden">
              <h2 className="text-base font-semibold text-[#FAFAFA]">
                Personal Activity Dashboard
              </h2>
              <p className="mt-1 text-xs text-[#A1A1AA]">
                Tracks only real user and system workflow events (zero fake
                charts or statistics).
              </p>

              {activityLog.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-[#26262B] bg-[#141417] p-6 text-center text-xs text-[#A1A1AA]">
                  No activity has been recorded yet. Create or import a resume
                  to begin.
                </div>
              ) : (
                <div className="mt-4 space-y-2">
                  {activityLog.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#26262B] bg-[#141417] px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-mono font-semibold text-[#E5C158]">
                          {ev.type}
                        </span>
                        <span className="ml-2 text-[#D4D4D8]">{ev.detail}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            ev.state === "Completed"
                              ? "bg-emerald-950/50 text-emerald-300"
                              : ev.state === "Failed"
                                ? "bg-rose-950/50 text-rose-300"
                                : "bg-amber-950/50 text-[#E5C158]"
                          }`}
                        >
                          {ev.state}
                        </span>
                        <span className="text-[10px] text-[#71717A]">
                          {new Date(ev.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ) : rightTab === "checker" ? (
            <div className="space-y-5 print:hidden">
              {/* Simulated ATS Disclaimer */}
              <div className="rounded-xl border border-[#E5C158]/35 bg-[#141417] px-4 py-3 text-xs text-[#F3D77A]">
                <strong>Note:</strong> This is a simulated ATS and resume
                analysis. It is not the actual score generated by an
                employer&apos;s ATS.
              </div>

              {/* Target JD Input */}
              <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
                <label className="mb-2 block text-sm font-semibold text-[#FAFAFA]">
                  Target Job Description (Optional)
                </label>
                <textarea
                  rows={4}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste an actual Job Description here to calculate Job Match Score and weighted keyword evidence..."
                  className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] p-3 text-xs leading-relaxed text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
                />
                {translatedAtsNote && (
                  <p className="mt-2 rounded-lg border border-[#E5C158]/30 bg-[#141417] p-2.5 text-xs text-[#F3D77A]">
                    {translatedAtsNote}
                  </p>
                )}
              </section>

              {!atsReport.hasResumeData ? (
                <div className="rounded-2xl border border-dashed border-[#26262B] bg-[#0E0E10] p-8 text-center text-xs text-[#A1A1AA]">
                  No resume has been analyzed yet. Import a resume or add your
                  information in the Resume Builder to calculate real scores.
                </div>
              ) : (
                <>
                  {/* Multi-Dimensional Score Cards */}
                  <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    {[
                      {
                        label: "Parseability",
                        val: `${atsReport.parseabilityScore}/100`,
                      },
                      {
                        label: "Job Match",
                        val:
                          atsReport.jobMatchScore !== null
                            ? `${atsReport.jobMatchScore}/100`
                            : "Unavailable",
                      },
                      {
                        label: "Keywords",
                        val:
                          atsReport.keywordCoverageScore !== null
                            ? `${atsReport.keywordCoverageScore}/100`
                            : "Unavailable",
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
                        <p className="text-lg font-bold text-[#E5C158] sm:text-xl">
                          {metric.val}
                        </p>
                        <p className="mt-1 text-[11px] text-[#A1A1AA]">
                          {metric.label}
                        </p>
                      </div>
                    ))}
                  </section>

                  {!atsReport.hasJobDescription && (
                    <p className="rounded-xl border border-[#26262B] bg-[#141417] px-4 py-2.5 text-xs text-[#A1A1AA]">
                      Job Match Score unavailable. Add a job description above
                      to calculate job-specific matching.
                    </p>
                  )}

                  {/* Transparent Parser Simulation */}
                  <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-sm font-semibold text-[#FAFAFA]">
                        ATS Parser Simulation (Calculated Data)
                      </p>
                      <span className="rounded bg-[#141417] px-2 py-0.5 text-[10px] text-[#E5C158]">
                        Reading Order: {atsReport.readingOrder.join(" → ") || "Empty"}
                      </span>
                    </div>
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
                  </section>

                  {/* Export Validation */}
                  <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
                    <p className="mb-3 text-sm font-semibold text-[#FAFAFA]">
                      Pre-Export Validation
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {[
                        [
                          "PDF Text Extraction",
                          atsReport.exportValidation.pdfTextExtraction,
                        ],
                        [
                          "DOCX Structure",
                          atsReport.exportValidation.docxStructure,
                        ],
                        [
                          "Contact Detection",
                          atsReport.exportValidation.contactDetection,
                        ],
                        [
                          "Section Detection",
                          atsReport.exportValidation.sectionDetection,
                        ],
                        [
                          "Reading Order",
                          atsReport.exportValidation.readingOrder,
                        ],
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
                            {pass ? "PASS" : "FAIL"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Diagnostics */}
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
                            <p className="mt-0.5 text-[#A1A1AA]">
                              {chk.detail}
                            </p>
                          </div>
                        </div>
                      ))}
                    </section>
                  )}
                </>
              )}
            </div>
          ) : (
            <ResumePreview data={data} viewMode={rightTab} />
          )}
        </div>
      </main>

      {/* Template Gallery Modal */}
      {galleryOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#26262B] bg-[#0E0E10] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#26262B] px-6 py-4">
              <div className="flex items-center gap-2 text-base font-semibold text-[#FAFAFA]">
                <LayoutGrid className="h-5 w-5 text-[#E5C158]" />
                Template Registry &amp; Gallery
              </div>
              <button
                type="button"
                onClick={() => setGalleryOpen(false)}
                className="rounded p-1 text-[#A1A1AA] hover:text-[#FAFAFA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="border-b border-[#26262B] px-6 py-3">
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={gallerySearch}
                  onChange={(e) => setGallerySearch(e.target.value)}
                  placeholder="Search templates..."
                  className="flex-1 rounded-xl border border-[#2A2A30] bg-[#141417] px-3 py-1.5 text-xs text-[#FAFAFA]"
                />
                {[
                  "All",
                  "ATS Safe",
                  "ATS Strong",
                  "Modern Professional",
                  "Portfolio-Oriented",
                ].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setGalleryCategory(cat)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      galleryCategory === cat
                        ? "border-[#E5C158]/50 bg-[#18181B] text-[#E5C158]"
                        : "border-[#26262B] bg-[#141417] text-[#A1A1AA]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-6 sm:grid-cols-2">
              {filteredTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className={`rounded-xl border p-4 ${
                    data.template === tpl.id
                      ? "border-[#E5C158] bg-[#18181B]"
                      : "border-[#26262B] bg-[#141417]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#FAFAFA]">
                      {tpl.name}
                    </h3>
                    <span className="rounded-full border border-[#E5C158]/35 bg-[#0E0E10] px-2 py-0.5 text-[10px] font-semibold text-[#E5C158]">
                      {tpl.atsRisk}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-[#A1A1AA]">{tpl.tradeoff}</p>
                  <p className="mt-2 text-[11px] text-[#71717A]">
                    Columns: {tpl.supportsColumns ? "Yes" : "No"} &bull;
                    Graphics: {tpl.supportsGraphics ? "Yes" : "No"} &bull;
                    Exports: {tpl.supportedExportFormats.join(", ")}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      updateData((p) => ({ ...p, template: tpl.id }));
                      setGalleryOpen(false);
                      recordActivity(
                        "TEMPLATE_CHANGED",
                        "Completed",
                        `Selected ${tpl.name} from Template Gallery.`
                      );
                    }}
                    className="btn-gold-shimmer mt-3 w-full rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] py-2 text-xs font-semibold text-[#09090B]"
                  >
                    {data.template === tpl.id
                      ? "Active Template"
                      : "Use Template"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Review-Before-Import Modal (PDF/DOCX/LinkedIn) */}
      {pendingImport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#26262B] bg-[#0E0E10] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#26262B] px-6 py-4">
              <p className="text-base font-semibold text-[#FAFAFA]">
                Review Extracted Data Before Importing (
                {pendingImport.sourceLabel})
              </p>
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="rounded p-1 text-[#A1A1AA] hover:text-[#FAFAFA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-6 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[#A1A1AA]">
                    Detected Name
                  </label>
                  <input
                    type="text"
                    value={pendingImport.draft.personal.fullName}
                    onChange={(e) =>
                      setPendingImport((p) =>
                        p
                          ? {
                              ...p,
                              draft: {
                                ...p.draft,
                                personal: {
                                  ...p.draft.personal,
                                  fullName: e.target.value,
                                },
                              },
                            }
                          : p
                      )
                    }
                    className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3 py-2 text-[#FAFAFA]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[#A1A1AA]">
                    Detected Email
                  </label>
                  <input
                    type="text"
                    value={pendingImport.draft.personal.email}
                    onChange={(e) =>
                      setPendingImport((p) =>
                        p
                          ? {
                              ...p,
                              draft: {
                                ...p.draft,
                                personal: {
                                  ...p.draft.personal,
                                  email: e.target.value,
                                },
                              },
                            }
                          : p
                      )
                    }
                    className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3 py-2 text-[#FAFAFA]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[#A1A1AA]">
                    Detected Phone
                  </label>
                  <input
                    type="text"
                    value={pendingImport.draft.personal.phone}
                    onChange={(e) =>
                      setPendingImport((p) =>
                        p
                          ? {
                              ...p,
                              draft: {
                                ...p.draft,
                                personal: {
                                  ...p.draft.personal,
                                  phone: e.target.value,
                                },
                              },
                            }
                          : p
                      )
                    }
                    className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3 py-2 text-[#FAFAFA]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[#A1A1AA]">
                    Detected Skills
                  </label>
                  <input
                    type="text"
                    value={pendingImport.draft.skills.join(", ")}
                    onChange={(e) =>
                      setPendingImport((p) =>
                        p
                          ? {
                              ...p,
                              draft: {
                                ...p.draft,
                                skills: e.target.value
                                  .split(",")
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              },
                            }
                          : p
                      )
                    }
                    className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3 py-2 text-[#FAFAFA]"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[#A1A1AA]">
                  Detected Summary
                </label>
                <textarea
                  rows={3}
                  value={pendingImport.draft.summary}
                  onChange={(e) =>
                    setPendingImport((p) =>
                      p
                        ? {
                            ...p,
                            draft: { ...p.draft, summary: e.target.value },
                          }
                        : p
                    )
                  }
                  className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] p-3 text-[#FAFAFA]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#26262B] px-6 py-4">
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="rounded-xl border border-[#26262B] bg-[#16161A] px-4 py-2 text-xs font-medium text-[#FAFAFA]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleApproveImport()}
                className="btn-gold-shimmer rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-4 py-2 text-xs font-semibold text-[#09090B]"
              >
                Approve &amp; Import into Career Vault
              </button>
            </div>
          </div>
        </div>
      )}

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
              Paste your LinkedIn profile content below. You will review and
              verify every extracted field before importing into your Career
              Vault.
            </p>
            <textarea
              rows={8}
              value={linkedinDraft}
              onChange={(e) => setLinkedinDraft(e.target.value)}
              placeholder="Paste your LinkedIn profile text here..."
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
                onClick={handleStartLinkedinReview}
                className="btn-gold-shimmer rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-4 py-2 text-xs font-semibold text-[#09090B]"
              >
                Parse &amp; Review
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
              <section className="rounded-xl border border-[#E5C158]/35 bg-[#141417] p-4">
                <p className="text-sm font-semibold text-[#FAFAFA]">
                  1. Stuck Somewhere? AI Activity Analyzer &amp; Troubleshooter
                </p>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  Describe what feels stuck and MailVet will inspect your
                  current IndexedDB state, activity log, and ATS validation to
                  suggest exact recovery steps.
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
                      Upload your resume, paste or auto-scan Gmail
                      emails/WhatsApp forwards, verify photo &amp; signature
                      locally, and get strict eligibility verdicts, scam
                      detection, and `.ics` calendar deadlines.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#26262B] bg-[#141417] p-3.5">
                    <p className="font-semibold text-[#E5C158]">
                      Tab 2 — Jobs, Tailoring &amp; Gap Copilot
                    </p>
                    <p className="mt-1 text-[#A1A1AA]">
                      Matches live jobs/internships to your resume, flags
                      gap-year cutoffs, generates truthful ATS-tailored
                      resumes, and provides the free Chrome Auto-Fill Extension.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#26262B] bg-[#141417] p-3.5">
                    <p className="font-semibold text-[#E5C158]">
                      Tab 3 — Upskilling Roadmap
                    </p>
                    <p className="mt-1 text-[#A1A1AA]">
                      Generate topic roadmaps from missing JD skills, study
                      explanations &amp; real-life examples, and unlock
                      completion after 2+ minutes of active study.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#26262B] bg-[#141417] p-3.5">
                    <p className="font-semibold text-[#E5C158]">
                      Resume Studio (/resume-studio)
                    </p>
                    <p className="mt-1 text-[#A1A1AA]">
                      Store career facts once in your IndexedDB Career Vault,
                      build multiple versions, inspect Raw ATS reading order,
                      translate copies to Hindi/Urdu, and export validated PDF,
                      `.doc`, `.txt`, or JSON.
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
