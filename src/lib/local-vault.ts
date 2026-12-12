import type { StudentRoadmap } from "@/lib/roadmap-store";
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

export interface LocalResumeRecord {
  text: string;
  fileName: string | null;
  fileSize?: number;
  updatedAt: string;
}

export interface LocalPhotoRecord {
  dataUrl: string;
  fileName: string | null;
  updatedAt: string;
}

export type SignatureInputMode = "draw" | "upload";

export interface LocalSignatureRecord {
  dataUrl: string;
  mode: SignatureInputMode;
  updatedAt: string;
}

const SESSION_CONFIG_KEY = "mailvet_ai_config_session";
const LOCAL_CONFIG_KEY = "mailvet_ai_config_local";
const LOCAL_IDB_PREF_KEY = "mailvet_persist_idb_pref";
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
  persistKeyInLocalStorage: true,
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

async function idbDelete(key: string): Promise<void> {
  try {
    const db = await openVaultDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      store.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IDB delete errors
  }
}

export function loadPersistIndexedDbPref(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = localStorage.getItem(LOCAL_IDB_PREF_KEY);
    if (raw === "false") return false;
  } catch {
    // Ignore storage errors
  }
  return true;
}

export function savePersistIndexedDbPref(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LOCAL_IDB_PREF_KEY, enabled ? "true" : "false");
  } catch {
    // Ignore storage errors
  }
}

export function loadAiConfig(): LocalAiConfig {
  if (typeof window === "undefined") return DEFAULT_AI_CONFIG;
  try {
    const sessionRaw = sessionStorage.getItem(SESSION_CONFIG_KEY);
    if (sessionRaw) {
      return {
        ...DEFAULT_AI_CONFIG,
        ...(JSON.parse(sessionRaw) as Partial<LocalAiConfig>),
      };
    }
    const localRaw = localStorage.getItem(LOCAL_CONFIG_KEY);
    if (localRaw) {
      return {
        ...DEFAULT_AI_CONFIG,
        ...(JSON.parse(localRaw) as Partial<LocalAiConfig>),
      };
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
  };
  saveAiConfig(cleared);
  return cleared;
}

export async function saveResumeLocally(
  record: LocalResumeRecord,
  saveInIndexedDb: boolean
): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    if (record.text.trim()) {
      sessionStorage.setItem(SESSION_RESUME_KEY, JSON.stringify(record));
      if (saveInIndexedDb) {
        await idbSet("resumeRecord", record);
      } else {
        await idbDelete("resumeRecord");
        await idbDelete("resumeText");
      }
    } else {
      sessionStorage.removeItem(SESSION_RESUME_KEY);
      await idbDelete("resumeRecord");
      await idbDelete("resumeText");
    }
  } catch {
    // Ignore storage errors
  }
}

export async function loadResumeLocally(): Promise<{
  resumeText: string;
  fileName: string | null;
  fileSize?: number;
  updatedAt?: string;
  fromIndexedDb: boolean;
}> {
  if (typeof window === "undefined") {
    return { resumeText: "", fileName: null, fromIndexedDb: false };
  }
  try {
    const sessionVal = sessionStorage.getItem(SESSION_RESUME_KEY);
    if (sessionVal) {
      if (sessionVal.startsWith("{")) {
        const parsed = JSON.parse(sessionVal) as LocalResumeRecord;
        if (parsed.text) {
          return {
            resumeText: parsed.text,
            fileName: parsed.fileName ?? null,
            fileSize: parsed.fileSize,
            updatedAt: parsed.updatedAt,
            fromIndexedDb: false,
          };
        }
      } else {
        return { resumeText: sessionVal, fileName: null, fromIndexedDb: false };
      }
    }

    const idbRecord = await idbGet<LocalResumeRecord>("resumeRecord");
    if (idbRecord?.text) {
      return {
        resumeText: idbRecord.text,
        fileName: idbRecord.fileName ?? null,
        fileSize: idbRecord.fileSize,
        updatedAt: idbRecord.updatedAt,
        fromIndexedDb: true,
      };
    }

    const legacyIdbText = await idbGet<string>("resumeText");
    if (legacyIdbText) {
      return {
        resumeText: legacyIdbText,
        fileName: null,
        fromIndexedDb: true,
      };
    }
  } catch {
    // Ignore storage errors
  }
  return { resumeText: "", fileName: null, fromIndexedDb: false };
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
  saveInIndexedDb: boolean,
  fileName: string | null = null
): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    if (photoDataUrl) {
      const record: LocalPhotoRecord = {
        dataUrl: photoDataUrl,
        fileName,
        updatedAt: new Date().toISOString(),
      };
      sessionStorage.setItem(SESSION_PHOTO_KEY, JSON.stringify(record));
      if (saveInIndexedDb) {
        await idbSet("candidatePhotoRecord", record);
      } else {
        await idbDelete("candidatePhotoRecord");
        await idbDelete("candidatePhoto");
      }
    } else {
      sessionStorage.removeItem(SESSION_PHOTO_KEY);
      await idbDelete("candidatePhotoRecord");
      await idbDelete("candidatePhoto");
    }
  } catch {
    // Ignore storage errors
  }
}

export async function loadPhotoLocally(): Promise<{
  dataUrl: string;
  fileName: string | null;
}> {
  if (typeof window === "undefined") return { dataUrl: "", fileName: null };
  try {
    const s = sessionStorage.getItem(SESSION_PHOTO_KEY);
    if (s) {
      if (s.startsWith("{")) {
        const parsed = JSON.parse(s) as LocalPhotoRecord;
        return { dataUrl: parsed.dataUrl || "", fileName: parsed.fileName ?? null };
      }
      return { dataUrl: s, fileName: null };
    }
    const idbRecord = await idbGet<LocalPhotoRecord>("candidatePhotoRecord");
    if (idbRecord?.dataUrl) {
      return {
        dataUrl: idbRecord.dataUrl,
        fileName: idbRecord.fileName ?? null,
      };
    }
    const legacyPhoto = await idbGet<string>("candidatePhoto");
    if (legacyPhoto) return { dataUrl: legacyPhoto, fileName: null };
  } catch {
    // Ignore storage errors
  }
  return { dataUrl: "", fileName: null };
}

export async function saveSignatureLocally(
  signatureDataUrl: string,
  saveInIndexedDb: boolean,
  mode: SignatureInputMode = "draw"
): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    if (signatureDataUrl) {
      const record: LocalSignatureRecord = {
        dataUrl: signatureDataUrl,
        mode,
        updatedAt: new Date().toISOString(),
      };
      sessionStorage.setItem(SESSION_SIGNATURE_KEY, JSON.stringify(record));
      if (saveInIndexedDb) {
        await idbSet("candidateSignatureRecord", record);
      } else {
        await idbDelete("candidateSignatureRecord");
        await idbDelete("candidateSignature");
      }
    } else {
      sessionStorage.removeItem(SESSION_SIGNATURE_KEY);
      await idbDelete("candidateSignatureRecord");
      await idbDelete("candidateSignature");
    }
  } catch {
    // Ignore storage errors
  }
}

export async function loadSignatureLocally(): Promise<{
  dataUrl: string;
  mode: SignatureInputMode;
}> {
  if (typeof window === "undefined") return { dataUrl: "", mode: "draw" };
  try {
    const s = sessionStorage.getItem(SESSION_SIGNATURE_KEY);
    if (s) {
      if (s.startsWith("{")) {
        const parsed = JSON.parse(s) as LocalSignatureRecord;
        return {
          dataUrl: parsed.dataUrl || "",
          mode: parsed.mode === "upload" ? "upload" : "draw",
        };
      }
      return { dataUrl: s, mode: "draw" };
    }
    const idbRecord = await idbGet<LocalSignatureRecord>(
      "candidateSignatureRecord"
    );
    if (idbRecord?.dataUrl) {
      return {
        dataUrl: idbRecord.dataUrl,
        mode: idbRecord.mode === "upload" ? "upload" : "draw",
      };
    }
    const legacySig = await idbGet<string>("candidateSignature");
    if (legacySig) return { dataUrl: legacySig, mode: "draw" };
  } catch {
    // Ignore storage errors
  }
  return { dataUrl: "", mode: "draw" };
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
      if (saveInIndexedDb) {
        await idbSet("faceVerification", verification);
      } else {
        await idbDelete("faceVerification");
      }
    } else {
      sessionStorage.removeItem(SESSION_FACE_VERIFY_KEY);
      await idbDelete("faceVerification");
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

export async function saveRoadmapsLocally(
  roadmaps: StudentRoadmap[]
): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    await idbSet("studentRoadmaps", roadmaps.slice(0, 20));
  } catch {
    // Ignore IDB write errors
  }
}

export async function loadRoadmapsLocally(): Promise<StudentRoadmap[]> {
  if (typeof window === "undefined") return [];
  try {
    const val = await idbGet<StudentRoadmap[]>("studentRoadmaps");
    return Array.isArray(val) ? val : [];
  } catch {
    return [];
  }
}
