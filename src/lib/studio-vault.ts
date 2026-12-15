import type {
  CareerVaultData,
  StudioActivityEvent,
  StudioResumeData,
} from "@/types/resume-studio";

const DB_NAME = "mailvet_studio_vault";
const STORE_NAME = "studio";
const DB_VERSION = 1;

function openStudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  try {
    const db = await openStudioDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbSet(key: string, value: unknown): Promise<void> {
  try {
    const db = await openStudioDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IDB write errors
  }
}

export async function saveCareerVaultIdb(
  vault: CareerVaultData
): Promise<void> {
  await idbSet("careerVault", vault);
}

export async function loadCareerVaultIdb(): Promise<CareerVaultData | null> {
  return idbGet<CareerVaultData>("careerVault");
}

export async function saveStudioVersionsIdb(
  versions: StudioResumeData[]
): Promise<void> {
  await idbSet("resumeVersions", versions);
}

export async function loadStudioVersionsIdb(): Promise<
  StudioResumeData[] | null
> {
  return idbGet<StudioResumeData[]>("resumeVersions");
}

export async function saveStudioActivityIdb(
  events: StudioActivityEvent[]
): Promise<void> {
  await idbSet("activityLog", events.slice(0, 50));
}

export async function loadStudioActivityIdb(): Promise<StudioActivityEvent[]> {
  const list = await idbGet<StudioActivityEvent[]>("activityLog");
  return Array.isArray(list) ? list : [];
}

export async function wipeStudioDb(): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
    req.onblocked = () => resolve();
  });
}
