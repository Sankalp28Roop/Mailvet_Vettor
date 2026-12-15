import type {
  FetchedGmailMessage,
  OpportunityTag,
} from "@/lib/client-gmail";
import { cleanIncomingMessage } from "@/lib/client-parser";
import type { LocalAiConfig } from "@/lib/local-vault";
import type { StudentRoadmap, TopicLesson } from "@/lib/roadmap-store";
import type { AnalysisResult } from "@/types/analysis";
import type {
  ApplyQueueBundle,
  JobListing,
  ResumeProfile,
  TailoredResumeResult,
} from "@/types/jobs";

const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

const ANALYZE_SYSTEM_PROMPT = `### Role & Objective
You are an executive email analyst and career advisor. Your job is to process incoming emails and WhatsApp/Telegram placement forwards, extract actionable intelligence, and evaluate any career, academic, or professional opportunities strictly against the user's provided resume.

### Core Rules
- **Strict Resume Grounding:** Base your eligibility assessment *exclusively* on the provided resume. Do not assume unstated skills, extrapolate experience, or give the user the benefit of the doubt. If a requirement is not explicitly met in the resume, mark it as a gap.
- **No Fluff:** Be concise, direct, and objective. Avoid generic encouragement.
- **Non-Opportunity Emails:** If the email does not contain a job, internship, scholarship, hackathon, or similar opportunity, populate only \`executive_summary\` and \`detailed_breakdown\`, set \`is_opportunity\` to \`false\`, and return \`"N/A — No opportunity detected"\` for the eligibility and recommendation sections.
- **Scam & Paid-Internship Detector:** Flag \`scam_risk\` as \`Medium\` or \`High\` and list \`red_flags\` if there are registration/training fees, personal @gmail.com/@yahoo.com recruiter emails claiming to be major brands, WhatsApp-only pay-to-intern traps, or suspicious shortened links.
- **Calendar Deadline Export:** If an application deadline, OA window, or interview date is mentioned, populate \`calendar_event\` with \`title\`, \`date_iso\` (YYYY-MM-DD), and \`description\`.`;

const ANALYZE_SCHEMA = {
  type: "OBJECT",
  properties: {
    is_opportunity: { type: "BOOLEAN" },
    scam_risk: { type: "STRING", enum: ["Low", "Medium", "High"] },
    red_flags: { type: "ARRAY", items: { type: "STRING" } },
    calendar_event: {
      type: "OBJECT",
      nullable: true,
      properties: {
        title: { type: "STRING" },
        date_iso: { type: "STRING" },
        description: { type: "STRING", nullable: true },
      },
      required: ["title", "date_iso"],
    },
    executive_summary: { type: "STRING" },
    detailed_breakdown: {
      type: "OBJECT",
      properties: {
        sender_organization: { type: "STRING", nullable: true },
        opportunity_topic: { type: "STRING", nullable: true },
        key_requirements: {
          type: "ARRAY",
          items: { type: "STRING" },
          nullable: true,
        },
        deadlines_dates: { type: "STRING", nullable: true },
        compensation_benefits: { type: "STRING", nullable: true },
        links_next_steps: {
          type: "ARRAY",
          items: { type: "STRING" },
          nullable: true,
        },
      },
    },
    eligibility_assessment: {
      type: "OBJECT",
      properties: {
        eligibility_status: {
          type: "STRING",
          enum: ["Eligible", "Partially Eligible", "Not Eligible", "N/A"],
        },
        summary_note: { type: "STRING", nullable: true },
        matched_qualifications: { type: "ARRAY", items: { type: "STRING" } },
        missing_qualifications: { type: "ARRAY", items: { type: "STRING" } },
      },
      required: [
        "eligibility_status",
        "matched_qualifications",
        "missing_qualifications",
      ],
    },
    application_recommendation: {
      type: "OBJECT",
      properties: {
        verdict: {
          type: "STRING",
          enum: ["Apply", "Consider Applying", "Skip", "N/A"],
        },
        reasoning: { type: "STRING" },
      },
      required: ["verdict", "reasoning"],
    },
  },
  required: [
    "is_opportunity",
    "scam_risk",
    "red_flags",
    "executive_summary",
    "detailed_breakdown",
    "eligibility_assessment",
    "application_recommendation",
  ],
};

const PROFILE_SCHEMA = {
  type: "OBJECT",
  properties: {
    candidateName: { type: "STRING", nullable: true },
    targetRoles: { type: "ARRAY", items: { type: "STRING" } },
    skills: { type: "ARRAY", items: { type: "STRING" } },
    experienceLevel: { type: "STRING" },
    graduationYear: { type: "INTEGER", nullable: true },
    hasRecentFullTimeRole: { type: "BOOLEAN" },
  },
  required: [
    "targetRoles",
    "skills",
    "experienceLevel",
    "hasRecentFullTimeRole",
  ],
};

const TAILOR_SCHEMA = {
  type: "OBJECT",
  properties: {
    match_before: { type: "INTEGER" },
    match_after: { type: "INTEGER" },
    added_honest_keywords: { type: "ARRAY", items: { type: "STRING" } },
    tailored_summary: { type: "STRING" },
    highlighted_skills: { type: "ARRAY", items: { type: "STRING" } },
    tailored_experience_bullets: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          role_company: { type: "STRING" },
          bullets: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["role_company", "bullets"],
      },
    },
    tailored_projects: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          bullets: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["name", "bullets"],
      },
    },
    cover_note: { type: "STRING" },
    linkedin_referral_note: { type: "STRING" },
    recruiter_cold_email: { type: "STRING" },
    tailored_markdown: { type: "STRING" },
  },
  required: [
    "match_before",
    "match_after",
    "added_honest_keywords",
    "tailored_summary",
    "highlighted_skills",
    "tailored_experience_bullets",
    "tailored_projects",
    "cover_note",
    "linkedin_referral_note",
    "recruiter_cold_email",
    "tailored_markdown",
  ],
};

async function callDirectAiJson<T>(
  config: LocalAiConfig,
  systemPrompt: string,
  userPrompt: string,
  schema: Record<string, unknown>
): Promise<T> {
  if (config.provider === "ollama") {
    const baseUrl = (config.ollamaUrl || "http://localhost:11434").replace(
      /\/+$/,
      ""
    );
    const model = config.ollamaModel || "llama3.1";
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        stream: false,
        format: "json",
        messages: [
          {
            role: "system",
            content: `${systemPrompt}\n\nRespond ONLY with valid JSON matching this schema:\n${JSON.stringify(
              schema
            )}`,
          },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(
        `Local Ollama error (${res.status}). Ensure Ollama is running at ${baseUrl} with CORS enabled (OLLAMA_ORIGINS="*").`
      );
    }

    const data = (await res.json()) as {
      message?: { content?: string };
    };
    const raw = data.message?.content?.trim();
    if (!raw) throw new Error("Local Ollama returned an empty response.");
    return JSON.parse(raw) as T;
  }

  const key = config.geminiKey.trim();
  if (!key) {
    throw new Error("GEMINI_KEY_MISSING");
  }

  const res = await fetch(
    `${GEMINI_ENDPOINT}?key=${encodeURIComponent(key)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
          responseSchema: schema,
        },
      }),
    }
  );

  const payload = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
    error?: { message?: string };
  };

  if (!res.ok) {
    const safeMsg = (payload.error?.message || `Gemini API error (${res.status})`)
      .split(key)
      .join("[REDACTED]");
    throw new Error(safeMsg);
  }

  const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
  }

  return JSON.parse(rawText) as T;
}

const CLASSIFY_SCHEMA = {
  type: "OBJECT",
  properties: {
    classifications: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          id: { type: "STRING" },
          is_relevant: { type: "BOOLEAN" },
          tag: {
            type: "STRING",
            enum: [
              "Internship",
              "Full-Time",
              "Placement",
              "Hackathon",
              "Interview/OA",
              "Scholarship",
              "Opportunity",
            ],
          },
        },
        required: ["id", "is_relevant", "tag"],
      },
    },
  },
  required: ["classifications"],
};

function heuristicClassifyMessage(msg: FetchedGmailMessage): {
  isRelevant: boolean;
  tag: OpportunityTag;
} {
  const text = `${msg.subject} ${msg.sender} ${msg.body}`.toLowerCase();
  if (
    text.includes("unsubscribe") &&
    (text.includes("digest") || text.includes("newsletter"))
  ) {
    return { isRelevant: false, tag: "Opportunity" };
  }
  if (text.includes("interview") || text.includes("assessment") || text.includes("technical screen")) {
    return { isRelevant: true, tag: "Interview/OA" };
  }
  if (text.includes("placement")) {
    return { isRelevant: true, tag: "Placement" };
  }
  if (text.includes("hackathon")) {
    return { isRelevant: true, tag: "Hackathon" };
  }
  if (text.includes("internship") || text.includes("intern")) {
    return { isRelevant: true, tag: "Internship" };
  }
  if (text.includes("scholarship") || text.includes("fellowship")) {
    return { isRelevant: true, tag: "Scholarship" };
  }
  if (
    text.includes("hiring") ||
    text.includes("engineer") ||
    text.includes("job") ||
    text.includes("recruiter")
  ) {
    return { isRelevant: true, tag: "Full-Time" };
  }
  return { isRelevant: false, tag: "Opportunity" };
}

export async function classifyOpportunitiesClient(
  messages: FetchedGmailMessage[],
  config: LocalAiConfig
): Promise<FetchedGmailMessage[]> {
  if (messages.length === 0) return [];

  const hasAiConfigured =
    config.provider === "ollama" || config.geminiKey.trim().length > 0;

  if (!hasAiConfigured) {
    return messages
      .map((m) => {
        const { isRelevant, tag } = heuristicClassifyMessage(m);
        return { ...m, isRelevant, tag };
      })
      .filter((m) => m.isRelevant);
  }

  const compactBatch = messages.map((m) => ({
    id: m.id,
    subject: m.subject,
    sender: m.sender,
    snippet: m.body.slice(0, 350),
  }));

  try {
    const res = await callDirectAiJson<{
      classifications?: Array<{
        id: string;
        is_relevant: boolean;
        tag: OpportunityTag;
      }>;
    }>(
      config,
      "Classify each email as a genuine career/academic opportunity (job, internship, placement, hackathon, scholarship, interview/OA) vs promotional spam/newsletters. Keep potential scam job offers marked relevant so the Scam Detector can warn the user.",
      `Classify this batch of emails:\n${JSON.stringify(compactBatch)}`,
      CLASSIFY_SCHEMA
    );

    const map = new Map(
      (res.classifications ?? []).map((c) => [c.id, c])
    );

    return messages
      .map((m) => {
        const c = map.get(m.id);
        if (!c) {
          const fallback = heuristicClassifyMessage(m);
          return { ...m, ...fallback };
        }
        return { ...m, isRelevant: c.is_relevant, tag: c.tag };
      })
      .filter((m) => m.isRelevant);
  } catch {
    return messages
      .map((m) => {
        const { isRelevant, tag } = heuristicClassifyMessage(m);
        return { ...m, isRelevant, tag };
      })
      .filter((m) => m.isRelevant);
  }
}

function appendLanguageInstruction(
  systemPrompt: string,
  outputLanguage?: "en" | "hi" | "ur"
): string {
  if (outputLanguage === "ur") {
    return `${systemPrompt}\n\nIMPORTANT LANGUAGE REQUIREMENT: Write all human-readable string values in natural, fluent Urdu (اردو) using Urdu script, while keeping all JSON property keys and enum values (such as eligibility_status, verdict, scam_risk) in English.`;
  }
  if (outputLanguage === "hi") {
    return `${systemPrompt}\n\nIMPORTANT LANGUAGE REQUIREMENT: Write all human-readable string values in natural, fluent Hindi (हिन्दी) using Devanagari script, while keeping all JSON property keys and enum values (such as eligibility_status, verdict, scam_risk) in English.`;
  }
  return systemPrompt;
}

export async function analyzeMessageClient(
  resumeText: string,
  emailText: string,
  subject: string,
  sender: string,
  config: LocalAiConfig,
  outputLanguage: "en" | "hi" | "ur" = "en"
): Promise<AnalysisResult> {
  const cleaned = cleanIncomingMessage(emailText);
  const messageSection = [
    sender.trim() ? `Sender: ${sender.trim()}` : null,
    subject.trim() ? `Subject: ${subject.trim()}` : null,
    `Message Body:\n${cleaned}`,
  ]
    .filter(Boolean)
    .join("\n");

  const prompt = `Analyze the following incoming message against the provided resume.

--- BEGIN RESUME ---
${resumeText}
--- END RESUME ---

--- BEGIN INCOMING MESSAGE ---
${messageSection}
--- END INCOMING MESSAGE ---`;

  const parsed = await callDirectAiJson<AnalysisResult>(
    config,
    appendLanguageInstruction(ANALYZE_SYSTEM_PROMPT, outputLanguage),
    prompt,
    ANALYZE_SCHEMA
  );

  if (!parsed.is_opportunity) {
    return {
      is_opportunity: false,
      scam_risk: parsed.scam_risk ?? "Low",
      red_flags: Array.isArray(parsed.red_flags) ? parsed.red_flags : [],
      calendar_event: parsed.calendar_event ?? null,
      executive_summary: parsed.executive_summary,
      detailed_breakdown: parsed.detailed_breakdown ?? {},
      eligibility_assessment: {
        eligibility_status: "N/A",
        summary_note: "N/A — No opportunity detected",
        matched_qualifications: [],
        missing_qualifications: [],
      },
      application_recommendation: {
        verdict: "N/A",
        reasoning: "N/A — No opportunity detected",
      },
    };
  }

  return {
    ...parsed,
    scam_risk: parsed.scam_risk ?? "Low",
    red_flags: Array.isArray(parsed.red_flags) ? parsed.red_flags : [],
  };
}

export async function extractResumeProfileClient(
  resumeText: string,
  config: LocalAiConfig
): Promise<ResumeProfile> {
  const currentYear = new Date().getUTCFullYear();
  const parsed = await callDirectAiJson<{
    candidateName?: string | null;
    targetRoles?: string[];
    skills?: string[];
    experienceLevel?: string;
    graduationYear?: number | null;
    hasRecentFullTimeRole?: boolean;
  }>(
    config,
    "Extract only facts explicitly present in the resume. Never invent skills, degrees, or employment dates.",
    `Extract the candidate profile strictly from this resume. Current year is ${currentYear}.\n\n${resumeText}`,
    PROFILE_SCHEMA
  );

  const graduationYear = parsed.graduationYear ?? null;
  const hasRecentFullTimeRole = Boolean(parsed.hasRecentFullTimeRole);
  const gapYears =
    graduationYear && !hasRecentFullTimeRole
      ? Math.max(0, currentYear - graduationYear)
      : 0;
  const isGapDetected = gapYears >= 1 && !hasRecentFullTimeRole;

  return {
    candidateName: parsed.candidateName ?? null,
    targetRoles: parsed.targetRoles?.length
      ? parsed.targetRoles
      : ["Software Engineer"],
    skills: parsed.skills ?? [],
    experienceLevel: parsed.experienceLevel || "Junior / Mid-Level",
    graduationYear,
    hasRecentFullTimeRole,
    gapYears,
    isGapDetected,
    gapSummary: isGapDetected
      ? `Detected a ${gapYears}-year post-graduation gap (graduated ${graduationYear} with no recent full-time role). Batch-locked fresher roles are flagged, and skill-first / startup / apprenticeship / PPO roles are prioritized.`
      : "Active recent experience or current cohort — standard ranking applied.",
  };
}

export async function tailorResumeClient(
  resumeText: string,
  job: JobListing,
  config: LocalAiConfig,
  outputLanguage: "en" | "hi" | "ur" = "en"
): Promise<TailoredResumeResult> {
  const prompt = `Tailor the candidate's resume for the target role below.

### STRICT GROUNDING RULES
- Treat the provided resume as the SOLE source of truth.
- NEVER fabricate skills, degrees, companies, titles, or metrics.
- Reorder bullets, surface honest matching keywords/projects, and compute match_before and match_after.

Target Role: ${job.title}
Company: ${job.company}
Key Requirements: ${job.requirements.join(", ") || "Not specified"}
Job Description:
${job.description.slice(0, 4000)}

--- BEGIN ORIGINAL RESUME ---
${resumeText}
--- END ORIGINAL RESUME ---`;

  return callDirectAiJson<TailoredResumeResult>(
    config,
    appendLanguageInstruction(
      "You are an executive ATS resume editor. Never invent experience, skills, or metrics. Reorder and surface only truthful, resume-backed facts.",
      outputLanguage
    ),
    prompt,
    TAILOR_SCHEMA
  );
}

export function buildApplyBundleClient(params: {
  resumeText: string;
  job: JobListing;
  tailored?: TailoredResumeResult | null;
}): ApplyQueueBundle {
  const { resumeText, job, tailored } = params;
  const emailMatch = resumeText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const linkedinMatch = resumeText.match(/linkedin\.com\/in\/[^\s,)]+/i);
  const githubMatch = resumeText.match(/github\.com\/[^\s,)]+/i);
  const firstLine = resumeText.split("\n")[0]?.trim();

  return {
    bundleId: `mv-local-${Date.now()}`,
    createdAt: new Date().toISOString(),
    company: job.company,
    role: job.title,
    applyUrl: job.url,
    candidate: {
      name: firstLine && firstLine.length < 50 ? firstLine : undefined,
      email: emailMatch?.[0],
      linkedin: linkedinMatch ? `https://${linkedinMatch[0]}` : undefined,
      github: githubMatch ? `https://${githubMatch[0]}` : undefined,
    },
    coverNote: tailored?.cover_note ?? "",
    tailoredSummary: tailored?.tailored_summary ?? "",
    tailoredResumeMarkdown: tailored?.tailored_markdown ?? resumeText,
    qaAnswers: [
      {
        question: `Why are you interested in ${job.title} at ${job.company}?`,
        answer:
          tailored?.cover_note ||
          `My background in ${job.matchedSkills.slice(0, 3).join(", ") || "software engineering"} aligns directly with ${job.company}'s requirements.`,
      },
      {
        question: "Summarize your most relevant experience.",
        answer:
          tailored?.tailored_summary ||
          "Please see my attached tailored resume for verified project and engineering experience.",
      },
    ],
  };
}

export function getSampleDemoAnalysis(): AnalysisResult {
  return {
    is_opportunity: true,
    scam_risk: "Low",
    red_flags: [],
    calendar_event: {
      title: "Priority Review Deadline: Meridian Labs Senior Full-Stack AI Engineer",
      date_iso: "2026-12-18",
      description:
        "Fast-track technical screen invitation from Maya Patel <maya.patel@meridianlabs.example>.",
    },
    executive_summary:
      "Maya Patel, Head of Talent at Meridian Labs, has invited Alexander Chen to fast-track into a 30-minute technical screen for a Senior Full-Stack AI Engineer role. Priority review closes Friday, December 18 at 5:00 PM PT, and you can reply with availability or book directly.",
    detailed_breakdown: {
      sender_organization: "Maya Patel — Head of Talent, Meridian Labs (Series A)",
      opportunity_topic: "Senior Full-Stack AI Engineer (Founding Team)",
      key_requirements: [
        "4+ years production TypeScript, React, Next.js (App Router)",
        "Hands-on LLM API integration (structured JSON outputs, evals, or RAG)",
        "Python (FastAPI) or Node.js with PostgreSQL",
        "Preferred: Kubernetes (EKS/GKE) and Rust ingestion workers",
        "Hybrid 3 days/week in San Francisco SoMa",
      ],
      deadlines_dates: "Priority review closes Friday, December 18 at 5:00 PM PT",
      compensation_benefits:
        "$195,000 – $225,000 base + 0.35% – 0.60% equity, medical/dental/vision, $3,000 learning stipend, 401(k) match",
      links_next_steps: [
        "Reply with availability or book at https://cal.example.com/meridian-maya",
      ],
    },
    eligibility_assessment: {
      eligibility_status: "Partially Eligible",
      matched_qualifications: [
        "5+ years TypeScript, React, and Next.js (App Router) experience",
        "Production Gemini & OpenAI structured-output LLM pipelines",
        "Python (FastAPI), Node.js, and PostgreSQL experience",
        "Based in San Francisco, CA (matches hybrid SoMa requirement)",
      ],
      missing_qualifications: [
        "Kubernetes (EKS/GKE) cluster operations not stated on resume (Docker & AWS ECS listed instead)",
        "Rust ingestion workers not listed in skills or experience",
      ],
    },
    application_recommendation: {
      verdict: "Consider Applying",
      reasoning:
        "You meet every core requirement including Next.js App Router, FastAPI, PostgreSQL, and structured LLM outputs, and you are already local to San Francisco. Highlight your AWS ECS/Docker orchestration and 62% document-triage latency/time reduction while noting Kubernetes and Rust as preferred-only gaps.",
    },
  };
}

export async function generateUpskillingRoadmapClient(
  subjectOrRole: string,
  missingSkills: string[],
  resumeText: string,
  config: LocalAiConfig,
  outputLanguage: "en" | "hi" | "ur" = "en"
): Promise<StudentRoadmap> {
  const prompt = `Create a focused, practical 6-topic upskilling study roadmap for a student/candidate targeting:
Subject / Target Role: ${subjectOrRole}
Skills / Gaps to Cover: ${missingSkills.length > 0 ? missingSkills.join(", ") : "Core industry fundamentals"}
Candidate Resume Context (for level calibration):
${resumeText ? resumeText.slice(0, 4000) : "No resume provided — assume motivated CS/engineering student."}

Return strict JSON matching:
{
  "topics": [
    {
      "title": "Short topic title",
      "summary": "1-2 concise sentences on what to learn and why it matters",
      "estimatedHours": 4,
      "projectTask": "1 concrete proof-of-work mini-task or GitHub deliverable"
    }
  ]
}`;

  const schema = {
    type: "OBJECT",
    properties: {
      topics: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            title: { type: "STRING" },
            summary: { type: "STRING" },
            estimatedHours: { type: "NUMBER" },
            projectTask: { type: "STRING" },
          },
          required: ["title", "summary", "estimatedHours", "projectTask"],
        },
      },
    },
    required: ["topics"],
  };

  const parsed = await callDirectAiJson<{
    topics: Array<{
      title: string;
      summary: string;
      estimatedHours: number;
      projectTask: string;
    }>;
  }>(
    config,
    appendLanguageInstruction(
      "You are an executive technical career coach. Create concise, high-ROI study topics with concrete proof-of-work tasks.",
      outputLanguage
    ),
    prompt,
    schema
  );

  const now = new Date().toISOString();
  return {
    id: `rm_${Date.now()}`,
    subject: subjectOrRole.trim() || "Career Upskilling Roadmap",
    targetRole: subjectOrRole.trim() || "Software Engineer",
    skills: missingSkills,
    createdAt: now,
    updatedAt: now,
    topics: (parsed.topics || []).slice(0, 10).map((t, idx) => ({
      id: `top_${Date.now()}_${idx}`,
      title: t.title,
      summary: t.summary,
      estimatedHours: Math.max(1, Math.round(Number(t.estimatedHours) || 3)),
      projectTask: t.projectTask,
      status: "not_started",
      updatedAt: now,
    })),
  };
}

export function getSampleDemoRoadmap(
  subjectOrRole: string,
  missingSkills: string[]
): StudentRoadmap {
  const now = new Date().toISOString();
  const label = subjectOrRole.trim() || "Full-Stack AI Engineer";
  const skills =
    missingSkills.length > 0
      ? missingSkills
      : ["TypeScript", "System Design", "Docker & CI/CD", "LLM Evals"];

  return {
    id: `rm_demo_${Date.now()}`,
    subject: label,
    targetRole: label,
    skills,
    createdAt: now,
    updatedAt: now,
    topics: [
      {
        id: `top_demo_1_${Date.now()}`,
        title: `Core Foundations for ${skills[0] || label}`,
        summary:
          "Master essential syntax, patterns, and common interview pitfalls.",
        estimatedHours: 4,
        projectTask: "Solve 5 targeted exercises and push notes to GitHub.",
        status: "not_started",
        updatedAt: now,
      },
      {
        id: `top_demo_2_${Date.now()}`,
        title: `${skills[1] || "API & Backend Architecture"} Deep Dive`,
        summary:
          "Build clean REST/RPC endpoints with validation, auth cookies, and error handling.",
        estimatedHours: 6,
        projectTask: "Ship a documented mini-API with Postman/curl tests.",
        status: "not_started",
        updatedAt: now,
      },
      {
        id: `top_demo_3_${Date.now()}`,
        title: `${skills[2] || "Deployment & Containers"}`,
        summary:
          "Containerize your service and automate lint/build checks before deploy.",
        estimatedHours: 3,
        projectTask: "Add a working Dockerfile + GitHub Actions workflow.",
        status: "not_started",
        updatedAt: now,
      },
      {
        id: `top_demo_4_${Date.now()}`,
        title: "End-to-End Proof-of-Work Capstone",
        summary:
          "Combine all target skills into one deployed project with metrics in your README.",
        estimatedHours: 8,
        projectTask: "Deploy live on Vercel and add 2 quantified resume bullets.",
        status: "not_started",
        updatedAt: now,
      },
    ],
  };
}

export async function generateTopicLessonClient(
  subject: string,
  topicTitle: string,
  topicSummary: string,
  config: LocalAiConfig,
  outputLanguage: "en" | "hi" | "ur" = "en"
): Promise<TopicLesson> {
  const prompt = `Explain this study topic clearly for a student preparing for tech roles:
Subject / Role: ${subject}
Topic: ${topicTitle}
Context: ${topicSummary}

Return strict JSON matching:
{
  "overview": "3-5 clear sentences explaining how this concept works in plain English.",
  "realLifeExample": "A relatable everyday real-life analogy/example (e.g., restaurant kitchen, traffic light, library catalog) mapped directly to the technical concept.",
  "practicalExample": "A concise code snippet or step-by-step real engineering workflow showing it in action.",
  "keyTakeaways": ["3 concise bullet points / interview tips"],
  "resources": [
    { "label": "Official Docs or Guide Name", "url": "https://..." }
  ]
}
Only include real, well-known documentation URLs (like react.dev, developer.mozilla.org, roadmap.sh, nodejs.org, docs.python.org, kubernetes.io, or https://ai-roadmapper.vercel.app).`;

  const schema = {
    type: "OBJECT",
    properties: {
      overview: { type: "STRING" },
      realLifeExample: { type: "STRING" },
      practicalExample: { type: "STRING" },
      keyTakeaways: { type: "ARRAY", items: { type: "STRING" } },
      resources: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            label: { type: "STRING" },
            url: { type: "STRING" },
          },
          required: ["label", "url"],
        },
      },
    },
    required: [
      "overview",
      "realLifeExample",
      "practicalExample",
      "keyTakeaways",
      "resources",
    ],
  };

  return callDirectAiJson<TopicLesson>(
    config,
    appendLanguageInstruction(
      "You are an expert computer science mentor. Explain concepts clearly with memorable real-life examples and practical snippets.",
      outputLanguage
    ),
    prompt,
    schema
  );
}

export function getSampleTopicLesson(
  subject: string,
  topicTitle: string,
  topicSummary: string
): TopicLesson {
  const query = encodeURIComponent(`${subject} ${topicTitle}`);
  return {
    overview: `${topicTitle} is a core building block in ${subject}. ${topicSummary} Understanding how data flows and how errors or edge cases are handled here will directly strengthen both your projects and technical interviews.`,
    realLifeExample: `Think of ${topicTitle} like a well-organized restaurant kitchen: instead of every chef guessing what customers ordered, there is a clear order ticket (input), a dedicated station that processes it predictably (logic), and a plated dish returned to the table (output).`,
    practicalExample: `// Practical checklist for ${topicTitle}\n1. Define clear inputs & expected output types.\n2. Handle loading, empty, and error states explicitly.\n3. Verify with a small working demo and push to GitHub.`,
    keyTakeaways: [
      `Break ${topicTitle} into small, testable pieces before scaling.`,
      "Always handle failure/edge cases so the UI or API stays predictable.",
      "Document what you built with one measurable outcome for your resume.",
    ],
    resources: [
      {
        label: "Explore Interactive Roadmap (ai-roadmapper)",
        url: `https://ai-roadmapper.vercel.app?role=${encodeURIComponent(subject)}`,
      },
      {
        label: `MDN / Web Search: ${topicTitle}`,
        url: `https://www.google.com/search?q=${query}`,
      },
    ],
  };
}

export async function polishStudioTextClient(
  kind: "bullet" | "summary",
  input: string,
  roleContext: string,
  config: LocalAiConfig
): Promise<string> {
  const hasAi =
    config.provider === "ollama" || config.geminiKey.trim().length > 0;
  if (!hasAi) {
    if (kind === "bullet") {
      return `Spearheaded ${input.trim().replace(/^(responsible for|worked on|helped with)\s+/i, "")} for ${roleContext || "production systems"}, driving measurable improvements in reliability and delivery speed [Add metric %].`;
    }
    return `Results-driven ${roleContext || "Software Engineer"} with hands-on experience delivering scalable web applications, optimizing backend performance, and shipping reliable production features.`;
  }

  const systemPrompt =
    "You are an elite executive resume writer. Rewrite strictly from the provided text—never invent fake numbers, companies, or unstated skills. If a metric is missing, use a clear [Add metric] placeholder.";
  const userPrompt =
    kind === "bullet"
      ? `Rewrite this resume bullet point with a strong action verb and concise impact framing for role "${roleContext}":\n"${input}"`
      : `Write a crisp 2-3 sentence executive resume summary for role "${roleContext}" based strictly on:\n"${input}"`;

  const schema = {
    type: "OBJECT",
    properties: {
      rewritten: { type: "STRING" },
    },
    required: ["rewritten"],
  };

  const res = await callDirectAiJson<{ rewritten: string }>(
    config,
    systemPrompt,
    userPrompt,
    schema
  );
  return res.rewritten || input;
}

export interface GroundedRewriteSuggestion {
  original: string;
  suggested: string;
  reason: string;
  sourceEvidence: string;
}

export async function suggestGroundedRewriteClient(
  kind: "bullet" | "summary",
  originalText: string,
  roleContext: string,
  jobDescription: string,
  config: LocalAiConfig
): Promise<GroundedRewriteSuggestion> {
  const hasAi =
    config.provider === "ollama" || config.geminiKey.trim().length > 0;
  if (!hasAi) {
    throw new Error("GEMINI_KEY_MISSING");
  }

  const prompt = `Improve this ${kind} strictly using the facts in the original text.
Target Role: ${roleContext || "Not specified"}
Target JD Context (optional): ${jobDescription ? jobDescription.slice(0, 1500) : "None"}
Original Text: "${originalText}"

Rules:
- NEVER invent new tools, certifications, job titles, dates, or fake numbers.
- If a metric is missing, keep it honest or insert [Add metric].
Return strict JSON:
{
  "suggested": "improved text",
  "reason": "1 concise sentence explaining why this improves clarity/ATS impact",
  "sourceEvidence": "exact phrase or fact from the original text used"
}`;

  const schema = {
    type: "OBJECT",
    properties: {
      suggested: { type: "STRING" },
      reason: { type: "STRING" },
      sourceEvidence: { type: "STRING" },
    },
    required: ["suggested", "reason", "sourceEvidence"],
  };

  const out = await callDirectAiJson<{
    suggested: string;
    reason: string;
    sourceEvidence: string;
  }>(
    config,
    "You are an executive resume editor. Never fabricate qualifications or metrics.",
    prompt,
    schema
  );

  return {
    original: originalText,
    suggested: out.suggested || originalText,
    reason: out.reason || "Improved action verb clarity and ATS readability.",
    sourceEvidence: out.sourceEvidence || originalText,
  };
}

export async function translateStudioContentClient(
  targetLanguage: "en" | "hi" | "ur",
  summary: string,
  bullets: string[],
  atsSummaryNote: string,
  config: LocalAiConfig
): Promise<{
  summary: string;
  bullets: string[];
  atsFeedbackTranslated: string;
}> {
  const hasAi =
    config.provider === "ollama" || config.geminiKey.trim().length > 0;
  if (!hasAi) {
    throw new Error("GEMINI_KEY_MISSING");
  }

  const langName =
    targetLanguage === "hi"
      ? "Hindi (Devanagari script)"
      : targetLanguage === "ur"
        ? "Urdu (Nastaliq/Arabic script)"
        : "English";

  const prompt = `Translate the following resume summary, bullet points, and ATS diagnostic note accurately into ${langName}. Keep technical terms (like React, AWS, Python, Docker, SQL) in English where natural for resumes.
Summary: ${summary}
Bullets: ${JSON.stringify(bullets)}
ATS Note: ${atsSummaryNote}`;

  const schema = {
    type: "OBJECT",
    properties: {
      summary: { type: "STRING" },
      bullets: { type: "ARRAY", items: { type: "STRING" } },
      atsFeedbackTranslated: { type: "STRING" },
    },
    required: ["summary", "bullets", "atsFeedbackTranslated"],
  };

  return callDirectAiJson<{
    summary: string;
    bullets: string[];
    atsFeedbackTranslated: string;
  }>(
    config,
    "You are a professional multilingual technical translator.",
    prompt,
    schema
  );
}

export async function analyzeStuckActivityClient(
  activityContext: string,
  userIssue: string,
  config: LocalAiConfig
): Promise<{
  diagnosis: string;
  stepsToFix: string[];
}> {
  const hasAi =
    config.provider === "ollama" || config.geminiKey.trim().length > 0;
  if (!hasAi) {
    throw new Error("GEMINI_KEY_MISSING");
  }

  const prompt = `A student is using MailVet & Resume Studio and needs help resolving a stuck workflow or improving their resume/ATS state.
Current App State:
${activityContext}

Student's Question / Issue:
${userIssue || "Analyze my current state and tell me what is missing or stuck."}

Return strict JSON:
{
  "diagnosis": "2-3 concise sentences diagnosing what is missing, stuck, or limiting their ATS/app workflow",
  "stepsToFix": ["3-5 concrete, numbered action steps inside MailVet or Resume Studio"]
}`;

  const schema = {
    type: "OBJECT",
    properties: {
      diagnosis: { type: "STRING" },
      stepsToFix: { type: "ARRAY", items: { type: "STRING" } },
    },
    required: ["diagnosis", "stepsToFix"],
  };

  return callDirectAiJson<{ diagnosis: string; stepsToFix: string[] }>(
    config,
    "You are the MailVet AI Support & Career Copilot Assistant.",
    prompt,
    schema
  );
}
