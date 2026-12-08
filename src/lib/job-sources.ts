import type { JobType } from "@/types/jobs";

export interface RawJobListing {
  id: string;
  title: string;
  company: string;
  location: string;
  jobType: JobType;
  isSkillFirst: boolean;
  isBatchLocked: boolean;
  batchWarning?: string;
  scamRisk?: "Low" | "Medium" | "High";
  deadlineIso?: string;
  source: "Remotive" | "Arbeitnow" | "JSearch" | "Curated";
  url: string;
  salary?: string;
  postedAt?: string;
  description: string;
  requirements: string[];
}

function stripHtmlTags(input: string): string {
  return input
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function inferJobType(title: string, tags: string[] = []): JobType {
  const text = `${title} ${tags.join(" ")}`.toLowerCase();
  if (text.includes("intern") || text.includes("ppo")) return "internship";
  if (text.includes("apprentice")) return "apprenticeship";
  if (text.includes("contract")) return "contract";
  return "full-time";
}

function detectBatchLocked(title: string, description: string): {
  isBatchLocked: boolean;
  batchWarning?: string;
} {
  const text = `${title} ${description}`.toLowerCase();
  const batchRegex =
    /\b(2025|2026|2027)\s*(batch|passout|graduate|graduates|grad)\b|\b(strictly|only)\s*(for\s*)?(2025|2026)\b|\bfreshers?\s*(2025|2026)\b|\bcampus\s*hiring\b/i;
  if (batchRegex.test(text)) {
    return {
      isBatchLocked: true,
      batchWarning: "High Rejection Risk — Likely Batch Cutoff",
    };
  }
  return { isBatchLocked: false };
}

function detectSkillFirst(
  title: string,
  description: string,
  jobType: JobType
): boolean {
  if (jobType === "apprenticeship" || jobType === "contract") return true;
  const text = `${title} ${description}`.toLowerCase();
  return (
    text.includes("skill-first") ||
    text.includes("portfolio") ||
    text.includes("startup") ||
    text.includes("seed") ||
    text.includes("series a") ||
    text.includes("ppo") ||
    text.includes("gap-friendly") ||
    text.includes("no degree required") ||
    text.includes("proof of work")
  );
}

const KNOWN_SKILLS = [
  "TypeScript",
  "JavaScript",
  "React",
  "Next.js",
  "Node.js",
  "Python",
  "FastAPI",
  "Django",
  "Flask",
  "PostgreSQL",
  "SQL",
  "MongoDB",
  "Redis",
  "Docker",
  "Kubernetes",
  "AWS",
  "GCP",
  "Tailwind CSS",
  "GraphQL",
  "REST API",
  "Git",
  "CI/CD",
  "GitHub Actions",
  "Go",
  "Rust",
  "Java",
  "Spring Boot",
  "C++",
  "TensorFlow",
  "PyTorch",
  "LangChain",
  "Gemini API",
  "LLM",
  "Playwright",
  "Terraform",
];

function extractRequirementsFromText(text: string): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const skill of KNOWN_SKILLS) {
    if (lower.includes(skill.toLowerCase())) {
      found.push(skill);
    }
  }
  return found.slice(0, 10);
}

const CURATED_FALLBACK_JOBS: RawJobListing[] = [
  {
    id: "curated-1",
    title: "Full-Stack Product Engineer (Skill-First / Seed Startup)",
    company: "VectorFlow AI",
    location: "Remote (Global)",
    jobType: "full-time",
    isSkillFirst: true,
    isBatchLocked: false,
    scamRisk: "Low",
    deadlineIso: "2026-12-22",
    source: "Curated",
    url: "https://www.ycombinator.com/jobs",
    salary: "$85,000 – $115,000 + Equity",
    postedAt: "2 days ago",
    description:
      "Early-stage Seed startup building developer workflows. We care about shipped projects, GitHub proof-of-work, and TypeScript/Next.js + Python FastAPI execution—not graduation year.",
    requirements: [
      "TypeScript",
      "Next.js",
      "React",
      "Python",
      "FastAPI",
      "PostgreSQL",
      "Docker",
    ],
  },
  {
    id: "curated-2",
    title: "Software Engineering Apprenticeship (6 Months → Full-Time)",
    company: "StackBridge Labs",
    location: "Remote / Hybrid",
    jobType: "apprenticeship",
    isSkillFirst: true,
    isBatchLocked: false,
    source: "Curated",
    url: "https://remotive.com",
    salary: "$3,500/mo stipend → $95k conversion",
    postedAt: "1 day ago",
    description:
      "Designed for self-taught builders, career switchers, and graduates with career gaps who can demonstrate strong React, Node.js, and SQL fundamentals.",
    requirements: ["React", "TypeScript", "Node.js", "PostgreSQL", "Git", "REST API"],
  },
  {
    id: "curated-3",
    title: "AI Application Engineer Intern (Internship-to-PPO)",
    company: "Kinetix Cloud",
    location: "Remote",
    jobType: "internship",
    isSkillFirst: true,
    isBatchLocked: false,
    scamRisk: "Low",
    deadlineIso: "2026-12-20",
    source: "Curated",
    url: "https://www.arbeitnow.com",
    salary: "$2,800/mo + PPO Path",
    postedAt: "3 days ago",
    description:
      "Build structured LLM evaluation pipelines and Next.js dashboards. Open to recent grads and gap-year candidates with deployed AI projects.",
    requirements: [
      "TypeScript",
      "Next.js",
      "Python",
      "LLM",
      "Gemini API",
      "Tailwind CSS",
    ],
  },
  {
    id: "curated-4",
    title: "Graduate Software Engineer — Campus Hiring (2026 Batch Only)",
    company: "Apex Enterprise Systems",
    location: "Bengaluru / Hybrid",
    jobType: "full-time",
    isSkillFirst: false,
    isBatchLocked: true,
    batchWarning: "High Rejection Risk — Likely Batch Cutoff",
    source: "Curated",
    url: "https://www.arbeitnow.com",
    salary: "$28,000 – $36,000",
    postedAt: "4 days ago",
    description:
      "Strictly for 2026 batch B.Tech/B.E. graduates with zero active backlogs and no career gap. Core Java, Spring Boot, and SQL.",
    requirements: ["Java", "Spring Boot", "SQL", "Docker", "Git"],
  },
  {
    id: "curated-5",
    title: "Backend & Cloud Platform Engineer (Contract-to-Hire)",
    company: "Northstar Telemetry",
    location: "Remote (US / EU Overlap)",
    jobType: "contract",
    isSkillFirst: true,
    isBatchLocked: false,
    source: "Curated",
    url: "https://remotive.com",
    salary: "$55 – $75 / hr",
    postedAt: "5 days ago",
    description:
      "3-month contract-to-hire building Python microservices, AWS ECS deployments, and Kubernetes observability pipelines.",
    requirements: [
      "Python",
      "FastAPI",
      "PostgreSQL",
      "AWS",
      "Docker",
      "Kubernetes",
      "Terraform",
    ],
  },
  {
    id: "curated-6",
    title: "Frontend Engineer (React / TypeScript)",
    company: "Lumen Analytics",
    location: "Remote",
    jobType: "full-time",
    isSkillFirst: false,
    isBatchLocked: false,
    source: "Curated",
    url: "https://remotive.com",
    salary: "$105,000 – $135,000",
    postedAt: "1 week ago",
    description:
      "Own our customer-facing analytics workspace in React, Next.js, TypeScript, and GraphQL with Playwright end-to-end coverage.",
    requirements: [
      "React",
      "TypeScript",
      "Next.js",
      "GraphQL",
      "Tailwind CSS",
      "Playwright",
    ],
  },
];

async function fetchRemotiveJobs(query: string): Promise<RawJobListing[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(
      query
    )}&limit=12`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      jobs?: Array<{
        id: number;
        title: string;
        company_name: string;
        candidate_required_location?: string;
        job_type?: string;
        url: string;
        salary?: string;
        publication_date?: string;
        description?: string;
        tags?: string[];
      }>;
    };

    return (data.jobs ?? []).slice(0, 8).map((job) => {
      const cleanDesc = stripHtmlTags(job.description ?? "").slice(0, 650);
      const jobType = inferJobType(job.title, job.tags ?? []);
      const batch = detectBatchLocked(job.title, cleanDesc);
      const reqs =
        job.tags && job.tags.length > 0
          ? job.tags.slice(0, 8)
          : extractRequirementsFromText(`${job.title} ${cleanDesc}`);
      return {
        id: `remotive-${job.id}`,
        title: job.title,
        company: job.company_name,
        location: job.candidate_required_location || "Remote",
        jobType,
        isSkillFirst: detectSkillFirst(job.title, cleanDesc, jobType),
        isBatchLocked: batch.isBatchLocked,
        batchWarning: batch.batchWarning,
        source: "Remotive" as const,
        url: job.url,
        salary: job.salary || undefined,
        postedAt: job.publication_date?.slice(0, 10),
        description: cleanDesc || "Remote role listed via Remotive.",
        requirements: reqs.length > 0 ? reqs : ["Software Engineering"],
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchArbeitnowJobs(): Promise<RawJobListing[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch("https://www.arbeitnow.com/api/job-board-api", {
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      data?: Array<{
        slug: string;
        company_name: string;
        title: string;
        description: string;
        remote: boolean;
        url: string;
        tags?: string[];
        job_types?: string[];
        location?: string;
      }>;
    };

    return (data.data ?? []).slice(0, 8).map((job) => {
      const cleanDesc = stripHtmlTags(job.description ?? "").slice(0, 650);
      const jobType = inferJobType(job.title, [
        ...(job.tags ?? []),
        ...(job.job_types ?? []),
      ]);
      const batch = detectBatchLocked(job.title, cleanDesc);
      const reqs =
        job.tags && job.tags.length > 0
          ? job.tags.slice(0, 8)
          : extractRequirementsFromText(`${job.title} ${cleanDesc}`);

      return {
        id: `arbeitnow-${job.slug}`,
        title: job.title,
        company: job.company_name,
        location: job.remote ? "Remote" : job.location || "Europe / Remote",
        jobType,
        isSkillFirst: detectSkillFirst(job.title, cleanDesc, jobType),
        isBatchLocked: batch.isBatchLocked,
        batchWarning: batch.batchWarning,
        source: "Arbeitnow" as const,
        url: job.url,
        description: cleanDesc || "Role listed via Arbeitnow.",
        requirements: reqs.length > 0 ? reqs : ["Software Engineering"],
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchJSearchJobs(
  query: string,
  userJSearchKey?: string
): Promise<RawJobListing[]> {
  const apiKey = userJSearchKey?.trim();
  if (!apiKey) return [];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://jsearch.p.rapidapi.com/search?query=${encodeURIComponent(
      query
    )}&num_pages=1`;
    const res = await fetch(url, {
      headers: {
        "X-RapidAPI-Key": apiKey,
        "X-RapidAPI-Host": "jsearch.p.rapidapi.com",
      },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      data?: Array<{
        job_id: string;
        job_title: string;
        employer_name: string;
        job_city?: string;
        job_country?: string;
        job_is_remote?: boolean;
        job_employment_type?: string;
        job_apply_link?: string;
        job_description?: string;
      }>;
    };

    return (data.data ?? []).slice(0, 6).map((job) => {
      const cleanDesc = stripHtmlTags(job.job_description ?? "").slice(0, 650);
      const jobType = inferJobType(job.job_title, [
        job.job_employment_type ?? "",
      ]);
      const batch = detectBatchLocked(job.job_title, cleanDesc);
      const reqs = extractRequirementsFromText(`${job.job_title} ${cleanDesc}`);
      return {
        id: `jsearch-${job.job_id}`,
        title: job.job_title,
        company: job.employer_name,
        location: job.job_is_remote
          ? "Remote"
          : [job.job_city, job.job_country].filter(Boolean).join(", ") ||
            "Flexible",
        jobType,
        isSkillFirst: detectSkillFirst(job.job_title, cleanDesc, jobType),
        isBatchLocked: batch.isBatchLocked,
        batchWarning: batch.batchWarning,
        source: "JSearch" as const,
        url: job.job_apply_link || "https://www.google.com/search?q=jobs",
        description: cleanDesc,
        requirements: reqs.length > 0 ? reqs : ["Software Engineering"],
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchAggregatedJobs(
  query: string,
  userJSearchKey?: string
): Promise<{
  listings: RawJobListing[];
  sourcesUsed: string[];
}> {
  const [remotive, arbeitnow, jsearch] = await Promise.all([
    fetchRemotiveJobs(query),
    fetchArbeitnowJobs(),
    fetchJSearchJobs(query, userJSearchKey),
  ]);

  const sourcesUsed: string[] = [];
  if (remotive.length > 0) sourcesUsed.push("Remotive");
  if (arbeitnow.length > 0) sourcesUsed.push("Arbeitnow");
  if (jsearch.length > 0) sourcesUsed.push("JSearch");
  sourcesUsed.push("Curated");

  const combined = [...jsearch, ...remotive, ...arbeitnow, ...CURATED_FALLBACK_JOBS];
  return { listings: combined, sourcesUsed };
}
