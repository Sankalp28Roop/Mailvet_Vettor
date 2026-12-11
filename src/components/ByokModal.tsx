"use client";

import {
  AlertTriangle,
  Cpu,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import type { AiProviderMode, LocalAiConfig } from "@/lib/local-vault";

interface ByokModalProps {
  onClose: () => void;
  config: LocalAiConfig;
  notice?: string | null;
  onSaveConfig: (next: LocalAiConfig) => void;
  onClearKey: () => void;
}

export function ByokModal({
  onClose,
  config,
  notice,
  onSaveConfig,
  onClearKey,
}: ByokModalProps) {
  const [provider, setProvider] = useState<AiProviderMode>(config.provider);
  const [draftKey, setDraftKey] = useState(config.geminiKey);
  const [showKey, setShowKey] = useState(false);
  const [persistLocal, setPersistLocal] = useState(
    config.persistKeyInLocalStorage
  );
  const [ollamaUrl, setOllamaUrl] = useState(config.ollamaUrl);
  const [ollamaModel, setOllamaModel] = useState(config.ollamaModel);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (provider === "gemini" && !draftKey.trim()) return;
    onSaveConfig({
      provider,
      geminiKey: draftKey.trim(),
      persistKeyInLocalStorage: persistLocal,
      ollamaUrl: ollamaUrl.trim() || "http://localhost:11434",
      ollamaModel: ollamaModel.trim() || "llama3.1",
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="byok-modal-title"
    >
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5 shadow-2xl shadow-black/70 sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#26262B] bg-[#141417] text-[#E5C158]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="byok-modal-title"
                className="text-lg sm:text-xl font-semibold text-[#FAFAFA]"
              >
                Direct Browser AI Setup
              </h2>
              <p className="text-sm text-[#A1A1AA]">
                Runs 100% from your browser—zero keys or resumes touch our server
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#A1A1AA] transition hover:bg-[#18181B] hover:text-[#FAFAFA]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {notice && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#E5C158]/40 bg-[#E5C158]/10 px-3.5 py-2.5 text-xs text-[#F3D77A]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E5C158]" />
            <span>{notice}</span>
          </div>
        )}

        {/* Provider Tabs */}
        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl border border-[#26262B] bg-[#141417] p-1">
          <button
            type="button"
            onClick={() => setProvider("gemini")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
              provider === "gemini"
                ? "border border-[#E5C158]/45 bg-[#18181B] text-[#FAFAFA]"
                : "border border-transparent text-[#A1A1AA] hover:text-[#FAFAFA]"
            }`}
          >
            <KeyRound className="h-3.5 w-3.5 text-[#E5C158]" />
            Google Gemini Key
          </button>
          <button
            type="button"
            onClick={() => setProvider("ollama")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
              provider === "ollama"
                ? "border border-[#E5C158]/45 bg-[#18181B] text-[#FAFAFA]"
                : "border border-transparent text-[#A1A1AA] hover:text-[#FAFAFA]"
            }`}
          >
            <Cpu className="h-3.5 w-3.5 text-[#E5C158]" />
            Local Ollama (Offline)
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {provider === "gemini" ? (
            <>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="byok-api-key"
                    className="text-xs font-medium text-[#FAFAFA]"
                  >
                    Gemini API Key
                  </label>
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#E5C158] transition hover:text-[#F3D77A]"
                  >
                    Get a free key in Google AI Studio
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <div className="relative">
                  <input
                    id="byok-api-key"
                    type={showKey ? "text" : "password"}
                    value={draftKey}
                    onChange={(e) => setDraftKey(e.target.value)}
                    placeholder="AIzaSy..."
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] py-2.5 pl-3.5 pr-10 font-mono text-xs text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((prev) => !prev)}
                    aria-label={showKey ? "Hide API key" : "Show API key"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#A1A1AA] hover:text-[#FAFAFA]"
                  >
                    {showKey ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#26262B] bg-[#141417] p-3 text-xs text-[#A1A1AA]">
                <input
                  type="checkbox"
                  checked={persistLocal}
                  onChange={(e) => setPersistLocal(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 rounded border-[#2A2A30] bg-[#0E0E10]"
                />
                <span>
                  Remember key on this device (
                  <code className="font-mono text-[11px] text-[#FAFAFA]">
                    localStorage
                  </code>
                  ).{" "}
                  <span className="text-[#E5C158]">
                    Uncheck on public or lab computers
                  </span>{" "}
                  to use{" "}
                  <code className="font-mono text-[11px] text-[#FAFAFA]">
                    sessionStorage
                  </code>{" "}
                  only.
                </span>
              </label>
            </>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#FAFAFA]">
                  Ollama Base URL
                </label>
                <input
                  type="url"
                  value={ollamaUrl}
                  onChange={(e) => setOllamaUrl(e.target.value)}
                  placeholder="http://localhost:11434"
                  className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3.5 py-2.5 font-mono text-xs text-[#FAFAFA] focus:border-[#E5C158]/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#FAFAFA]">
                  Model Name
                </label>
                <input
                  type="text"
                  value={ollamaModel}
                  onChange={(e) => setOllamaModel(e.target.value)}
                  placeholder="llama3.1 or qwen2.5"
                  className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3.5 py-2.5 font-mono text-xs text-[#FAFAFA] focus:border-[#E5C158]/50 focus:outline-none"
                />
              </div>
              <p className="text-xs text-[#6B7280]">
                Run Ollama locally with{" "}
                <code className="font-mono text-[#A1A1AA]">
                  OLLAMA_ORIGINS=&quot;*&quot; ollama serve
                </code>{" "}
                for 100% offline inference.
              </p>
            </div>
          )}

          <div className="flex items-start gap-2 rounded-xl border border-[#26262B] bg-[#141417] px-3.5 py-2.5 text-xs text-[#A1A1AA]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5C158]" />
            <span>
              Your browser calls{" "}
              <code className="font-mono text-[#FAFAFA]">
                {provider === "ollama"
                  ? ollamaUrl || "localhost:11434"
                  : "generativelanguage.googleapis.com"}
              </code>{" "}
              directly. Nothing is sent to our backend.
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {config.geminiKey ? (
              <button
                type="button"
                onClick={() => {
                  onClearKey();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-950/30 px-3.5 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-950/50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Key
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#26262B] bg-[#16161A] px-4 py-2 text-xs font-medium text-[#FAFAFA] transition hover:border-[#3F3F46]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={provider === "gemini" && !draftKey.trim()}
                className="btn-gold-shimmer rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-4 py-2 text-xs font-semibold text-[#09090B] transition disabled:cursor-not-allowed disabled:opacity-50"
              >
                Save Settings
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
