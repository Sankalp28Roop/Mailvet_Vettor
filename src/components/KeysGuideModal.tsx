"use client";

import {
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  ExternalLink,
  KeyRound,
  Mail,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useAppLanguage } from "@/components/LanguageProvider";
import {
  AI_CONFIG_CHANGED_EVENT,
  clearAllSavedKeys,
  DEFAULT_AI_CONFIG,
  loadAiConfig,
  saveAiConfig,
  type LocalAiConfig,
} from "@/lib/local-vault";

type AccordionId = "gemini" | "ollama" | "jsearch" | "google";

export function KeysGuideModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [openSection, setOpenSection] = useState<AccordionId | null>("gemini");
  const [config, setConfig] = useState<LocalAiConfig>(DEFAULT_AI_CONFIG);

  const [geminiDraft, setGeminiDraft] = useState("");
  const [ollamaUrlDraft, setOllamaUrlDraft] = useState("http://localhost:11434");
  const [ollamaModelDraft, setOllamaModelDraft] = useState("llama3.1");
  const [jsearchDraft, setJsearchDraft] = useState("");
  const [googleClientDraft, setGoogleClientDraft] = useState("");
  const [savedTag, setSavedTag] = useState<string | null>(null);
  const [origin, setOrigin] = useState("http://localhost:3000");
  const { t } = useAppLanguage();

  const syncFromVault = () => {
    const loaded = loadAiConfig();
    setConfig(loaded);
    setGeminiDraft(loaded.geminiKey);
    setOllamaUrlDraft(loaded.ollamaUrl || "http://localhost:11434");
    setOllamaModelDraft(loaded.ollamaModel || "llama3.1");
    setJsearchDraft(loaded.jsearchKey || "");
    setGoogleClientDraft(loaded.googleClientId || "");
  };

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      syncFromVault();
      if (typeof window !== "undefined") {
        setOrigin(window.location.origin);
      }
    });

    const handleSync = () => syncFromVault();
    const handleOpen = () => setIsOpen(true);
    window.addEventListener(AI_CONFIG_CHANGED_EVENT, handleSync);
    window.addEventListener("mailvet-open-keys-guide", handleOpen);
    return () => {
      active = false;
      window.removeEventListener(AI_CONFIG_CHANGED_EVENT, handleSync);
      window.removeEventListener("mailvet-open-keys-guide", handleOpen);
    };
  }, []);

  const flashSaved = (label: string) => {
    setSavedTag(label);
    setTimeout(() => setSavedTag(null), 1800);
  };

  const updateConfig = (patch: Partial<LocalAiConfig>, label: string) => {
    const next: LocalAiConfig = { ...loadAiConfig(), ...patch };
    saveAiConfig(next);
    setConfig(next);
    flashSaved(label);
  };

  const handleClearAll = () => {
    const cleared = clearAllSavedKeys();
    setConfig(cleared);
    setGeminiDraft("");
    setJsearchDraft("");
    setGoogleClientDraft("");
    flashSaved("cleared");
  };

  const isGeminiConfigured =
    config.provider === "ollama" || config.geminiKey.trim().length > 0;

  return (
    <>
      {/* Floating Bottom-Left Trigger Button */}
      <button
        type="button"
        onClick={() => {
          syncFromVault();
          setIsOpen(true);
        }}
        className="fixed bottom-3.5 left-3.5 z-40 inline-flex items-center gap-2 rounded-full border border-[#E5C158]/40 bg-[#0E0E10]/95 px-3 py-2 text-xs font-semibold text-[#FAFAFA] shadow-lg shadow-black/60 backdrop-blur-md transition hover:border-[#E5C158] sm:bottom-5 sm:left-5 sm:gap-2.5 sm:px-4 sm:py-2.5 sm:text-sm"
      >
        <span aria-hidden="true">🔑</span>
        <span className="sm:hidden">{t.keysGuide.buttonShort}</span>
        <span className="hidden sm:inline">{t.keysGuide.buttonFull}</span>
        <span
          className={`h-2.5 w-2.5 rounded-full ${
            isGeminiConfigured
              ? "bg-emerald-400"
              : "animate-pulse bg-[#E5C158]"
          }`}
          title={
            isGeminiConfigured
              ? "AI key / Ollama configured"
              : "No Gemini API key set yet"
          }
        />
      </button>

      {/* Centered Scrollable Modal */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="keys-guide-title"
        >
          <div className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#26262B] bg-[#0E0E10] shadow-2xl shadow-black/80">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[#26262B] px-4 py-4 sm:gap-4 sm:px-8 sm:py-5">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#26262B] bg-[#141417] text-[#E5C158]">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h2
                    id="keys-guide-title"
                    className="text-lg sm:text-xl font-semibold text-[#FAFAFA]"
                  >
                    BYOK Keys &amp; Privacy Setup Guide
                  </h2>
                  <p className="text-sm text-[#A1A1AA]">
                    Claim your own free keys in ~60 seconds — saved only in
                    your browser
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close guide"
                className="rounded-lg p-1.5 text-[#A1A1AA] transition hover:bg-[#18181B] hover:text-[#FAFAFA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 space-y-4 overflow-y-auto px-7 py-6 sm:px-8">
              {/* Top Disclaimer Banner */}
              <div className="flex items-start gap-3 rounded-xl border border-[#E5C158]/35 bg-[#141417] p-4 sm:p-5 text-sm leading-relaxed text-[#D4D4D8]">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#E5C158]" />
                <p>
                  <strong className="text-[#FAFAFA]">
                    Zero-Server Privacy Disclaimer:
                  </strong>{" "}
                  MailVet stores zero personal API keys on its backend. To keep
                  your resume, emails, and credentials 100% private on your own
                  laptop, enter your own free keys below—they stay strictly
                  inside your browser.
                </p>
              </div>

              {/* 1. Google Gemini API Key */}
              <div className="rounded-xl border border-[#26262B] bg-[#141417]">
                <button
                  type="button"
                  onClick={() =>
                    setOpenSection(openSection === "gemini" ? null : "gemini")
                  }
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
                >
                  <div className="flex items-center gap-2.5">
                    <KeyRound className="h-4 w-4 text-[#E5C158]" />
                    <span className="text-sm sm:text-[15px] font-semibold text-[#FAFAFA]">
                      1. Google Gemini API Key (Required for AI — Free)
                    </span>
                    {config.geminiKey && (
                      <span className="rounded-full border border-emerald-500/35 bg-emerald-950/40 px-2 py-0.5 text-xs text-emerald-300">
                        Saved
                      </span>
                    )}
                  </div>
                  {openSection === "gemini" ? (
                    <ChevronUp className="h-4 w-4 text-[#A1A1AA]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-[#A1A1AA]" />
                  )}
                </button>

                {openSection === "gemini" && (
                  <div className="space-y-3 border-t border-[#26262B] px-4 py-4 text-sm text-[#A1A1AA]">
                    <ol className="list-decimal space-y-1 pl-5 text-xs sm:text-sm text-[#D4D4D8]">
                      <li>
                        Open{" "}
                        <a
                          href="https://aistudio.google.com/apikey"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#E5C158] underline"
                        >
                          Google AI Studio
                          <ExternalLink className="h-3 w-3" />
                        </a>{" "}
                        and sign in with Google.
                      </li>
                      <li>
                        Click <strong>Create API Key</strong> and copy it.
                      </li>
                      <li>
                        Paste below (stored in browser{" "}
                        <code className="font-mono text-[#FAFAFA]">
                          sessionStorage
                        </code>{" "}
                        only).
                      </li>
                    </ol>

                    <div className="flex flex-wrap gap-2">
                      <input
                        type="password"
                        value={geminiDraft}
                        onChange={(e) => setGeminiDraft(e.target.value)}
                        placeholder="AIzaSy..."
                        className="min-w-[200px] flex-1 rounded-xl border border-[#2A2A30] bg-[#0E0E10] px-3.5 py-2 font-mono text-xs sm:text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateConfig(
                            { provider: "gemini", geminiKey: geminiDraft.trim() },
                            "gemini"
                          )
                        }
                        className="btn-gold-shimmer rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-4 py-2 text-xs sm:text-sm font-semibold text-[#09090B]"
                      >
                        {savedTag === "gemini" ? "Saved!" : "Save"}
                      </button>
                      {config.geminiKey && (
                        <button
                          type="button"
                          onClick={() => {
                            setGeminiDraft("");
                            updateConfig({ geminiKey: "" }, "gemini-cleared");
                          }}
                          className="rounded-xl border border-[#26262B] bg-[#16161A] px-3 py-2 text-xs sm:text-sm text-[#A1A1AA] hover:text-rose-300"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Local Ollama */}
              <div className="rounded-xl border border-[#26262B] bg-[#141417]">
                <button
                  type="button"
                  onClick={() =>
                    setOpenSection(openSection === "ollama" ? null : "ollama")
                  }
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
                >
                  <div className="flex items-center gap-2.5">
                    <Cpu className="h-4 w-4 text-[#E5C158]" />
                    <span className="text-sm sm:text-[15px] font-semibold text-[#FAFAFA]">
                      2. Local Ollama (100% Offline — Zero API Key Needed)
                    </span>
                    {config.provider === "ollama" && (
                      <span className="rounded-full border border-emerald-500/35 bg-emerald-950/40 px-2 py-0.5 text-xs text-emerald-300">
                        Active
                      </span>
                    )}
                  </div>
                  {openSection === "ollama" ? (
                    <ChevronUp className="h-4 w-4 text-[#A1A1AA]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-[#A1A1AA]" />
                  )}
                </button>

                {openSection === "ollama" && (
                  <div className="space-y-3 border-t border-[#26262B] px-4 py-4 text-sm text-[#A1A1AA]">
                    <ol className="list-decimal space-y-1 pl-5 text-xs sm:text-sm text-[#D4D4D8]">
                      <li>
                        Install{" "}
                        <a
                          href="https://ollama.com"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#E5C158] underline"
                        >
                          Ollama
                          <ExternalLink className="h-3 w-3" />
                        </a>{" "}
                        on your laptop.
                      </li>
                      <li>
                        Run{" "}
                        <code className="font-mono text-[#FAFAFA]">
                          OLLAMA_ORIGINS=&quot;*&quot; ollama run llama3.1
                        </code>
                      </li>
                      <li>Click Enable Ollama Mode below.</li>
                    </ol>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="url"
                        value={ollamaUrlDraft}
                        onChange={(e) => setOllamaUrlDraft(e.target.value)}
                        placeholder="http://localhost:11434"
                        className="rounded-xl border border-[#2A2A30] bg-[#0E0E10] px-3 py-2 font-mono text-xs sm:text-sm text-[#FAFAFA]"
                      />
                      <input
                        type="text"
                        value={ollamaModelDraft}
                        onChange={(e) => setOllamaModelDraft(e.target.value)}
                        placeholder="llama3.1"
                        className="rounded-xl border border-[#2A2A30] bg-[#0E0E10] px-3 py-2 font-mono text-xs sm:text-sm text-[#FAFAFA]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateConfig(
                          {
                            provider: "ollama",
                            ollamaUrl: ollamaUrlDraft.trim(),
                            ollamaModel: ollamaModelDraft.trim(),
                          },
                          "ollama"
                        )
                      }
                      className="rounded-xl border border-[#E5C158]/40 bg-[#18181B] px-4 py-2 text-xs sm:text-sm font-semibold text-[#E5C158] hover:border-[#E5C158]"
                    >
                      {savedTag === "ollama"
                        ? "Ollama Enabled!"
                        : "Enable Local Ollama Mode"}
                    </button>
                  </div>
                )}
              </div>

              {/* 3. RapidAPI JSearch Key */}
              <div className="rounded-xl border border-[#26262B] bg-[#141417]">
                <button
                  type="button"
                  onClick={() =>
                    setOpenSection(openSection === "jsearch" ? null : "jsearch")
                  }
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
                >
                  <div className="flex items-center gap-2.5">
                    <Briefcase className="h-4 w-4 text-[#E5C158]" />
                    <span className="text-sm sm:text-[15px] font-semibold text-[#FAFAFA]">
                      3. RapidAPI JSearch Key (Optional — Extra Job Portals)
                    </span>
                    {config.jsearchKey && (
                      <span className="rounded-full border border-emerald-500/35 bg-emerald-950/40 px-2 py-0.5 text-xs text-emerald-300">
                        Saved
                      </span>
                    )}
                  </div>
                  {openSection === "jsearch" ? (
                    <ChevronUp className="h-4 w-4 text-[#A1A1AA]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-[#A1A1AA]" />
                  )}
                </button>

                {openSection === "jsearch" && (
                  <div className="space-y-3 border-t border-[#26262B] px-4 py-4 text-sm text-[#A1A1AA]">
                    <ol className="list-decimal space-y-1 pl-5 text-xs sm:text-sm text-[#D4D4D8]">
                      <li>
                        Open{" "}
                        <a
                          href="https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#E5C158] underline"
                        >
                          RapidAPI JSearch
                          <ExternalLink className="h-3 w-3" />
                        </a>{" "}
                        and create a free account.
                      </li>
                      <li>Subscribe to the Basic (₹0/month) plan.</li>
                      <li>
                        Copy <code className="font-mono">X-RapidAPI-Key</code>{" "}
                        (if blank, MailVet uses free Remotive &amp; Arbeitnow
                        feeds).
                      </li>
                    </ol>

                    <div className="flex flex-wrap gap-2">
                      <input
                        type="password"
                        value={jsearchDraft}
                        onChange={(e) => setJsearchDraft(e.target.value)}
                        placeholder="Optional RapidAPI JSearch Key..."
                        className="min-w-[200px] flex-1 rounded-xl border border-[#2A2A30] bg-[#0E0E10] px-3.5 py-2 font-mono text-xs sm:text-sm text-[#FAFAFA] placeholder:text-[#71717A]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateConfig(
                            { jsearchKey: jsearchDraft.trim() },
                            "jsearch"
                          )
                        }
                        className="rounded-xl border border-[#E5C158]/40 bg-[#18181B] px-4 py-2 text-xs sm:text-sm font-semibold text-[#E5C158]"
                      >
                        {savedTag === "jsearch" ? "Saved!" : "Save"}
                      </button>
                      {config.jsearchKey && (
                        <button
                          type="button"
                          onClick={() => {
                            setJsearchDraft("");
                            updateConfig({ jsearchKey: "" }, "jsearch-cleared");
                          }}
                          className="rounded-xl border border-[#26262B] bg-[#16161A] px-3 py-2 text-xs sm:text-sm text-[#A1A1AA] hover:text-rose-300"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 4. Google OAuth Client ID */}
              <div className="rounded-xl border border-[#26262B] bg-[#141417]">
                <button
                  type="button"
                  onClick={() =>
                    setOpenSection(openSection === "google" ? null : "google")
                  }
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
                >
                  <div className="flex items-center gap-2.5">
                    <Mail className="h-4 w-4 text-[#E5C158]" />
                    <span className="text-sm sm:text-[15px] font-semibold text-[#FAFAFA]">
                      4. Google OAuth Client ID (Optional — Gmail Auto-Scan)
                    </span>
                    {config.googleClientId && (
                      <span className="rounded-full border border-emerald-500/35 bg-emerald-950/40 px-2 py-0.5 text-xs text-emerald-300">
                        Saved
                      </span>
                    )}
                  </div>
                  {openSection === "google" ? (
                    <ChevronUp className="h-4 w-4 text-[#A1A1AA]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-[#A1A1AA]" />
                  )}
                </button>

                {openSection === "google" && (
                  <div className="space-y-3 border-t border-[#26262B] px-4 py-4 text-sm text-[#A1A1AA]">
                    <ol className="list-decimal space-y-1 pl-5 text-xs sm:text-sm text-[#D4D4D8]">
                      <li>
                        Open{" "}
                        <a
                          href="https://console.cloud.google.com/apis/credentials"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#E5C158] underline"
                        >
                          Google Cloud Credentials
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        , create a project &amp; enable <strong>Gmail API</strong>.
                      </li>
                      <li>
                        Configure External OAuth Consent Screen (
                        <code className="font-mono">gmail.readonly</code> scope
                        + add your Gmail under Test Users).
                      </li>
                      <li>
                        Create a <strong>Web Application</strong> OAuth Client ID
                        with{" "}
                        <code className="font-mono text-[#E5C158]">{origin}</code>{" "}
                        under Authorized JavaScript Origins.
                      </li>
                    </ol>

                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={googleClientDraft}
                        onChange={(e) => setGoogleClientDraft(e.target.value)}
                        placeholder="1234567890-abc.apps.googleusercontent.com"
                        className="min-w-[200px] flex-1 rounded-xl border border-[#2A2A30] bg-[#0E0E10] px-3.5 py-2 font-mono text-xs sm:text-sm text-[#FAFAFA] placeholder:text-[#71717A]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateConfig(
                            { googleClientId: googleClientDraft.trim() },
                            "google"
                          )
                        }
                        className="rounded-xl border border-[#E5C158]/40 bg-[#18181B] px-4 py-2 text-xs sm:text-sm font-semibold text-[#E5C158]"
                      >
                        {savedTag === "google" ? "Saved!" : "Save"}
                      </button>
                      {config.googleClientId && (
                        <button
                          type="button"
                          onClick={() => {
                            setGoogleClientDraft("");
                            updateConfig(
                              { googleClientId: "" },
                              "google-cleared"
                            );
                          }}
                          className="rounded-xl border border-[#26262B] bg-[#16161A] px-3 py-2 text-xs sm:text-sm text-[#A1A1AA] hover:text-rose-300"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#26262B] px-7 py-4 sm:px-8">
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-950/30 px-4 py-2 text-xs sm:text-sm font-medium text-rose-300 transition hover:bg-rose-950/50"
              >
                <Trash2 className="h-4 w-4" />
                {savedTag === "cleared" ? "All Keys Cleared" : "Clear All Saved Keys"}
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="btn-gold-shimmer inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-6 py-2 text-sm font-semibold text-[#09090B]"
              >
                <Check className="h-4 w-4" />
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
