"use client";

import Image from "next/image";
import {
  AlertCircle,
  Briefcase,
  CalendarPlus,
  Clock,
  Compass,
  Crown,
  Eraser,
  ExternalLink,
  FlaskConical,
  Loader2,
  Mail,
  MailCheck,
  PanelRightClose,
  PanelRightOpen,
  Rocket,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ByokModal } from "@/components/ByokModal";
import { EmailPanel } from "@/components/EmailPanel";
import { Header } from "@/components/Header";
import { JobsMatchTab } from "@/components/JobsMatchTab";
import { LocalVaultSummary } from "@/components/LocalVaultSummary";
import { PhotoVerifyPanel } from "@/components/PhotoVerifyPanel";
import { PricingModal } from "@/components/PricingModal";
import { PricingView } from "@/components/PricingView";
import { ReceiptsSettingsTab } from "@/components/ReceiptsSettingsTab";
import { ResultsView } from "@/components/ResultsView";
import { ResumePanel } from "@/components/ResumePanel";
import { RoadmapTrackerTab } from "@/components/RoadmapTrackerTab";
import { SignaturePanel } from "@/components/SignaturePanel";
import { TailorDrawer } from "@/components/TailorDrawer";
import { downloadIcsFile } from "@/lib/calendar";
import {
  analyzeMessageClient,
  getSampleDemoAnalysis,
} from "@/lib/client-gemini";
import { MAX_EMAIL_CHARS } from "@/lib/client-parser";
import {
  AI_CONFIG_CHANGED_EVENT,
  clearAiKeyOnly,
  DEFAULT_AI_CONFIG,
  loadAiConfig,
  loadAnalysisHistoryLocally,
  loadFaceVerificationLocally,
  loadPersistIndexedDbPref,
  loadPhotoLocally,
  loadResumeLocally,
  loadSignatureLocally,
  saveAiConfig,
  saveAnalysisHistoryLocally,
  saveFaceVerificationLocally,
  savePersistIndexedDbPref,
  savePhotoLocally,
  saveResumeLocally,
  saveSignatureLocally,
  wipeAllLocalData,
  type LocalAiConfig,
  type LocalAnalysisHistoryItem,
  type LocalFaceVerification,
  type SignatureInputMode,
} from "@/lib/local-vault";
import {
  SAMPLE_EMAIL_BODY,
  SAMPLE_EMAIL_SENDER,
  SAMPLE_EMAIL_SUBJECT,
  SAMPLE_RESUME,
} from "@/lib/sample-data";
import type { AnalysisResult } from "@/types/analysis";
import type { JobListing } from "@/types/jobs";

type WorkspaceTab = "analyst" | "jobs" | "roadmap" | "receipts" | "pricing";

export function MailVetWorkspace() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("analyst");
  const [rightRailOpen, setRightRailOpen] = useState(true);
  const [mobileVaultOpen, setMobileVaultOpen] = useState(false);
  const [openingRoadmapper, setOpeningRoadmapper] = useState(false);

  const handleOpenRoadmapperClick = () => {
    setOpeningRoadmapper(true);
    setTimeout(() => setOpeningRoadmapper(false), 1800);
  };

  const [resumeMode, setResumeMode] = useState<"file" | "text">("file");
  const [resumeFileName, setResumeFileName] = useState<string | null>(null);
  const [resumeFileSize, setResumeFileSize] = useState<number | undefined>(
    undefined
  );
  const [resumeUpdatedAt, setResumeUpdatedAt] = useState<string | undefined>(
    undefined
  );
  const [resumeText, setResumeText] = useState("");
  const [saveToIndexedDb, setSaveToIndexedDb] = useState(true);

  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [photoFileName, setPhotoFileName] = useState<string | null>(null);
  const [signatureDataUrl, setSignatureDataUrl] = useState("");
  const [signatureMode, setSignatureMode] =
    useState<SignatureInputMode>("draw");
  const [faceVerification, setFaceVerification] =
    useState<LocalFaceVerification | null>(null);

  const [subject, setSubject] = useState("");
  const [sender, setSender] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [isSampleLoaded, setIsSampleLoaded] = useState(false);

  const [aiConfig, setAiConfig] = useState<LocalAiConfig>(DEFAULT_AI_CONFIG);
  const [isByokOpen, setIsByokOpen] = useState(false);
  const [byokNotice, setByokNotice] = useState<string | null>(null);

  const [isPricingOpen, setIsPricingOpen] = useState(false);
  const [plan, setPlan] = useState<"free" | "sprint" | "pro">("free");
  const [isPro, setIsPro] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [resultMeta, setResultMeta] = useState<{
    subject?: string;
    sender?: string;
  }>();
  const [history, setHistory] = useState<LocalAnalysisHistoryItem[]>([]);

  const [drawerJob, setDrawerJob] = useState<JobListing | null>(null);
  const [drawerMode, setDrawerMode] = useState<"manual" | "queue">("manual");
  const [receiptPrefill, setReceiptPrefill] = useState<{
    company: string;
    role: string;
    summary: string;
  }>({ company: "", role: "", summary: "" });

  const resultsRef = useRef<HTMLDivElement>(null);

  const refreshEntitlements = useCallback(async () => {
    try {
      const res = await fetch("/api/entitlements");
      if (!res.ok) return;
      const data = (await res.json()) as {
        plan?: "free" | "sprint" | "pro";
        isPro?: boolean;
      };
      if (data.plan) setPlan(data.plan);
      setIsPro(Boolean(data.isPro));
    } catch {
      // Ignore transient errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadedConfig = loadAiConfig();
    const idbPref = loadPersistIndexedDbPref();
    Promise.resolve().then(() => {
      if (!active) return;
      setAiConfig(loadedConfig);
      setSaveToIndexedDb(idbPref);
    });

    Promise.all([
      loadResumeLocally(),
      loadAnalysisHistoryLocally(),
      loadPhotoLocally(),
      loadSignatureLocally(),
      loadFaceVerificationLocally(),
    ]).then(([savedResume, savedHistory, savedPhoto, savedSig, savedFace]) => {
      if (!active) return;
      const restoredLabels: string[] = [];

      if (savedResume.resumeText) {
        setResumeText(savedResume.resumeText);
        setResumeFileName(savedResume.fileName);
        setResumeFileSize(savedResume.fileSize);
        setResumeUpdatedAt(savedResume.updatedAt);
        setResumeMode(savedResume.fileName ? "file" : "text");
        restoredLabels.push("resume");
      }

      if (savedHistory.length > 0) {
        setHistory(savedHistory);
      }

      if (savedPhoto.dataUrl) {
        setPhotoDataUrl(savedPhoto.dataUrl);
        setPhotoFileName(savedPhoto.fileName);
        restoredLabels.push("photo");
      }

      if (savedSig.dataUrl) {
        setSignatureDataUrl(savedSig.dataUrl);
        setSignatureMode(savedSig.mode);
        restoredLabels.push("signature");
      }

      if (savedFace) {
        setFaceVerification(savedFace);
      }

      if (restoredLabels.length > 0) {
        const formatted =
          restoredLabels.length === 1
            ? restoredLabels[0]
            : `${restoredLabels.slice(0, -1).join(", ")} & ${
                restoredLabels[restoredLabels.length - 1]
              }`;
        setToast(`Restored your saved ${formatted} from this device.`);
        setTimeout(() => {
          if (active) setToast(null);
        }, 4000);
      }
    });

    fetch("/api/entitlements")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: { plan?: "free" | "sprint" | "pro"; isPro?: boolean } | null
        ) => {
          if (!active || !data) return;
          if (data.plan) setPlan(data.plan);
          setIsPro(Boolean(data.isPro));
        }
      )
      .catch(() => {});

    const handleConfigChanged = () => {
      setAiConfig(loadAiConfig());
    };
    window.addEventListener(AI_CONFIG_CHANGED_EVENT, handleConfigChanged);

    return () => {
      active = false;
      window.removeEventListener(AI_CONFIG_CHANGED_EVENT, handleConfigChanged);
    };
  }, []);

  // Quick client-side resume summary for Left Sidebar & Right Rail
  const resumeQuickStats = useMemo(() => {
    if (!resumeText.trim()) return null;
    const yearMatch = resumeText.match(/\b(201\d|202\d)\b/g);
    const latestYear = yearMatch
      ? Math.max(...yearMatch.map((y) => Number.parseInt(y, 10)))
      : null;
    const currentYear = new Date().getUTCFullYear();
    const hasCurrentRole = /present|current/i.test(resumeText);
    const likelyGap =
      latestYear !== null &&
      !hasCurrentRole &&
      currentYear - latestYear >= 1;

    return {
      chars: resumeText.length,
      latestYear,
      likelyGap,
    };
  }, [resumeText]);

  // Aggregate detected deadlines from current result + history
  const trackedDeadlines = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      dateIso: string;
      description?: string;
    }> = [];
    const seen = new Set<string>();

    if (result?.calendar_event) {
      const key = `${result.calendar_event.title}-${result.calendar_event.date_iso}`;
      seen.add(key);
      items.push({
        id: "current",
        title: result.calendar_event.title,
        dateIso: result.calendar_event.date_iso,
        description: result.calendar_event.description ?? undefined,
      });
    }

    for (const h of history) {
      const ev = h.result.calendar_event;
      if (!ev) continue;
      const key = `${ev.title}-${ev.date_iso}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        id: h.id,
        title: ev.title,
        dateIso: ev.date_iso,
        description: ev.description ?? undefined,
      });
    }

    return items.slice(0, 4);
  }, [result, history]);

  const handleResumeUpdate = (
    nextText: string,
    fileName: string | null,
    fileSize?: number
  ) => {
    const updatedAt = new Date().toISOString();
    setResumeText(nextText);
    setResumeFileName(fileName);
    setResumeFileSize(fileSize);
    setResumeUpdatedAt(nextText.trim() ? updatedAt : undefined);
    setIsSampleLoaded(false);
    void saveResumeLocally(
      { text: nextText, fileName, fileSize, updatedAt },
      saveToIndexedDb
    );
  };

  const handleToggleIndexedDb = (save: boolean) => {
    setSaveToIndexedDb(save);
    savePersistIndexedDbPref(save);
    void saveResumeLocally(
      {
        text: resumeText,
        fileName: resumeFileName,
        fileSize: resumeFileSize,
        updatedAt: resumeUpdatedAt || new Date().toISOString(),
      },
      save
    );
    void savePhotoLocally(photoDataUrl, save, photoFileName);
    void saveSignatureLocally(signatureDataUrl, save, signatureMode);
    void saveFaceVerificationLocally(faceVerification, save);
  };

  const handlePhotoChange = (
    dataUrl: string,
    fileName: string | null = null
  ) => {
    setPhotoDataUrl(dataUrl);
    setPhotoFileName(dataUrl ? fileName : null);
    void savePhotoLocally(dataUrl, saveToIndexedDb, fileName);
  };

  const handleSignatureChange = (
    dataUrl: string,
    mode: SignatureInputMode = "draw"
  ) => {
    setSignatureDataUrl(dataUrl);
    setSignatureMode(mode);
    void saveSignatureLocally(dataUrl, saveToIndexedDb, mode);
  };

  const handleFaceVerificationChange = (val: LocalFaceVerification | null) => {
    setFaceVerification(val);
    void saveFaceVerificationLocally(val, saveToIndexedDb);
  };

  const handleSaveAiConfig = (next: LocalAiConfig) => {
    setAiConfig(next);
    saveAiConfig(next);
    setByokNotice(null);
    setError(null);
  };

  const handleClearKey = () => {
    const cleared = clearAiKeyOnly();
    setAiConfig(cleared);
    setByokNotice(null);
  };

  const handleWipeAllData = async () => {
    await wipeAllLocalData();
    setAiConfig(DEFAULT_AI_CONFIG);
    setResumeText("");
    setResumeFileName(null);
    setResumeFileSize(undefined);
    setResumeUpdatedAt(undefined);
    setPhotoDataUrl("");
    setPhotoFileName(null);
    setSignatureDataUrl("");
    setSignatureMode("draw");
    setFaceVerification(null);
    setSubject("");
    setSender("");
    setEmailBody("");
    setResult(null);
    setResultMeta(undefined);
    setHistory([]);
    setIsSampleLoaded(false);
    setSaveToIndexedDb(true);
    setError(null);
    setToast(
      "All local browser data (sessionStorage, localStorage, IndexedDB) wiped."
    );
    setTimeout(() => setToast(null), 3500);
  };

  const handleRequireAiKey = (reason: string) => {
    setByokNotice(reason);
    setIsByokOpen(true);
  };

  const handleLoadSample = () => {
    setError(null);
    setResumeMode("text");
    setResumeFileName("alexander-chen-sample.txt");
    setResumeText(SAMPLE_RESUME);
    setSubject(SAMPLE_EMAIL_SUBJECT);
    setSender(SAMPLE_EMAIL_SENDER);
    setEmailBody(SAMPLE_EMAIL_BODY);
    setIsSampleLoaded(true);
    setResult(null);
    setActiveTab("analyst");
  };

  const handleClearAll = () => {
    setError(null);
    handleResumeUpdate("", null, undefined);
    handlePhotoChange("", null);
    handleSignatureChange("", "draw");
    handleFaceVerificationChange(null);
    setSubject("");
    setSender("");
    setEmailBody("");
    setIsSampleLoaded(false);
    setResult(null);
    setResultMeta(undefined);
  };

  const runSingleAnalysis = async (payload: {
    subject: string;
    sender: string;
    body: string;
  }) => {
    setError(null);
    setSubject(payload.subject);
    setSender(payload.sender);
    setEmailBody(payload.body);

    if (!resumeText.trim()) {
      setError(
        "Please upload or paste your resume in Panel 1 (or click Load Sample Data) before analyzing."
      );
      return;
    }

    const hasAiConfigured =
      aiConfig.provider === "ollama" || aiConfig.geminiKey.trim().length > 0;

    if (!hasAiConfigured) {
      if (isSampleLoaded || payload.sender.includes(".example")) {
        const demo = getSampleDemoAnalysis();
        setResult(demo);
        setResultMeta({ subject: payload.subject, sender: payload.sender });
        const updated = await saveAnalysisHistoryLocally(
          {
            id: `hist-demo-${Date.now()}`,
            createdAt: new Date().toISOString(),
            subject: payload.subject,
            sender: payload.sender,
            result: demo,
          },
          saveToIndexedDb
        );
        setHistory(updated);
        setToast(
          "Showing local sample demo verdict. Add your free Gemini key (or Local Ollama) for live AI analysis."
        );
        setTimeout(() => setToast(null), 5000);
        setTimeout(() => {
          resultsRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }, 100);
        return;
      }

      handleRequireAiKey(
        "Add your free Gemini API key from Google AI Studio (or switch to Local Ollama) to run analysis 100% from your browser."
      );
      return;
    }

    setIsAnalyzing(true);
    try {
      const analysis = await analyzeMessageClient(
        resumeText,
        payload.body,
        payload.subject,
        payload.sender,
        aiConfig
      );

      setResult(analysis);
      setResultMeta({
        subject: payload.subject.trim() || undefined,
        sender: payload.sender.trim() || undefined,
      });

      const updated = await saveAnalysisHistoryLocally(
        {
          id: `hist-${Date.now()}`,
          createdAt: new Date().toISOString(),
          subject:
            payload.subject.trim() ||
            analysis.detailed_breakdown.opportunity_topic ||
            "Analyzed Message",
          sender:
            payload.sender.trim() ||
            analysis.detailed_breakdown.sender_organization ||
            undefined,
          result: analysis,
        },
        saveToIndexedDb
      );
      setHistory(updated);

      setTimeout(() => {
        resultsRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 100);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "An unexpected error occurred.";
      if (msg === "GEMINI_KEY_MISSING") {
        handleRequireAiKey(
          "Please enter your Gemini API key to run analysis directly from your browser."
        );
      } else {
        setError(msg);
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleBatchAnalyze = async (
    items: Array<{ subject: string; sender: string; body: string }>
  ) => {
    if (items.length === 0) return;
    if (!resumeText.trim()) {
      setError(
        "Please upload or paste your resume in Panel 1 (or click Load Sample Data) before batch analyzing."
      );
      return;
    }
    for (const item of items) {
      await runSingleAnalysis(item);
    }
    setToast(
      `Completed analysis for ${items.length} opportunity email(s). Check Recent Local History on the left to switch between verdicts.`
    );
    setTimeout(() => setToast(null), 5000);
  };

  const handleAnalyze = async () => {
    setError(null);

    if (!resumeText.trim()) {
      setError(
        "Please upload a resume file (.pdf, .docx, .txt, .md) or paste your resume text first."
      );
      return;
    }

    if (!emailBody.trim()) {
      setError(
        "Please paste an incoming email / WhatsApp forward or drop an .eml / .txt file."
      );
      return;
    }

    if (emailBody.length > MAX_EMAIL_CHARS) {
      setError(
        `Message body exceeds the ${MAX_EMAIL_CHARS.toLocaleString()} character limit.`
      );
      return;
    }

    const hasAiConfigured =
      aiConfig.provider === "ollama" || aiConfig.geminiKey.trim().length > 0;

    if (!hasAiConfigured && isSampleLoaded) {
      const demo = getSampleDemoAnalysis();
      setResult(demo);
      setResultMeta({ subject: subject.trim(), sender: sender.trim() });
      const updated = await saveAnalysisHistoryLocally(
        {
          id: `hist-demo-${Date.now()}`,
          createdAt: new Date().toISOString(),
          subject: subject.trim() || "Sample Opportunity",
          sender: sender.trim() || "Meridian Labs",
          result: demo,
        },
        saveToIndexedDb
      );
      setHistory(updated);
      setToast(
        "Showing local sample demo output. Add your free Gemini key (or Local Ollama) to analyze your own emails."
      );
      setTimeout(() => setToast(null), 5000);
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 100);
      return;
    }

    if (!hasAiConfigured) {
      handleRequireAiKey(
        "Add your free Gemini API key from Google AI Studio (or switch to Local Ollama) to run analysis 100% from your browser."
      );
      return;
    }

    setIsAnalyzing(true);
    try {
      const analysis = await analyzeMessageClient(
        resumeText,
        emailBody,
        subject,
        sender,
        aiConfig
      );

      setResult(analysis);
      setResultMeta({
        subject: subject.trim() || undefined,
        sender: sender.trim() || undefined,
      });

      const updated = await saveAnalysisHistoryLocally(
        {
          id: `hist-${Date.now()}`,
          createdAt: new Date().toISOString(),
          subject: subject.trim() || analysis.detailed_breakdown.opportunity_topic || "Analyzed Message",
          sender: sender.trim() || analysis.detailed_breakdown.sender_organization || undefined,
          result: analysis,
        },
        saveToIndexedDb
      );
      setHistory(updated);

      setTimeout(() => {
        resultsRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 100);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "An unexpected error occurred.";
      if (msg === "GEMINI_KEY_MISSING") {
        handleRequireAiKey(
          "Please enter your Gemini API key to run analysis directly from your browser."
        );
      } else {
        setError(msg);
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    icon: typeof Mail;
  }> = [
    { id: "analyst", label: "Executive Email Analyst", icon: Mail },
    { id: "jobs", label: "Jobs, Tailoring & Gap Copilot", icon: Briefcase },
    { id: "roadmap", label: "Upskilling Roadmap", icon: Compass },
    { id: "receipts", label: "Receipts & Gmail Settings", icon: MailCheck },
    { id: "pricing", label: "Plans & Razorpay", icon: Crown },
  ];

  const engineLabel =
    aiConfig.provider === "ollama"
      ? `Local Ollama (${aiConfig.ollamaModel || "llama3.1"})`
      : aiConfig.geminiKey.trim()
        ? "100% Local Browser (BYOK)"
        : "Local Demo Mode";

  return (
    <>
      <Header
        provider={aiConfig.provider}
        hasCustomKey={aiConfig.geminiKey.trim().length > 0}
        ollamaModel={aiConfig.ollamaModel}
        plan={plan}
        onOpenByok={() => {
          setByokNotice(null);
          setIsByokOpen(true);
        }}
        onClearKey={handleClearKey}
        onOpenPricing={() => setIsPricingOpen(true)}
      />

      {isPricingOpen && (
        <PricingModal
          onClose={() => setIsPricingOpen(false)}
          currentPlan={plan}
          onSuccess={(newPlan) => {
            setPlan(newPlan);
            setIsPro(true);
            void refreshEntitlements();
          }}
        />
      )}

      {isByokOpen && (
        <ByokModal
          onClose={() => setIsByokOpen(false)}
          config={aiConfig}
          notice={byokNotice}
          onSaveConfig={handleSaveAiConfig}
          onClearKey={handleClearKey}
        />
      )}

      {drawerJob && (
        <TailorDrawer
          key={`${drawerJob.id}-${drawerMode}`}
          job={drawerJob}
          mode={drawerMode}
          isPro={isPro}
          photoVerified={Boolean(faceVerification?.verified)}
          photoDataUrl={photoDataUrl}
          signatureDataUrl={signatureDataUrl}
          resumeText={resumeText}
          aiConfig={aiConfig}
          onRequireAiKey={handleRequireAiKey}
          onOpenPricing={() => setIsPricingOpen(true)}
          onClose={() => setDrawerJob(null)}
          onProceedToReceipt={(company, role, summary) => {
            setDrawerJob(null);
            setReceiptPrefill({ company, role, summary });
            setActiveTab("receipts");
          }}
        />
      )}

      {/* 3-Zone Full-Landscape Desktop App Shell */}
      <div className="flex w-full flex-1">
        {/* Zone 1: Left Sidebar Rail */}
        <aside className="hidden w-[300px] shrink-0 flex-col justify-between border-r border-[#26262B] bg-[#08080A] p-5 lg:flex">
          <div className="space-y-6">
            <div>
              <p className="mb-2.5 px-2 text-xs font-semibold uppercase tracking-widest text-[#A1A1AA]">
                Workspace
              </p>
              <nav aria-label="MailVet Modules" className="space-y-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`flex w-full items-center gap-3 rounded-r-xl border-l-2 px-3.5 py-3 text-left text-[15px] font-semibold transition ${
                        active
                          ? "border-l-[#E5C158] bg-[#18181B] text-[#FAFAFA] shadow-[inset_0_0_12px_rgba(229,193,88,0.08)]"
                          : "border-l-transparent text-[#A1A1AA] hover:bg-[#141417] hover:text-[#FAFAFA]"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? "text-[#E5C158]" : "text-[#6B7280]"
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* My Local Vault Summary Card */}
            <LocalVaultSummary
              resumeText={resumeText}
              resumeFileName={resumeFileName}
              resumeUpdatedAt={resumeUpdatedAt}
              onRemoveResume={() => handleResumeUpdate("", null, undefined)}
              onFocusAnalyst={() => setActiveTab("analyst")}
              photoDataUrl={photoDataUrl}
              photoFileName={photoFileName}
              faceVerification={faceVerification}
              onRemovePhoto={() => {
                handlePhotoChange("", null);
                handleFaceVerificationChange(null);
              }}
              signatureDataUrl={signatureDataUrl}
              signatureMode={signatureMode}
              onRemoveSignature={() => handleSignatureChange("", "draw")}
              aiConfig={aiConfig}
              onOpenKeysGuide={() =>
                window.dispatchEvent(new Event("mailvet-open-keys-guide"))
              }
              historyCount={history.length}
              onOpenHistory={() => {
                document
                  .getElementById("local-history-section")
                  ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
              }}
            />

            {/* Recent Local History */}
            <div id="local-history-section">
              <p className="mb-2.5 flex items-center gap-1.5 px-2 text-xs font-semibold uppercase tracking-widest text-[#A1A1AA]">
                <Clock className="h-3.5 w-3.5" />
                Recent Local History
              </p>
              {history.length > 0 ? (
                <div className="space-y-2">
                  {history.slice(0, 5).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setResult(item.result);
                        setResultMeta({
                          subject: item.subject,
                          sender: item.sender,
                        });
                        setActiveTab("analyst");
                        setTimeout(() => {
                          resultsRef.current?.scrollIntoView({
                            behavior: "smooth",
                            block: "start",
                          });
                        }, 80);
                      }}
                      className="w-full rounded-xl border border-[#26262B] bg-[#0E0E10] px-3.5 py-2.5 text-left transition hover:border-[#E5C158]/35"
                    >
                      <p className="truncate text-sm font-medium text-[#FAFAFA]">
                        {item.subject || "Analyzed Message"}
                      </p>
                      <div className="mt-1 flex items-center justify-between text-xs text-[#A1A1AA]">
                        <span>
                          {item.result.eligibility_assessment.eligibility_status}
                        </span>
                        <span className="font-medium text-[#E5C158]">
                          {item.result.application_recommendation.verdict}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="px-2 text-sm text-[#A1A1AA]">
                  Analyzed emails appear here locally.
                </p>
              )}
            </div>
          </div>

          <div className="border-t border-[#26262B] pt-3 text-xs text-[#A1A1AA]">
            Stored only in browser memory.
          </div>
        </aside>

        {/* Zone 2: Center Main Workspace */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1440px]">
            {/* Compact Mobile & iPad Tab Bar + Vault Drawer Trigger */}
            <div className="mb-5 flex items-center gap-2 overflow-x-auto pb-1 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileVaultOpen(true)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#E5C158]/45 bg-[#141417] px-3 py-2 text-xs font-semibold text-[#E5C158] transition hover:border-[#E5C158]"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                My Vault
              </button>
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      active
                        ? "border-[#E5C158]/50 bg-[#18181B] text-[#FAFAFA]"
                        : "border-[#26262B] bg-[#0E0E10] text-[#A1A1AA]"
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 ${
                        active ? "text-[#E5C158]" : ""
                      }`}
                    />
                    {item.label}
                  </button>
                );
              })}
            </div>

            {toast && (
              <div className="mb-5 rounded-xl border border-[#E5C158]/40 bg-[#141417] px-4 py-2.5 text-xs text-[#F3D77A]">
                {toast}
              </div>
            )}

            {/* Compact Executive Hero + Workspace Toolbar */}
            <section className="relative mb-6 overflow-hidden rounded-2xl border border-[#26262B] bg-[#0E0E10] px-4 py-4 shadow-xl shadow-black/40 sm:px-6 sm:py-5">
              <span
                aria-hidden="true"
                className="gold-sparkle pointer-events-none absolute right-16 top-4 h-1.5 w-1.5 rounded-full bg-[#F3D77A]"
              />
              <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
                <div className="min-w-0">
                  <h1 className="text-2xl font-bold tracking-tight text-[#FAFAFA] sm:text-3xl lg:text-[34px] lg:leading-tight">
                    Turn Every Career Email &amp; Job Listing Into an{" "}
                    <span className="bg-gradient-to-r from-[#F3D77A] via-[#E5C158] to-[#B08420] bg-clip-text text-transparent">
                      Objective Decision
                    </span>
                  </h1>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#A1A1AA] sm:text-base">
                    100% browser-side parsing &amp; direct Gemini / Ollama
                    inference—zero resumes or emails ever touch our server.
                  </p>
                </div>

                {/* Workspace Toolbar Header */}
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    disabled={isAnalyzing}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#26262B] bg-[#16161A] px-4 py-2.5 text-sm font-medium text-[#FAFAFA] transition hover:border-[#3F3F46] disabled:opacity-50"
                  >
                    <FlaskConical className="h-4 w-4 text-[#E5C158]" />
                    Load Sample Data
                  </button>

                  <button
                    type="button"
                    onClick={handleClearAll}
                    disabled={isAnalyzing}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#26262B] bg-[#16161A] px-4 py-2.5 text-sm font-medium text-[#FAFAFA] transition hover:border-[#3F3F46] disabled:opacity-50"
                  >
                    <Eraser className="h-4 w-4 text-[#A1A1AA]" />
                    Clear All
                  </button>

                  <button
                    type="button"
                    onClick={() => setMobileVaultOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5C158]/40 bg-[#16161A] px-3.5 py-2.5 text-sm font-medium text-[#E5C158] transition hover:border-[#E5C158] xl:hidden"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span className="hidden sm:inline">Vault &amp; Deadlines</span>
                    <span className="sm:hidden">Vault</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRightRailOpen((prev) => !prev)}
                    title={
                      rightRailOpen
                        ? "Collapse Intelligence Rail"
                        : "Expand Intelligence Rail"
                    }
                    className="hidden items-center gap-1.5 rounded-xl border border-[#26262B] bg-[#16161A] px-3 py-2 text-xs font-medium text-[#A1A1AA] transition hover:border-[#3F3F46] hover:text-[#FAFAFA] xl:inline-flex"
                  >
                    {rightRailOpen ? (
                      <PanelRightClose className="h-3.5 w-3.5 text-[#E5C158]" />
                    ) : (
                      <PanelRightOpen className="h-3.5 w-3.5 text-[#E5C158]" />
                    )}
                  </button>
                </div>
              </div>
            </section>

            {/* Tab 1: Executive Email Analyst */}
            {activeTab === "analyst" && (
              <>
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <ResumePanel
                    mode={resumeMode}
                    onModeChange={(nextMode) => {
                      setResumeMode(nextMode);
                      setError(null);
                    }}
                    resumeFileName={resumeFileName}
                    onParsedResume={handleResumeUpdate}
                    resumeText={resumeText}
                    onTextChange={(t) => handleResumeUpdate(t, resumeFileName)}
                    saveToIndexedDb={saveToIndexedDb}
                    onToggleIndexedDb={handleToggleIndexedDb}
                    onError={setError}
                  />

                  <EmailPanel
                    subject={subject}
                    onSubjectChange={setSubject}
                    sender={sender}
                    onSenderChange={setSender}
                    emailBody={emailBody}
                    onEmailBodyChange={(val) => {
                      setEmailBody(val);
                      setIsSampleLoaded(false);
                    }}
                    aiConfig={aiConfig}
                    isAnalyzing={isAnalyzing}
                    onAnalyzeEmailItem={runSingleAnalysis}
                    onBatchAnalyze={handleBatchAnalyze}
                    onError={setError}
                  />
                </div>

                {/* Matching Two-Column Row: Panel 3 (Photo & Webcam) & Panel 4 (Signature) */}
                <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
                  <PhotoVerifyPanel
                    photoDataUrl={photoDataUrl}
                    onPhotoChange={handlePhotoChange}
                    verification={faceVerification}
                    onVerificationChange={handleFaceVerificationChange}
                  />
                  <SignaturePanel
                    signatureDataUrl={signatureDataUrl}
                    onSignatureChange={handleSignatureChange}
                  />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-950/30 px-4 py-3 text-xs text-rose-200"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="mt-7 flex justify-center">
                  <button
                    type="button"
                    onClick={handleAnalyze}
                    disabled={isAnalyzing}
                    className="btn-gold-shimmer inline-flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-8 py-3.5 text-base font-semibold text-[#09090B] shadow-[0_0_24px_rgba(212,175,55,0.28)] transition hover:shadow-[0_0_32px_rgba(212,175,55,0.4)] focus:outline-none focus:ring-2 focus:ring-[#E5C158]/60 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                  >
                    {isAnalyzing ? (
                      <>
                        <span className="relative flex h-6 w-6 items-center justify-center">
                          <span className="absolute inset-0 animate-ping rounded-full bg-[#09090B]/30" />
                          <Image
                            src="/logo.png"
                            alt=""
                            width={24}
                            height={24}
                            className="relative h-6 w-6 rounded-md border border-[#09090B]/40 object-cover"
                          />
                        </span>
                        Analyzing Email Locally...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Analyze Email &amp; Evaluate Fit
                      </>
                    )}
                  </button>
                </div>

                {result && (
                  <div ref={resultsRef}>
                    <ResultsView result={result} meta={resultMeta} />
                  </div>
                )}
              </>
            )}

            {/* Tab 2 & 3: Resume-Matched Jobs, Gap-Year Copilot & Tailor Drawer */}
            {activeTab === "jobs" && (
              <JobsMatchTab
                resumeText={resumeText}
                aiConfig={aiConfig}
                onRequireAiKey={handleRequireAiKey}
                onOpenTailor={(job, mode) => {
                  setDrawerJob(job);
                  setDrawerMode(mode);
                }}
              />
            )}

            {/* Tab 4: Proof-of-Submission Receipts & Gmail Folder Settings */}
            {activeTab === "receipts" && (
              <ReceiptsSettingsTab
                key={`${receiptPrefill.company}-${receiptPrefill.role}`}
                isPro={isPro}
                onOpenPricing={() => setIsPricingOpen(true)}
                initialCompany={receiptPrefill.company}
                initialRole={receiptPrefill.role}
                initialSummary={receiptPrefill.summary}
              />
            )}

            {/* Tab 3: Built-in Upskilling Roadmap & Progress Tracker */}
            {activeTab === "roadmap" && (
              <RoadmapTrackerTab
                resumeText={resumeText}
                aiConfig={aiConfig}
                suggestedRole={
                  result?.detailed_breakdown.opportunity_topic ?? ""
                }
                suggestedSkills={
                  result?.eligibility_assessment.missing_qualifications ?? []
                }
                onRequireAiKey={handleRequireAiKey}
              />
            )}

            {/* Tab 5: Integrated Plans & Razorpay Checkout */}
            {activeTab === "pricing" && (
              <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-6 sm:p-8">
                <div className="mb-6 text-center">
                  <h2 className="text-xl font-bold text-[#FAFAFA] sm:text-2xl">
                    Student-Friendly Plans &amp; Instant UPI Unlock
                  </h2>
                  <p className="mt-1.5 text-sm text-[#A1A1AA]">
                    Start free with BYOK or Local Ollama, or unlock Pro ATS
                    tailoring, auto-apply queue, and receipts.
                  </p>
                </div>
                <PricingView
                  currentPlan={plan}
                  onSuccess={(newPlan) => {
                    setPlan(newPlan);
                    setIsPro(true);
                    void refreshEntitlements();
                  }}
                />
              </section>
            )}
          </div>
        </main>

        {/* Zone 3: Right Context & Intelligence Rail */}
        {rightRailOpen && (
          <aside className="hidden w-[360px] shrink-0 flex-col gap-5 border-l border-[#26262B] bg-[#08080A] p-5 xl:flex">
            {/* Live Grounding & Engine Card */}
            <div className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-base sm:text-lg font-semibold text-[#FAFAFA]">
                  <ShieldCheck className="h-5 w-5 text-[#E5C158]" />
                  Live Grounding
                </span>
                <span className="rounded-full border border-[#26262B] bg-[#141417] px-3 py-0.5 text-xs font-medium text-[#E5C158]">
                  Active
                </span>
              </div>

              <dl className="mt-4 space-y-2.5 text-sm sm:text-[15px]">
                <div className="flex items-center justify-between">
                  <dt className="text-[#A1A1AA]">Execution</dt>
                  <dd className="font-medium text-[#FAFAFA]">{engineLabel}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#A1A1AA]">Scam Shield</dt>
                  <dd className="font-medium text-emerald-300">
                    {result ? `${result.scam_risk} Risk` : "Armed"}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#A1A1AA]">Server PII</dt>
                  <dd className="font-medium text-[#FAFAFA]">0 Bytes Sent</dd>
                </div>
              </dl>

              <button
                type="button"
                onClick={() => void handleWipeAllData()}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#26262B] bg-[#16161A] py-2.5 text-sm font-medium text-[#D4D4D8] transition hover:border-rose-500/40 hover:text-rose-300"
              >
                <Trash2 className="h-4 w-4" />
                Wipe Local Data
              </button>
            </div>

            {/* Extracted Deadlines & OA Tracker */}
            <div className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5">
              <div className="flex items-center gap-2 text-base sm:text-lg font-semibold text-[#FAFAFA]">
                <CalendarPlus className="h-5 w-5 text-[#E5C158]" />
                Extracted Deadlines
              </div>
              {trackedDeadlines.length > 0 ? (
                <div className="mt-3.5 space-y-3">
                  {trackedDeadlines.map((dl) => (
                    <div
                      key={dl.id}
                      className="rounded-xl border border-[#26262B] bg-[#141417] p-3.5"
                    >
                      <p className="line-clamp-2 text-sm font-medium text-[#FAFAFA]">
                        {dl.title}
                      </p>
                      <p className="mt-1 font-mono text-xs text-[#E5C158]">
                        {dl.dateIso}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          downloadIcsFile({
                            title: dl.title,
                            dateIso: dl.dateIso,
                            description: dl.description,
                          })
                        }
                        className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#26262B] bg-[#16161A] py-2 text-sm font-medium text-[#FAFAFA] transition hover:border-[#E5C158]/40"
                      >
                        <CalendarPlus className="h-4 w-4 text-[#E5C158]" />
                        Add to Calendar (.ics)
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2.5 text-sm sm:text-[15px] leading-relaxed text-[#A1A1AA]">
                  Deadlines, OA windows, and interview dates detected from your
                  analyses appear here for 1-click `.ics` export.
                </p>
              )}
            </div>

            {/* Gap-Year & Roadmap Quick Card */}
            <div className="rounded-2xl border border-[#E5C158]/35 bg-[#0E0E10] p-5">
              <div className="flex items-center gap-2 text-base sm:text-lg font-semibold text-[#FAFAFA]">
                <Compass className="h-5 w-5 text-[#E5C158]" />
                Gap-Year &amp; Roadmap
              </div>
              <p className="mt-2.5 text-sm sm:text-[15px] leading-relaxed text-[#A1A1AA]">
                {result?.eligibility_assessment.missing_qualifications?.length
                  ? `Turn your ${result.eligibility_assessment.missing_qualifications.length} missing JD requirements into a structured learning & project roadmap.`
                  : resumeQuickStats?.likelyGap
                    ? `Detected graduation ${resumeQuickStats.latestYear} with no active role. Prioritize skill-first roles and ship verifiable proof-of-work.`
                    : "Turn missing JD requirements into a structured learning & project roadmap."}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("roadmap")}
                className="btn-gold-shimmer mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-3.5 py-2.5 text-sm font-semibold text-[#09090B] transition"
              >
                <Compass className="h-4 w-4" />
                Open Built-in Roadmap
              </button>
              <a
                href="https://ai-roadmapper.vercel.app"
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleOpenRoadmapperClick}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#26262B] bg-[#141417] px-3.5 py-2 text-xs font-medium text-[#A1A1AA] transition hover:border-[#E5C158]/40 hover:text-[#E5C158]"
              >
                {openingRoadmapper ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Opening ai-roadmapper...
                  </>
                ) : (
                  <>
                    <Rocket className="h-4 w-4" />
                    Open ai-roadmapper
                    <ExternalLink className="h-4 w-4" />
                  </>
                )}
              </a>
            </div>
          </aside>
        )}
      </div>

      {/* Mobile & iPad Slide-Over Vault + Deadlines Drawer */}
      {mobileVaultOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm xl:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Local Vault and Deadlines"
        >
          <div className="flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-[#26262B] bg-[#08080A] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#26262B] pb-3.5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#E5C158]" />
                <h2 className="text-base font-semibold text-[#FAFAFA]">
                  Local Vault &amp; Deadlines
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setMobileVaultOpen(false)}
                aria-label="Close vault drawer"
                className="rounded-lg border border-[#26262B] bg-[#141417] p-1.5 text-[#A1A1AA] hover:text-[#FAFAFA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5">
              <LocalVaultSummary
                resumeText={resumeText}
                resumeFileName={resumeFileName}
                resumeUpdatedAt={resumeUpdatedAt}
                onRemoveResume={() => handleResumeUpdate("", null, undefined)}
                onFocusAnalyst={() => {
                  setActiveTab("analyst");
                  setMobileVaultOpen(false);
                }}
                photoDataUrl={photoDataUrl}
                photoFileName={photoFileName}
                faceVerification={faceVerification}
                onRemovePhoto={() => {
                  handlePhotoChange("", null);
                  handleFaceVerificationChange(null);
                }}
                signatureDataUrl={signatureDataUrl}
                signatureMode={signatureMode}
                onRemoveSignature={() => handleSignatureChange("", "draw")}
                aiConfig={aiConfig}
                onOpenKeysGuide={() => {
                  setMobileVaultOpen(false);
                  window.dispatchEvent(new Event("mailvet-open-keys-guide"));
                }}
                historyCount={history.length}
                onOpenHistory={() => {
                  document
                    .getElementById("mobile-history-section")
                    ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                }}
              />

              {/* Live Grounding & Engine Card */}
              <div className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#FAFAFA]">
                    <ShieldCheck className="h-4 w-4 text-[#E5C158]" />
                    Live Grounding
                  </span>
                  <span className="rounded-full border border-[#26262B] bg-[#141417] px-2.5 py-0.5 text-xs font-medium text-[#E5C158]">
                    Active
                  </span>
                </div>
                <dl className="mt-3 space-y-2 text-xs sm:text-sm">
                  <div className="flex items-center justify-between">
                    <dt className="text-[#A1A1AA]">Execution</dt>
                    <dd className="font-medium text-[#FAFAFA]">{engineLabel}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[#A1A1AA]">Scam Shield</dt>
                    <dd className="font-medium text-emerald-300">
                      {result ? `${result.scam_risk} Risk` : "Armed"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[#A1A1AA]">Server PII</dt>
                    <dd className="font-medium text-[#FAFAFA]">0 Bytes Sent</dd>
                  </div>
                </dl>
                <button
                  type="button"
                  onClick={() => {
                    void handleWipeAllData();
                    setMobileVaultOpen(false);
                  }}
                  className="mt-3.5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#26262B] bg-[#16161A] py-2 text-xs sm:text-sm font-medium text-[#D4D4D8] transition hover:border-rose-500/40 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Wipe Local Data
                </button>
              </div>

              {/* Extracted Deadlines */}
              <div className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#FAFAFA]">
                  <CalendarPlus className="h-4 w-4 text-[#E5C158]" />
                  Extracted Deadlines
                </div>
                {trackedDeadlines.length > 0 ? (
                  <div className="mt-3 space-y-2.5">
                    {trackedDeadlines.map((dl) => (
                      <div
                        key={dl.id}
                        className="rounded-xl border border-[#26262B] bg-[#141417] p-3"
                      >
                        <p className="line-clamp-2 text-xs font-medium text-[#FAFAFA]">
                          {dl.title}
                        </p>
                        <p className="mt-1 font-mono text-xs text-[#E5C158]">
                          {dl.dateIso}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            downloadIcsFile({
                              title: dl.title,
                              dateIso: dl.dateIso,
                              description: dl.description,
                            })
                          }
                          className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#26262B] bg-[#16161A] py-1.5 text-xs font-medium text-[#FAFAFA]"
                        >
                          <CalendarPlus className="h-3.5 w-3.5 text-[#E5C158]" />
                          Add to Calendar (.ics)
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-[#A1A1AA]">
                    Deadlines detected from your analyses appear here.
                  </p>
                )}
              </div>

              {/* Gap-Year & Roadmap Quick Card */}
              <div className="rounded-2xl border border-[#E5C158]/35 bg-[#0E0E10] p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#FAFAFA]">
                  <Compass className="h-4 w-4 text-[#E5C158]" />
                  Gap-Year &amp; Roadmap
                </div>
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#A1A1AA]">
                  {resumeQuickStats?.likelyGap
                    ? `Detected graduation ${resumeQuickStats.latestYear} with no active role. Prioritize skill-first roles and ship verifiable proof-of-work.`
                    : "Turn missing JD requirements into a structured learning & project roadmap."}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("roadmap");
                    setMobileVaultOpen(false);
                  }}
                  className="btn-gold-shimmer mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-3 py-2 text-xs sm:text-sm font-semibold text-[#09090B] transition"
                >
                  <Compass className="h-4 w-4" />
                  Open Built-in Roadmap
                </button>
                <a
                  href="https://ai-roadmapper.vercel.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleOpenRoadmapperClick}
                  className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#26262B] bg-[#141417] px-3 py-2 text-xs font-medium text-[#A1A1AA] transition hover:border-[#E5C158]/40 hover:text-[#E5C158]"
                >
                  {openingRoadmapper ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Opening ai-roadmapper...
                    </>
                  ) : (
                    <>
                      <Rocket className="h-4 w-4" />
                      Open ai-roadmapper
                      <ExternalLink className="h-3.5 w-3.5" />
                    </>
                  )}
                </a>
              </div>

              {/* Recent History */}
              <div id="mobile-history-section">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#A1A1AA]">
                  <Clock className="h-3.5 w-3.5" />
                  Recent Local History
                </p>
                {history.length > 0 ? (
                  <div className="space-y-2">
                    {history.slice(0, 5).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setResult(item.result);
                          setResultMeta({
                            subject: item.subject,
                            sender: item.sender,
                          });
                          setActiveTab("analyst");
                          setMobileVaultOpen(false);
                          setTimeout(() => {
                            resultsRef.current?.scrollIntoView({
                              behavior: "smooth",
                              block: "start",
                            });
                          }, 80);
                        }}
                        className="w-full rounded-xl border border-[#26262B] bg-[#0E0E10] px-3.5 py-2.5 text-left"
                      >
                        <p className="truncate text-sm font-medium text-[#FAFAFA]">
                          {item.subject || "Analyzed Message"}
                        </p>
                        <div className="mt-1 flex items-center justify-between text-xs text-[#A1A1AA]">
                          <span>
                            {item.result.eligibility_assessment.eligibility_status}
                          </span>
                          <span className="font-medium text-[#E5C158]">
                            {item.result.application_recommendation.verdict}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#A1A1AA]">
                    Analyzed emails appear here locally.
                  </p>
                )}
              </div>

              {/* Wipe Local Data */}
              <button
                type="button"
                onClick={() => {
                  void handleWipeAllData();
                  setMobileVaultOpen(false);
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#26262B] bg-[#16161A] py-2.5 text-sm font-medium text-[#D4D4D8] transition hover:border-rose-500/40 hover:text-rose-300"
              >
                <Trash2 className="h-4 w-4" />
                Wipe All Local Data
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
