export type JobType =
  | "internship"
  | "full-time"
  | "apprenticeship"
  | "contract";

export type JobFilter = "all" | "internships" | "full-time" | "skill-first";

export interface ResumeProfile {
  candidateName?: string | null;
  targetRoles: string[];
  skills: string[];
  experienceLevel: string;
  graduationYear: number | null;
  hasRecentFullTimeRole: boolean;
  gapYears: number;
  isGapDetected: boolean;
  gapSummary: string;
}

export interface JobListing {
  id: string;
  title: string;
  company: string;
  location: string;
  jobType: JobType;
  isSkillFirst: boolean;
  isBatchLocked: boolean;
  batchWarning?: string;
  scamRisk: "Low" | "Medium" | "High";
  deadlineIso?: string;
  gapBoosted: boolean;
  source: "Remotive" | "Arbeitnow" | "JSearch" | "Curated";
  url: string;
  salary?: string;
  postedAt?: string;
  description: string;
  requirements: string[];
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
}

export interface JobsMatchResponse {
  profile: ResumeProfile;
  jobs: JobListing[];
  topMissingSkills: string[];
  roadmapUrl: string;
  sourcesUsed: string[];
}

export interface TailoredResumeResult {
  match_before: number;
  match_after: number;
  added_honest_keywords: string[];
  tailored_summary: string;
  highlighted_skills: string[];
  tailored_experience_bullets: Array<{
    role_company: string;
    bullets: string[];
  }>;
  tailored_projects: Array<{
    name: string;
    bullets: string[];
  }>;
  cover_note: string;
  linkedin_referral_note: string;
  recruiter_cold_email: string;
  tailored_markdown: string;
}

export interface ApplyQueueBundle {
  bundleId: string;
  createdAt: string;
  company: string;
  role: string;
  applyUrl: string;
  candidate: {
    name?: string;
    email?: string;
    phone?: string;
    linkedin?: string;
    github?: string;
  };
  coverNote: string;
  tailoredSummary: string;
  tailoredResumeMarkdown: string;
  qaAnswers: Array<{
    question: string;
    answer: string;
  }>;
}
