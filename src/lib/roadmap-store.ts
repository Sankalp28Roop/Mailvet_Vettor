import fs from "node:fs";
import path from "node:path";

export type TopicStatus = "not_started" | "in_progress" | "completed";

export interface TopicLesson {
  overview: string;
  realLifeExample: string;
  practicalExample: string;
  keyTakeaways: string[];
  resources: Array<{ label: string; url: string }>;
}

export interface RoadmapTopic {
  id: string;
  title: string;
  summary: string;
  estimatedHours: number;
  projectTask: string;
  status: TopicStatus;
  updatedAt: string;
  lesson?: TopicLesson;
}

export interface StudentRoadmap {
  id: string;
  subject: string;
  targetRole: string;
  skills: string[];
  topics: RoadmapTopic[];
  createdAt: string;
  updatedAt: string;
}

const ROADMAPS_FILE = path.join("/tmp", "mailvet-roadmaps.json");
const memoryRoadmaps = new Map<string, StudentRoadmap[]>();

async function kvGet(key: string): Promise<string | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  try {
    const res = await fetch(`${url}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: string | null };
    return data.result ?? null;
  } catch {
    return null;
  }
}

async function kvSet(key: string, value: string): Promise<void> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return;
  try {
    await fetch(`${url}/set/${encodeURIComponent(key)}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(value),
    });
  } catch {
    // Ignore transient KV write errors
  }
}

function loadFromDisk() {
  try {
    if (fs.existsSync(ROADMAPS_FILE)) {
      const raw = fs.readFileSync(ROADMAPS_FILE, "utf-8");
      const parsed = JSON.parse(raw) as Record<string, StudentRoadmap[]>;
      for (const [k, v] of Object.entries(parsed)) {
        memoryRoadmaps.set(k, v);
      }
    }
  } catch {
    // Ignore disk read errors
  }
}

function persistToDisk() {
  try {
    const obj: Record<string, StudentRoadmap[]> = {};
    for (const [k, v] of memoryRoadmaps.entries()) {
      obj[k] = v;
    }
    fs.writeFileSync(ROADMAPS_FILE, JSON.stringify(obj, null, 2), "utf-8");
  } catch {
    // Ignore disk write errors
  }
}

export async function getStudentRoadmaps(
  studentId: string
): Promise<StudentRoadmap[]> {
  const kvRaw = await kvGet(`mailvet:roadmaps:${studentId}`);
  if (kvRaw) {
    try {
      const parsed = JSON.parse(kvRaw) as StudentRoadmap[];
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // Fall through
    }
  }
  loadFromDisk();
  return memoryRoadmaps.get(studentId) ?? [];
}

export async function saveStudentRoadmaps(
  studentId: string,
  roadmaps: StudentRoadmap[]
): Promise<StudentRoadmap[]> {
  const trimmed = roadmaps.slice(0, 20);
  loadFromDisk();
  memoryRoadmaps.set(studentId, trimmed);
  persistToDisk();
  await kvSet(`mailvet:roadmaps:${studentId}`, JSON.stringify(trimmed));
  return trimmed;
}
