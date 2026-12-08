import type { AnalysisResult } from "@/types/analysis";

export type AiProviderMode = "gemini" | "ollama";

export interface LocalAiConfig {
  provider: AiProviderMode;
  geminiKey: string;
  persistKeyInLocalStorage: boolean;
  ollamaUrl: string;
  ollamaModel: string;
  jsearchKey?: string;
  googleClientId?: string;
}

export interface LocalAnalysisHistoryItem {
  id: string;
  createdAt: string;
  subject?: string;
  sender?: string;
  result: AnalysisResult;
}

export interface LocalFaceVerification {
  verified: boolean;
  confidencePercent: number;
  descriptor: number[];
  verifiedAt: string;
}

const SESSION_CONFIG_KEY = "mailvet_ai_config_session";
const LOCAL_CONFIG_KEY = "mailvet_ai_config_local";
const SESSION_RESUME_KEY = "mailvet_resume_session";
const SESSION_HISTORY_KEY = "mailvet_history_session";
const SESSION_PHOTO_KEY = "mailvet_photo_session";
const SESSION_SIGNATURE_KEY = "mailvet_signature_session";
const SESSION_FACE_VERIFY_KEY = "mailvet_face_verify_session";
const IDB_NAME = "mailvet_local_vault";
const IDB_STORE = "vault";
const IDB_VERSION = 1;

export const AI_CONFIG_CHANGED_EVENT = "mailvet-ai-config-changed";

export const DEFAULT_AI_CONFIG: LocalAiConfig = {
  provider: "gemini",
  geminiKey: "",
  persistKeyInLocalStorage: false,
  ollamaUrl: "http://localhost:11434",
  ollamaModel: "llama3.1",
  jsearchKey: "",
  googleClientId: "",
};

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  try {
    const db = await openVaultDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbSet(key: string, value: unknown): Promise<void> {
  try {
    const db = await openVaultDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      store.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IDB write errors in private browsing
  }
}

export function loadAiConfig(): LocalAiConfig {
  if (typeof window === "undefined") return DEFAULT_AI_CONFIG;
  try {
    const sessionRaw = sessionStorage.getItem(SESSION_CONFIG_KEY);
    if (sessionRaw) {
      return { ...DEFAULT_AI_CONFIG, ...(JSON.parse(sessionRaw) as Partial<LocalAiConfig>) };
    }
    const localRaw = localStorage.getItem(LOCAL_CONFIG_KEY);
    if (localRaw) {
      return { ...DEFAULT_AI_CONFIG, ...(JSON.parse(localRaw) as Partial<LocalAiConfig>) };
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_AI_CONFIG;
}

export function saveAiConfig(config: LocalAiConfig): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(config);
    if (config.persistKeyInLocalStorage) {
      localStorage.setItem(LOCAL_CONFIG_KEY, serialized);
      sessionStorage.removeItem(SESSION_CONFIG_KEY);
    } else {
      sessionStorage.setItem(SESSION_CONFIG_KEY, serialized);
      localStorage.removeItem(LOCAL_CONFIG_KEY);
    }
    window.dispatchEvent(new Event(AI_CONFIG_CHANGED_EVENT));
  } catch {
    // Ignore storage errors
  }
}

export function clearAiKeyOnly(): LocalAiConfig {
  const current = loadAiConfig();
  const cleared: LocalAiConfig = {
    ...current,
    geminiKey: "",
    persistKeyInLocalStorage: false,
  };
  saveAiConfig(cleared);
  return cleared;
}

export function clearAllSavedKeys(): LocalAiConfig {
  const current = loadAiConfig();
  const cleared: LocalAiConfig = {
    ...current,
    provider: "gemini",
    geminiKey: "",
    jsearchKey: "",
    googleClientId: "",
    persistKeyInLocalStorage: false,
  };
  saveAiConfig(cleared);
  return cleared;
}

export async function saveResumeLocally(
  resumeText: string,
  saveInIndexedDb: boolean
): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(SESSION_RESUME_KEY, resumeText);
    if (saveInIndexedDb) {
      await idbSet("resumeText", resumeText);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function loadResumeLocally(): Promise<{
  resumeText: string;
  fromIndexedDb: boolean;
}> {
  if (typeof window === "undefined") {
    return { resumeText: "", fromIndexedDb: false };
  }
  try {
    const sessionVal = sessionStorage.getItem(SESSION_RESUME_KEY);
    if (sessionVal) {
      return { resumeText: sessionVal, fromIndexedDb: false };
    }
    const idbVal = await idbGet<string>("resumeText");
    if (idbVal) {
      return { resumeText: idbVal, fromIndexedDb: true };
    }
  } catch {
    // Ignore storage errors
  }
  return { resumeText: "", fromIndexedDb: false };
}

export async function saveAnalysisHistoryLocally(
  item: LocalAnalysisHistoryItem,
  saveInIndexedDb: boolean
): Promise<LocalAnalysisHistoryItem[]> {
  const existing = await loadAnalysisHistoryLocally();
  const updated = [item, ...existing].slice(0, 15);
  try {
    sessionStorage.setItem(SESSION_HISTORY_KEY, JSON.stringify(updated));
    if (saveInIndexedDb) {
      await idbSet("history", updated);
    }
  } catch {
    // Ignore storage errors
  }
  return updated;
}

export async function loadAnalysisHistoryLocally(): Promise<
  LocalAnalysisHistoryItem[]
> {
  if (typeof window === "undefined") return [];
  try {
    const sessionRaw = sessionStorage.getItem(SESSION_HISTORY_KEY);
    if (sessionRaw) {
      return JSON.parse(sessionRaw) as LocalAnalysisHistoryItem[];
    }
    const idbVal = await idbGet<LocalAnalysisHistoryItem[]>("history");
    if (Array.isArray(idbVal)) return idbVal;
  } catch {
    // Ignore storage errors
  }
  return [];
}

export async function savePhotoLocally(
  photoDataUrl: string,
  saveInIndexedDb: boolean
): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    if (photoDataUrl) {
      sessionStorage.setItem(SESSION_PHOTO_KEY, photoDataUrl);
    } else {
      sessionStorage.removeItem(SESSION_PHOTO_KEY);
    }
    if (saveInIndexedDb) {
      await idbSet("candidatePhoto", photoDataUrl);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function loadPhotoLocally(): Promise<string> {
  if (typeof window === "undefined") return "";
  try {
    const s = sessionStorage.getItem(SESSION_PHOTO_KEY);
    if (s) return s;
    const idbVal = await idbGet<string>("candidatePhoto");
    if (idbVal) return idbVal;
  } catch {
    // Ignore storage errors
  }
  return "";
}

export async function saveSignatureLocally(
  signatureDataUrl: string,
  saveInIndexedDb: boolean
): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    if (signatureDataUrl) {
      sessionStorage.setItem(SESSION_SIGNATURE_KEY, signatureDataUrl);
    } else {
      sessionStorage.removeItem(SESSION_SIGNATURE_KEY);
    }
    if (saveInIndexedDb) {
      await idbSet("candidateSignature", signatureDataUrl);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function loadSignatureLocally(): Promise<string> {
  if (typeof window === "undefined") return "";
  try {
    const s = sessionStorage.getItem(SESSION_SIGNATURE_KEY);
    if (s) return s;
    const idbVal = await idbGet<string>("candidateSignature");
    if (idbVal) return idbVal;
  } catch {
    // Ignore storage errors
  }
  return "";
}

export async function saveFaceVerificationLocally(
  verification: LocalFaceVerification | null,
  saveInIndexedDb: boolean
): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    if (verification) {
      sessionStorage.setItem(
        SESSION_FACE_VERIFY_KEY,
        JSON.stringify(verification)
      );
    } else {
      sessionStorage.removeItem(SESSION_FACE_VERIFY_KEY);
    }
    if (saveInIndexedDb) {
      await idbSet("faceVerification", verification);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function loadFaceVerificationLocally(): Promise<LocalFaceVerification | null> {
  if (typeof window === "undefined") return null;
  try {
    const s = sessionStorage.getItem(SESSION_FACE_VERIFY_KEY);
    if (s) return JSON.parse(s) as LocalFaceVerification;
    const idbVal = await idbGet<LocalFaceVerification>("faceVerification");
    if (idbVal) return idbVal;
  } catch {
    // Ignore storage errors
  }
  return null;
}

export async function wipeAllLocalData(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.clear();
    localStorage.clear();
  } catch {
    // Ignore storage errors
  }

  try {
    if (typeof indexedDB !== "undefined") {
      await new Promise<void>((resolve) => {
        const req = indexedDB.deleteDatabase(IDB_NAME);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
      });
    }
  } catch {
    // Ignore IDB delete errors
  }
}
