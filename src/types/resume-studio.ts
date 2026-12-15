export type StudioTemplateId =
  | "ats-single"
  | "classic-corporate"
  | "modern-grid"
  | "creative-accent";

export type TemplateCategory =
  | "ATS Safe"
  | "ATS Strong"
  | "Modern Professional"
  | "Creative"
  | "Portfolio-Oriented";

export type TemplateAtsRisk =
  | "ATS Safe"
  | "ATS Strong"
  | "Moderate ATS Risk"
  | "Creative ATS Risk";

export interface TemplateMetadata {
  id: StudioTemplateId;
  name: string;
  category: TemplateCategory;
  atsRisk: TemplateAtsRisk;
  supportsColumns: boolean;
  supportsGraphics: boolean;
  supportsCustomSections: boolean;
  supportedLanguages: StudioLanguage[];
  supportedExportFormats: Array<"PDF" | "DOCX" | "TXT">;
  tradeoff: string;
}

export const TEMPLATE_REGISTRY: TemplateMetadata[] = [
  {
    id: "ats-single",
    name: "Strict ATS Single-Column",
    category: "ATS Safe",
    atsRisk: "ATS Safe",
    supportsColumns: false,
    supportsGraphics: false,
    supportsCustomSections: true,
    supportedLanguages: ["en", "hi", "ur", "es", "fr", "de"],
    supportedExportFormats: ["PDF", "DOCX", "TXT"],
    tradeoff:
      "Single column, standard fonts, linear reading order. Maximum compatibility across Workday, Taleo, Greenhouse, and Lever.",
  },
  {
    id: "classic-corporate",
    name: "Classic Corporate Serif",
    category: "ATS Strong",
    atsRisk: "ATS Strong",
    supportsColumns: false,
    supportsGraphics: false,
    supportsCustomSections: true,
    supportedLanguages: ["en", "hi", "ur", "es", "fr", "de"],
    supportedExportFormats: ["PDF", "DOCX", "TXT"],
    tradeoff:
      "Conservative single-column serif layout ideal for finance, legal, academic, and enterprise roles.",
  },
  {
    id: "modern-grid",
    name: "Modern Executive Grid",
    category: "Modern Professional",
    atsRisk: "Moderate ATS Risk",
    supportsColumns: true,
    supportsGraphics: false,
    supportsCustomSections: true,
    supportedLanguages: ["en", "hi", "ur", "es", "fr", "de"],
    supportedExportFormats: ["PDF", "DOCX", "TXT"],
    tradeoff:
      "Two-column layout with strong human readability; inspect Raw ATS Parser View before submitting to strict enterprise portals.",
  },
  {
    id: "creative-accent",
    name: "Creative Accent Portfolio",
    category: "Portfolio-Oriented",
    atsRisk: "Creative ATS Risk",
    supportsColumns: true,
    supportsGraphics: true,
    supportsCustomSections: true,
    supportedLanguages: ["en", "hi", "ur", "es", "fr", "de"],
    supportedExportFormats: ["PDF", "TXT"],
    tradeoff:
      "Visual header & color block for design/product roles; moderate-to-creative risk on legacy ATS parsers.",
  },
];

export const TEMPLATE_META: Record<StudioTemplateId, TemplateMetadata> = {
  "ats-single": TEMPLATE_REGISTRY[0],
  "classic-corporate": TEMPLATE_REGISTRY[1],
  "modern-grid": TEMPLATE_REGISTRY[2],
  "creative-accent": TEMPLATE_REGISTRY[3],
};

export type StudioColorId =
  | "champagne"
  | "navy"
  | "emerald"
  | "slate"
  | "monochrome";

export type StudioLanguage = "en" | "hi" | "ur" | "es" | "fr" | "de";

export type StudioSectionKey =
  | "summary"
  | "experience"
  | "projects"
  | "skills"
  | "education"
  | "certifications"
  | "languages";

export interface StudioExperienceItem {
  id: string;
  role: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  bullets: string[];
}

export interface StudioEducationItem {
  id: string;
  degree: string;
  institution: string;
  year: string;
  details: string;
}

export interface StudioProjectItem {
  id: string;
  name: string;
  techStack: string;
  link: string;
  description: string;
}

export interface CareerVaultData {
  basics: {
    fullName: string;
    title: string;
    email: string;
    phone: string;
    location: string;
    linkedin: string;
    website: string;
  };
  summary: string;
  experience: StudioExperienceItem[];
  projects: StudioProjectItem[];
  skills: string[];
  education: StudioEducationItem[];
  certifications: string[];
  languages: string[];
  achievements: string[];
  publications: string[];
  awards: string[];
  updatedAt: string | null;
}

export interface StudioResumeData {
  id: string;
  versionName: string;
  targetRole?: string;
  targetJobDescription?: string;
  template: StudioTemplateId;
  color: StudioColorId;
  language: StudioLanguage;
  analysisLanguage: "en" | "hi" | "ur";
  fontSize: "sm" | "md" | "lg";
  sectionOrder: StudioSectionKey[];
  hiddenSections: StudioSectionKey[];
  personal: {
    fullName: string;
    title: string;
    email: string;
    phone: string;
    location: string;
    linkedin: string;
    website: string;
  };
  summary: string;
  experience: StudioExperienceItem[];
  projects: StudioProjectItem[];
  skills: string[];
  education: StudioEducationItem[];
  certifications: string[];
  languages: string[];
}

export interface KeywordEvidenceItem {
  keyword: string;
  weight: number;
  tier: "Required" | "Preferred" | "Soft" | "General";
  status:
    | "Strong Evidence"
    | "Present but Weak"
    | "Missing"
    | "Potential Stuffing";
  count: number;
  inSkills: boolean;
  inExperience: boolean;
  inProjects: boolean;
  hasOutcome: boolean;
}

export interface AtsCheckItem {
  id: string;
  category: "Parsability" | "Keywords" | "Impact" | "Formatting";
  status: "pass" | "warn" | "fail";
  title: string;
  detail: string;
}

export interface AtsScanReport {
  hasResumeData: boolean;
  hasJobDescription: boolean;
  parseabilityScore: number | null;
  jobMatchScore: number | null;
  keywordCoverageScore: number | null;
  contentImpactScore: number | null;
  atsRisk: "Low" | "Moderate" | "High" | "Unavailable";
  readingOrder: string[];
  detectedEntities: {
    name: string | null;
    email: string | null;
    phone: string | null;
    sections: StudioSectionKey[];
    companies: string[];
    dates: string[];
    readingOrderOk: boolean;
  };
  keywordEvidence: KeywordEvidenceItem[];
  checks: AtsCheckItem[];
  exportValidation: {
    pdfTextExtraction: boolean;
    docxStructure: boolean;
    contactDetection: boolean;
    sectionDetection: boolean;
    readingOrder: boolean;
  };
  atsCompatibility: Array<{
    system: "Workday" | "Greenhouse" | "Lever" | "Taleo";
    status: "Optimal" | "Good" | "Caution";
  }>;
}

export type ActivityEventType =
  | "RESUME_CREATED"
  | "SECTION_ADDED"
  | "SECTION_EDITED"
  | "IMPORT_STARTED"
  | "IMPORT_COMPLETED"
  | "IMPORT_FAILED"
  | "PDF_EXPORT_STARTED"
  | "PDF_EXPORT_COMPLETED"
  | "ATS_SCAN_COMPLETED"
  | "AI_ANALYSIS_STARTED"
  | "AI_ANALYSIS_COMPLETED"
  | "AI_ANALYSIS_FAILED"
  | "JOB_DESCRIPTION_ADDED"
  | "TEMPLATE_CHANGED"
  | "TRANSLATION_CREATED";

export type ActivityState =
  | "Empty"
  | "Loading"
  | "Processing"
  | "Completed"
  | "Failed"
  | "Stuck"
  | "Unavailable";

export type ErrorCategory =
  | "User Error"
  | "System Error"
  | "AI Error"
  | "Network Error"
  | "File Error"
  | "Parsing Error"
  | "Unknown Error";

export interface StudioActivityEvent {
  id: string;
  type: ActivityEventType;
  state: ActivityState;
  detail: string;
  errorCategory?: ErrorCategory;
  retryCount?: number;
  timestamp: string;
}

export const LANGUAGE_LABELS: Record<
  StudioLanguage,
  { name: string; rtl?: boolean; sections: Record<StudioSectionKey, string> }
> = {
  en: {
    name: "English (Default)",
    sections: {
      summary: "Professional Summary",
      experience: "Work Experience",
      projects: "Projects",
      skills: "Technical & Core Skills",
      education: "Education",
      certifications: "Certifications",
      languages: "Languages",
    },
  },
  hi: {
    name: "Hindi (हिंदी)",
    sections: {
      summary: "व्यावसायिक सारांश",
      experience: "कार्य अनुभव",
      projects: "प्रोजेक्ट्स",
      skills: "तकनीकी कौशल",
      education: "शिक्षा",
      certifications: "प्रमाणपत्र",
      languages: "भाषाएँ",
    },
  },
  ur: {
    name: "Urdu (اردو)",
    rtl: true,
    sections: {
      summary: "پیشہ ورانہ خلاصہ",
      experience: "کام کا تجربہ",
      projects: "منصوبے",
      skills: "تکنیکی مہارتیں",
      education: "تعلیم",
      certifications: "اسناد",
      languages: "زبانیں",
    },
  },
  es: {
    name: "Español",
    sections: {
      summary: "Perfil Profesional",
      experience: "Experiencia Laboral",
      projects: "Proyectos",
      skills: "Habilidades",
      education: "Educación",
      certifications: "Certificaciones",
      languages: "Idiomas",
    },
  },
  fr: {
    name: "Français",
    sections: {
      summary: "Profil Professionnel",
      experience: "Expérience Professionnelle",
      projects: "Projets",
      skills: "Compétences",
      education: "Formation",
      certifications: "Certifications",
      languages: "Langues",
    },
  },
  de: {
    name: "Deutsch",
    sections: {
      summary: "Berufsprofil",
      experience: "Berufserfahrung",
      projects: "Projekte",
      skills: "Fähigkeiten",
      education: "Ausbildung",
      certifications: "Zertifikate",
      languages: "Sprachen",
    },
  },
};

export const COLOR_THEMES: Record<
  StudioColorId,
  { name: string; primaryHex: string; accentHex: string; subtleBg: string }
> = {
  champagne: {
    name: "Obsidian Gold",
    primaryHex: "#111827",
    accentHex: "#B08420",
    subtleBg: "#FEF9EC",
  },
  navy: {
    name: "Executive Navy",
    primaryHex: "#0F172A",
    accentHex: "#1D4ED8",
    subtleBg: "#EFF6FF",
  },
  emerald: {
    name: "Forest Slate",
    primaryHex: "#064E3B",
    accentHex: "#059669",
    subtleBg: "#ECFDF5",
  },
  slate: {
    name: "Cool Graphite",
    primaryHex: "#1E293B",
    accentHex: "#475569",
    subtleBg: "#F8FAFC",
  },
  monochrome: {
    name: "Pure Monochrome",
    primaryHex: "#09090B",
    accentHex: "#18181B",
    subtleBg: "#F4F4F5",
  },
};

export const EMPTY_CAREER_VAULT: CareerVaultData = {
  basics: {
    fullName: "",
    title: "",
    email: "",
    phone: "",
    location: "",
    linkedin: "",
    website: "",
  },
  summary: "",
  experience: [],
  projects: [],
  skills: [],
  education: [],
  certifications: [],
  languages: [],
  achievements: [],
  publications: [],
  awards: [],
  updatedAt: null,
};

export const EMPTY_STUDIO_RESUME: StudioResumeData = {
  id: "ver-default",
  versionName: "Primary Resume",
  template: "ats-single",
  color: "champagne",
  language: "en",
  analysisLanguage: "en",
  fontSize: "md",
  sectionOrder: [
    "summary",
    "experience",
    "projects",
    "skills",
    "education",
    "certifications",
    "languages",
  ],
  hiddenSections: [],
  personal: {
    fullName: "",
    title: "",
    email: "",
    phone: "",
    location: "",
    linkedin: "",
    website: "",
  },
  summary: "",
  experience: [],
  projects: [],
  skills: [],
  education: [],
  certifications: [],
  languages: [],
};
