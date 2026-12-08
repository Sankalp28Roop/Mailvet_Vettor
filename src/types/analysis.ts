export type EligibilityStatus =
  | "Eligible"
  | "Partially Eligible"
  | "Not Eligible"
  | "N/A";

export type RecommendationVerdict =
  | "Apply"
  | "Consider Applying"
  | "Skip"
  | "N/A";

export interface DetailedBreakdown {
  sender_organization?: string | null;
  opportunity_topic?: string | null;
  key_requirements?: string[] | null;
  deadlines_dates?: string | null;
  compensation_benefits?: string | null;
  links_next_steps?: string[] | null;
}

export interface EligibilityAssessment {
  eligibility_status: EligibilityStatus;
  summary_note?: string | null;
  matched_qualifications: string[];
  missing_qualifications: string[];
}

export interface ApplicationRecommendation {
  verdict: RecommendationVerdict;
  reasoning: string;
}

export type ScamRisk = "Low" | "Medium" | "High";

export interface CalendarEventMeta {
  title: string;
  date_iso: string;
  description?: string | null;
}

export interface AnalysisResult {
  is_opportunity: boolean;
  scam_risk: ScamRisk;
  red_flags: string[];
  calendar_event?: CalendarEventMeta | null;
  executive_summary: string;
  detailed_breakdown: DetailedBreakdown;
  eligibility_assessment: EligibilityAssessment;
  application_recommendation: ApplicationRecommendation;
}

export interface AnalyzeMeta {
  subject?: string;
  sender?: string;
  resumeSource: "file" | "text";
  resumeFileName?: string;
}
