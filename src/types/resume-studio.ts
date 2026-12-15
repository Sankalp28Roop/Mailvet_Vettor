export type StudioTemplateId =
  | "ats-single"
  | "modern-grid"
  | "creative-accent"
  | "classic-corporate";

export type StudioColorId =
  | "champagne"
  | "navy"
  | "emerald"
  | "slate"
  | "monochrome";

export type StudioLanguage = "en" | "hi" | "es" | "fr" | "de";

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

export interface AtsCheckItem {
  id: string;
  category: "Parsability" | "Keywords" | "Impact" | "Formatting";
  status: "pass" | "warn" | "fail";
  title: string;
  detail: string;
}

export interface AtsScanReport {
  overallScore: number;
  keywordScore: number;
  impactScore: number;
  parsabilityScore: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  stuffingWarnings: string[];
  checks: AtsCheckItem[];
  atsCompatibility: Array<{
    system: "Workday" | "Greenhouse" | "Lever" | "Taleo";
    status: "Optimal" | "Good" | "Caution";
  }>;
}

export const LANGUAGE_LABELS: Record<
  StudioLanguage,
  { name: string; sections: Record<StudioSectionKey, string> }
> = {
  en: {
    name: "English",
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

export const SAMPLE_STUDIO_RESUME: StudioResumeData = {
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
    fullName: "Alexander Chen",
    title: "Full-Stack AI & Software Engineer",
    email: "alex.chen@example.com",
    phone: "+1 (415) 555-0192",
    location: "San Francisco, CA",
    linkedin: "linkedin.com/in/alexchen-dev",
    website: "github.com/alexchen-dev",
  },
  summary:
    "Full-Stack Engineer with 4+ years of production experience building Next.js, TypeScript, and Python (FastAPI) web applications, structured LLM pipelines, and scalable PostgreSQL backends.",
  experience: [
    {
      id: "exp-1",
      role: "Senior Software Engineer",
      company: "Northstar Cloud",
      location: "San Francisco, CA",
      startDate: "03/2023",
      endDate: "Present",
      bullets: [
        "Architected a Next.js App Router document triage pipeline using structured LLM outputs, reducing manual review time by 62%.",
        "Optimized PostgreSQL queries and Redis caching across 18 REST endpoints, cutting p95 API latency from 480ms to 110ms.",
      ],
    },
    {
      id: "exp-2",
      role: "Software Engineer",
      company: "Beacon Analytics",
      location: "Remote",
      startDate: "06/2021",
      endDate: "02/2023",
      bullets: [
        "Built reusable TypeScript/React dashboard components serving 45,000+ monthly active users with 99.9% uptime.",
        "Automated CI/CD test and Docker deployment workflows via GitHub Actions, shrinking release cycles by 40%.",
      ],
    },
  ],
  projects: [
    {
      id: "proj-1",
      name: "OpenParse ATS Benchmark",
      techStack: "TypeScript, Next.js, PDF.js",
      link: "github.com/alexchen-dev/openparse",
      description:
        "Built a browser-local PDF/DOCX text-order inspector validating reading order against standard ATS parsers.",
    },
  ],
  skills: [
    "TypeScript",
    "React",
    "Next.js",
    "Python",
    "FastAPI",
    "PostgreSQL",
    "Docker",
    "AWS",
    "Tailwind CSS",
    "REST APIs",
  ],
  education: [
    {
      id: "edu-1",
      degree: "B.S. in Computer Science",
      institution: "University of California, Davis",
      year: "2021",
      details: "GPA: 3.8/4.0 • Dean's Honors List",
    },
  ],
  certifications: ["AWS Certified Developer – Associate"],
  languages: ["English (Native)", "Mandarin (Conversational)"],
};
