export type StudioTemplateId =
  | "ats-single"
  | "classic-corporate"
  | "modern-grid"
  | "creative-accent";

export type TemplateAtsClass =
  | "ATS Safe"
  | "ATS Strong"
  | "Creative"
  | "Portfolio-Oriented";

export const TEMPLATE_META: Record<
  StudioTemplateId,
  { name: string; atsClass: TemplateAtsClass; tradeoff: string }
> = {
  "ats-single": {
    name: "Strict ATS Single-Column",
    atsClass: "ATS Safe",
    tradeoff:
      "Maximum compatibility across Workday, Taleo, Greenhouse, and Lever.",
  },
  "classic-corporate": {
    name: "Classic Corporate Serif",
    atsClass: "ATS Strong",
    tradeoff:
      "Conservative single-column layout ideal for finance, legal, and enterprise roles.",
  },
  "modern-grid": {
    name: "Modern Executive Grid",
    atsClass: "Creative",
    tradeoff:
      "Two-column layout with strong human readability; verify Raw ATS tab for legacy portals.",
  },
  "creative-accent": {
    name: "Creative Accent Portfolio",
    atsClass: "Portfolio-Oriented",
    tradeoff:
      "Visual header & color block for design/product roles; moderate risk on strict legacy ATS.",
  },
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

export interface StudioResumeData {
  id: string;
  versionName: string;
  template: StudioTemplateId;
  color: StudioColorId;
  language: StudioLanguage;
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
  status: "Strong Evidence" | "Present but Weak" | "Missing" | "Potential Stuffing";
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
  parseabilityScore: number;
  jobMatchScore: number;
  keywordCoverageScore: number;
  contentImpactScore: number;
  atsRisk: "Low" | "Moderate" | "High";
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

/**
 * Zero fake/default values: new resumes start completely blank until
 * the student types, imports a PDF/DOCX, or imports from LinkedIn.
 */
export const EMPTY_STUDIO_RESUME: StudioResumeData = {
  id: "ver-default",
  versionName: "My Primary Resume",
  template: "ats-single",
  color: "champagne",
  language: "en",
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
