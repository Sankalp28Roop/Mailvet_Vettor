"use client";

import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileCode,
  FileText,
  FlaskConical,
  Globe,
  Loader2,
  Palette,
  Plus,
  Printer,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ResumePreview } from "@/components/studio/ResumePreview";
import { polishStudioTextClient } from "@/lib/client-gemini";
import { parseResumeFileClient } from "@/lib/client-parser";
import {
  DEFAULT_AI_CONFIG,
  loadAiConfig,
  type LocalAiConfig,
} from "@/lib/local-vault";
import { resumeDataToRawAtsText, runClientAtsScan } from "@/lib/studio-ats";
import {
  COLOR_THEMES,
  LANGUAGE_LABELS,
  SAMPLE_STUDIO_RESUME,
  type StudioColorId,
  type StudioLanguage,
  type StudioResumeData,
  type StudioSectionKey,
  type StudioTemplateId,
} from "@/types/resume-studio";

const STUDIO_STORAGE_KEY = "mailvet_studio_resume_v1";

export function ResumeStudioApp() {
  const [data, setData] = useState<StudioResumeData>(SAMPLE_STUDIO_RESUME);
  const [aiConfig, setAiConfig] = useState<LocalAiConfig>(DEFAULT_AI_CONFIG);
  const [rightTab, setRightTab] = useState<"visual" | "raw-ats" | "checker">(
    "visual"
  );
  const [mobilePane, setMobilePane] = useState<"editor" | "preview" | "ats">(
    "editor"
  );
  const [jobDescription, setJobDescription] = useState("");
  const [polishingKey, setPolishingKey] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setAiConfig(loadAiConfig());
      try {
        const raw = localStorage.getItem(STUDIO_STORAGE_KEY);
        if (raw) {
          setData({
            ...SAMPLE_STUDIO_RESUME,
            ...(JSON.parse(raw) as Partial<StudioResumeData>),
          });
        }
      } catch {
        // Ignore storage errors
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const updateData = (
    updater:
      | StudioResumeData
      | ((prev: StudioResumeData) => StudioResumeData)
  ) => {
    setData((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      try {
        localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const atsReport = useMemo(
    () => runClientAtsScan(data, jobDescription),
    [data, jobDescription]
  );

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
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const emailMatch = text.match(/\S+@\S+\.\S+/);
      const phoneMatch = text.match(/(?:\+?\d[\d\s\-()]{7,}\d)/);

      updateData((prev) => ({
        ...prev,
        personal: {
          ...prev.personal,
          fullName: lines[0] || prev.personal.fullName,
          email: emailMatch ? emailMatch[0] : prev.personal.email,
          phone: phoneMatch ? phoneMatch[0] : prev.personal.phone,
        },
        summary: lines.slice(1, 5).join(" ") || prev.summary,
      }));
      flash(`Imported "${file.name}" locally in your browser.`);
    } catch (err) {
      flash(
        err instanceof Error ? err.message : "Failed to import resume file."
      );
    }
  };

  const handlePolishSummary = async () => {
    setPolishingKey("summary");
    try {
      const polished = await polishStudioTextClient(
        "summary",
        data.summary || data.skills.join(", "),
        data.personal.title,
        aiConfig
      );
      updateData((prev) => ({ ...prev, summary: polished }));
      flash("Polished professional summary.");
    } catch (err) {
      flash(err instanceof Error ? err.message : "AI polish failed.");
    } finally {
      setPolishingKey(null);
    }
  };

  const handlePolishBullet = async (expId: string, bulletIdx: number) => {
    const exp = data.experience.find((e) => e.id === expId);
    const current = exp?.bullets[bulletIdx];
    if (!exp || !current?.trim()) return;
    const key = `${expId}-${bulletIdx}`;
    setPolishingKey(key);
    try {
      const polished = await polishStudioTextClient(
        "bullet",
        current,
        exp.role || data.personal.title,
        aiConfig
      );
      updateData((prev) => ({
        ...prev,
        experience: prev.experience.map((item) =>
          item.id !== expId
            ? item
            : {
                ...item,
                bullets: item.bullets.map((b, i) =>
                  i === bulletIdx ? polished : b
                ),
              }
        ),
      }));
      flash("Bullet point polished.");
    } catch (err) {
      flash(err instanceof Error ? err.message : "AI bullet polish failed.");
    } finally {
      setPolishingKey(null);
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
    const html = `<html><head><meta charset="utf-8"><title>${data.personal.fullName}</title></head><body style="font-family:Arial,sans-serif;line-height:1.5;"><pre style="font-family:Arial,sans-serif;white-space:pre-wrap;">${resumeDataToRawAtsText(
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

  return (
    <div className="min-h-screen bg-[#050505] text-[#FAFAFA]">
      {/* Studio Top Bar (hidden when printing PDF) */}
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
                  MailVet Resume Studio &amp; ATS Checker
                </h1>
                <p className="hidden text-xs text-[#A1A1AA] sm:block">
                  100% Browser-Local Builder &bull; Text-Selectable PDF &bull;
                  Live ATS Simulator
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              onClick={() => {
                updateData(SAMPLE_STUDIO_RESUME);
                flash("Loaded sample resume.");
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#26262B] bg-[#141417] px-3 py-1.5 text-xs font-medium text-[#FAFAFA] transition hover:border-[#3F3F46]"
            >
              <FlaskConical className="h-3.5 w-3.5 text-[#E5C158]" />
              Sample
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
              className="inline-flex items-center gap-1 rounded-xl border border-[#26262B] bg-[#141417] px-3 py-1.5 text-xs font-medium text-[#FAFAFA] hover:border-[#E5C158]/40"
            >
              <FileText className="h-3.5 w-3.5 text-[#E5C158]" />
              .doc
            </button>
            <button
              type="button"
              onClick={handleExportTxt}
              className="inline-flex items-center gap-1 rounded-xl border border-[#26262B] bg-[#141417] px-3 py-1.5 text-xs font-medium text-[#FAFAFA] hover:border-[#E5C158]/40"
            >
              <Download className="h-3.5 w-3.5 text-[#E5C158]" />
              .txt
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1 rounded-xl border border-[#26262B] bg-[#141417] px-3 py-1.5 text-xs font-medium text-[#FAFAFA] hover:border-[#E5C158]/40"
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

      {/* Mobile / Tablet View Switcher */}
      <div className="mx-auto mt-4 flex max-w-[1600px] gap-2 px-4 print:hidden lg:hidden">
        {(
          [
            { id: "editor", label: "1. Builder" },
            { id: "preview", label: "2. Live Preview" },
            { id: "ats", label: `3. ATS (${atsReport.overallScore}%)` },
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
        {/* LEFT: Modular Resume Editor & Customization */}
        <div
          className={`space-y-5 print:hidden lg:col-span-5 ${
            mobilePane === "editor" ? "block" : "hidden lg:block"
          }`}
        >
          {/* Design & Template Controls */}
          <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#FAFAFA]">
              <Palette className="h-4 w-4 text-[#E5C158]" />
              Template, Palette &amp; Language
            </div>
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
                  <option value="ats-single">
                    Strict ATS Single-Column (Recommended)
                  </option>
                  <option value="modern-grid">
                    Modern Executive Grid (Novoresume Style)
                  </option>
                  <option value="creative-accent">
                    Creative Accent Header (Enhancv / Express)
                  </option>
                  <option value="classic-corporate">
                    Classic Corporate Serif (MyPerfectResume)
                  </option>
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
                  Multi-Language Headers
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

              <div>
                <label className="mb-1 block text-xs text-[#A1A1AA]">
                  Typography Scale
                </label>
                <select
                  value={data.fontSize}
                  onChange={(e) =>
                    updateData((p) => ({
                      ...p,
                      fontSize: e.target.value as "sm" | "md" | "lg",
                    }))
                  }
                  className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3 py-2 text-xs text-[#FAFAFA]"
                >
                  <option value="sm">Compact (11px)</option>
                  <option value="md">Balanced (12.5px)</option>
                  <option value="lg">Readable (13.5px)</option>
                </select>
              </div>
            </div>
          </section>

          {/* Flexible Section Arrangement (FlowCV Style) */}
          <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
            <p className="mb-3 text-sm font-semibold text-[#FAFAFA]">
              Section Order &amp; Visibility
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
                        title="Move Up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === data.sectionOrder.length - 1}
                        onClick={() => handleMoveSection(key, 1)}
                        className="rounded p-1 text-[#A1A1AA] hover:text-[#FAFAFA] disabled:opacity-30"
                        title="Move Down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleSection(key)}
                        className="rounded p-1 text-[#A1A1AA] hover:text-[#E5C158]"
                        title={isHidden ? "Show Section" : "Hide Section"}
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

          {/* Summary + AI Polish */}
          <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold text-[#FAFAFA]">
                Professional Summary
              </p>
              <button
                type="button"
                disabled={polishingKey === "summary"}
                onClick={() => void handlePolishSummary()}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5C158]/40 bg-[#141417] px-2.5 py-1 text-xs font-medium text-[#E5C158] hover:border-[#E5C158]"
              >
                {polishingKey === "summary" ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Sparkles className="h-3 w-3" />
                )}
                AI Polish
              </button>
            </div>
            <textarea
              rows={3}
              value={data.summary}
              onChange={(e) =>
                updateData((p) => ({ ...p, summary: e.target.value }))
              }
              className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] p-3 text-xs leading-relaxed text-[#FAFAFA] focus:border-[#E5C158]/50 focus:outline-none"
            />
          </section>

          {/* Work Experience + AI Bullet Polisher */}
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
                        role: "Software Engineer",
                        company: "Company Name",
                        location: "Remote",
                        startDate: "01/2024",
                        endDate: "Present",
                        bullets: [
                          "Built feature X using TypeScript, improving load speed by [Add metric %].",
                        ],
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
                      placeholder="Role"
                      onChange={(e) =>
                        updateData((p) => ({
                          ...p,
                          experience: p.experience.map((x) =>
                            x.id === exp.id ? { ...x, role: e.target.value } : x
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
                      placeholder="MM/YYYY"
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
                      placeholder="Present or MM/YYYY"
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
                          title="AI Polish Bullet"
                          onClick={() => void handlePolishBullet(exp.id, bIdx)}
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
          </section>

          {/* Skills & Education */}
          <section className="space-y-4 rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-[#FAFAFA]">
                Skills (comma-separated)
              </label>
              <input
                type="text"
                value={data.skills.join(", ")}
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
              <label className="mb-1.5 block text-sm font-semibold text-[#FAFAFA]">
                Certifications (one per line)
              </label>
              <textarea
                rows={2}
                value={data.certifications.join("\n")}
                onChange={(e) =>
                  updateData((p) => ({
                    ...p,
                    certifications: e.target.value.split("\n"),
                  }))
                }
                className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] p-2.5 text-xs text-[#FAFAFA]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-[#FAFAFA]">
                Languages (comma-separated)
              </label>
              <input
                type="text"
                value={data.languages.join(", ")}
                onChange={(e) =>
                  updateData((p) => ({
                    ...p,
                    languages: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  }))
                }
                className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3 py-2 text-xs text-[#FAFAFA]"
              />
            </div>
          </section>
        </div>

        {/* RIGHT: Live Preview, Raw ATS Stream & ATS Resume Checker */}
        <div
          className={`space-y-5 lg:col-span-7 print:col-span-12 print:block ${
            mobilePane !== "editor" ? "block" : "hidden lg:block"
          }`}
        >
          {/* Mode Switcher */}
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
                Raw ATS Text Preview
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
                ATS Checker &amp; JD Match ({atsReport.overallScore}%)
              </button>
            </div>

            <span className="inline-flex items-center gap-1.5 text-xs text-[#A1A1AA]">
              <ShieldCheck className="h-4 w-4 text-[#E5C158]" />
              Local Auto-Saved
            </span>
          </div>

          {rightTab === "checker" ? (
            <div className="space-y-5 print:hidden">
              {/* Target JD Comparison Input (Jobscan style) */}
              <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
                <label className="mb-2 block text-sm font-semibold text-[#FAFAFA]">
                  Paste Target Job Description (Optional — for Keyword &amp;
                  Match Rate Scan)
                </label>
                <textarea
                  rows={4}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste the job description here to compare required keywords, skills, and density against your resume..."
                  className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] p-3 text-xs leading-relaxed text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
                />
              </section>

              {/* Score Dashboard */}
              <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "Overall ATS Score", val: `${atsReport.overallScore}%` },
                  { label: "Keyword Match", val: `${atsReport.keywordScore}%` },
                  { label: "Impact & Metrics", val: `${atsReport.impactScore}%` },
                  { label: "Parsability", val: `${atsReport.parsabilityScore}%` },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-4 text-center"
                  >
                    <p className="text-2xl font-bold text-[#E5C158]">
                      {metric.val}
                    </p>
                    <p className="mt-1 text-xs text-[#A1A1AA]">{metric.label}</p>
                  </div>
                ))}
              </section>

              {/* ATS Platform Compatibility */}
              <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
                <p className="mb-3 text-sm font-semibold text-[#FAFAFA]">
                  Simulated ATS System Compatibility
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {atsReport.atsCompatibility.map((sys) => (
                    <div
                      key={sys.system}
                      className="rounded-xl border border-[#26262B] bg-[#141417] p-3 text-center"
                    >
                      <p className="text-xs font-semibold text-[#FAFAFA]">
                        {sys.system}
                      </p>
                      <p
                        className={`mt-1 text-xs font-medium ${
                          sys.status === "Optimal"
                            ? "text-emerald-300"
                            : sys.status === "Good"
                              ? "text-[#E5C158]"
                              : "text-amber-300"
                        }`}
                      >
                        {sys.status}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Matched vs Missing Keywords */}
              <section className="grid grid-cols-1 gap-4 rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5 sm:grid-cols-2">
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                    Matched Keywords ({atsReport.matchedKeywords.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {atsReport.matchedKeywords.map((kw) => (
                      <span
                        key={kw}
                        className="rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-2 py-0.5 text-xs text-emerald-300"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-rose-300">
                    Missing Keywords ({atsReport.missingKeywords.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {atsReport.missingKeywords.length > 0 ? (
                      atsReport.missingKeywords.map((kw) => (
                        <span
                          key={kw}
                          className="rounded-lg border border-rose-500/30 bg-rose-950/30 px-2 py-0.5 text-xs text-rose-300"
                        >
                          {kw}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-[#A1A1AA]">
                        None missing — great coverage!
                      </span>
                    )}
                  </div>
                </div>
              </section>

              {/* Multi-Point Diagnostics */}
              <section className="space-y-2.5 rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
                <p className="mb-2 text-sm font-semibold text-[#FAFAFA]">
                  ATS &amp; Impact Diagnostics
                </p>
                {atsReport.checks.map((chk) => (
                  <div
                    key={chk.id}
                    className="flex items-start gap-3 rounded-xl border border-[#26262B] bg-[#141417] p-3.5"
                  >
                    {chk.status === "pass" ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    ) : chk.status === "warn" ? (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E5C158]" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[#FAFAFA]">
                          {chk.title}
                        </span>
                        <span className="rounded bg-[#0E0E10] px-1.5 py-0.5 text-[10px] text-[#A1A1AA]">
                          {chk.category}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#A1A1AA]">
                        {chk.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </section>
            </div>
          ) : (
            <ResumePreview data={data} viewMode={rightTab} />
          )}
        </div>
      </main>
    </div>
  );
}
