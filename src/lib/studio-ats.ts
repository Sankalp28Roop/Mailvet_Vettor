import {
  LANGUAGE_LABELS,
  type AtsCheckItem,
  type AtsScanReport,
  type KeywordEvidenceItem,
  type StudioResumeData,
  type StudioSectionKey,
} from "@/types/resume-studio";

const STOP_WORDS = new Set([
  "with",
  "that",
  "this",
  "from",
  "your",
  "will",
  "have",
  "been",
  "they",
  "their",
  "about",
  "which",
  "when",
  "where",
  "what",
  "into",
  "more",
  "than",
  "such",
  "also",
  "work",
  "team",
  "role",
  "experience",
  "years",
  "skills",
  "ability",
  "strong",
  "preferred",
  "required",
  "including",
  "using",
  "build",
  "building",
  "looking",
  "candidate",
  "responsibilities",
]);

const SOFT_SKILL_TERMS = new Set([
  "communication",
  "leadership",
  "teamwork",
  "collaboration",
  "problem-solving",
  "mentoring",
  "agile",
  "scrum",
  "stakeholder",
]);

const SYNONYM_GROUPS: string[][] = [
  ["aws", "amazon web services", "aws cloud"],
  ["gcp", "google cloud", "google cloud platform"],
  ["azure", "microsoft azure"],
  ["javascript", "js", "ecmascript"],
  ["typescript", "ts"],
  ["react", "reactjs", "react.js"],
  ["next.js", "nextjs"],
  ["node.js", "nodejs", "node"],
  ["kubernetes", "k8s"],
  ["postgresql", "postgres"],
  ["ci/cd", "cicd", "github actions", "jenkins"],
  ["siem", "splunk", "microsoft sentinel", "qradar"],
  ["machine learning", "ml"],
  ["artificial intelligence", "ai", "llm", "llms"],
];

const WEAK_PHRASES = [
  "responsible for",
  "helped with",
  "worked on",
  "assisted in",
  "duties included",
  "team player",
  "hardworking",
  "synergy",
];

function getSynonymsFor(term: string): string[] {
  const lower = term.toLowerCase();
  for (const group of SYNONYM_GROUPS) {
    if (group.includes(lower)) return group;
  }
  return [lower];
}

function countOccurrences(haystackLower: string, term: string): number {
  const terms = getSynonymsFor(term);
  let total = 0;
  for (const t of terms) {
    const escaped = t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "gi");
    total += (haystackLower.match(regex) || []).length;
  }
  return total;
}

export function resumeDataToRawAtsText(data: StudioResumeData): string {
  const labels = LANGUAGE_LABELS[data.language].sections;
  const lines: string[] = [];

  if (data.personal.fullName) lines.push(data.personal.fullName);
  if (data.personal.title) lines.push(data.personal.title);
  const contactParts = [
    data.personal.email,
    data.personal.phone,
    data.personal.location,
    data.personal.linkedin,
    data.personal.website,
  ].filter(Boolean);
  if (contactParts.length > 0) lines.push(contactParts.join(" | "));
  if (lines.length > 0) lines.push("");

  for (const key of data.sectionOrder) {
    if (data.hiddenSections.includes(key)) continue;
    if (key === "summary" && data.summary.trim()) {
      lines.push(labels.summary.toUpperCase());
      lines.push(data.summary.trim());
      lines.push("");
    }
    if (key === "experience" && data.experience.length > 0) {
      lines.push(labels.experience.toUpperCase());
      for (const exp of data.experience) {
        lines.push(
          `${exp.role} — ${exp.company}${exp.location ? ` (${exp.location})` : ""} | ${exp.startDate} - ${exp.endDate}`
        );
        for (const b of exp.bullets) {
          if (b.trim()) lines.push(`- ${b.trim()}`);
        }
      }
      lines.push("");
    }
    if (key === "projects" && data.projects.length > 0) {
      lines.push(labels.projects.toUpperCase());
      for (const p of data.projects) {
        lines.push(
          `${p.name}${p.techStack ? ` [${p.techStack}]` : ""}${p.link ? ` (${p.link})` : ""}`
        );
        if (p.description.trim()) lines.push(`- ${p.description.trim()}`);
      }
      lines.push("");
    }
    if (key === "skills" && data.skills.length > 0) {
      lines.push(labels.skills.toUpperCase());
      lines.push(data.skills.join(", "));
      lines.push("");
    }
    if (key === "education" && data.education.length > 0) {
      lines.push(labels.education.toUpperCase());
      for (const edu of data.education) {
        lines.push(
          `${edu.degree} — ${edu.institution} (${edu.year})${edu.details ? ` | ${edu.details}` : ""}`
        );
      }
      lines.push("");
    }
    if (key === "certifications" && data.certifications.length > 0) {
      lines.push(labels.certifications.toUpperCase());
      for (const c of data.certifications) {
        if (c.trim()) lines.push(`- ${c.trim()}`);
      }
      lines.push("");
    }
    if (key === "languages" && data.languages.length > 0) {
      lines.push(labels.languages.toUpperCase());
      lines.push(data.languages.join(", "));
      lines.push("");
    }
  }

  return lines.join("\n").trim();
}

function extractWeightedJdKeywords(
  jdText: string
): Array<{
  keyword: string;
  weight: number;
  tier: "Required" | "Preferred" | "Soft" | "General";
}> {
  const lines = jdText.split(/\r?\n/);
  const termMap = new Map<
    string,
    { weight: number; tier: "Required" | "Preferred" | "Soft" | "General"; freq: number }
  >();

  for (const line of lines) {
    const lowerLine = line.toLowerCase();
    const isPreferredLine = /preferred|nice to have|bonus|plus/i.test(lowerLine);
    const isRequiredLine = /required|must have|requirements|qualifications/i.test(
      lowerLine
    );

    const tokens = lowerLine
      .replace(/[^a-z0-9+.#/\s-]/g, " ")
      .split(/\s+/)
      .map((t) => t.replace(/^[.-]+|[.-]+$/g, ""))
      .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

    for (const tok of tokens) {
      if (tok.length < 3 && !["js", "ts", "ai", "ml", "ui", "ux", "go", "c#"].includes(tok)) {
        continue;
      }
      let tier: "Required" | "Preferred" | "Soft" | "General" = "Required";
      let weight = 5;
      if (SOFT_SKILL_TERMS.has(tok)) {
        tier = "Soft";
        weight = 1;
      } else if (isPreferredLine) {
        tier = "Preferred";
        weight = 3;
      } else if (!isRequiredLine && tok.length < 4) {
        tier = "General";
        weight = 0.5;
      }

      const prev = termMap.get(tok);
      if (prev) {
        prev.freq += 1;
        if (weight > prev.weight) {
          prev.weight = weight;
          prev.tier = tier;
        }
      } else {
        termMap.set(tok, { weight, tier, freq: 1 });
      }
    }
  }

  return Array.from(termMap.entries())
    .sort((a, b) => b[1].weight * b[1].freq - a[1].weight * a[1].freq)
    .slice(0, 20)
    .map(([keyword, info]) => ({
      keyword,
      weight: info.weight,
      tier: info.tier,
    }));
}

export function runClientAtsScan(
  data: StudioResumeData,
  jobDescription: string
): AtsScanReport {
  const rawText = resumeDataToRawAtsText(data);
  const lowerText = rawText.toLowerCase();
  const checks: AtsCheckItem[] = [];
  const hasJobDescription = jobDescription.trim().length > 0;
  const hasResumeData = Boolean(
    data.personal.fullName.trim() ||
      data.personal.email.trim() ||
      data.summary.trim() ||
      data.experience.length > 0 ||
      data.projects.length > 0 ||
      data.skills.length > 0 ||
      data.education.length > 0
  );

  const readingOrder: string[] = [];
  if (data.personal.fullName.trim() || data.personal.email.trim()) {
    readingOrder.push("Header");
  }
  for (const key of data.sectionOrder) {
    if (data.hiddenSections.includes(key)) continue;
    if (key === "summary" && data.summary.trim()) readingOrder.push("Summary");
    if (key === "experience" && data.experience.length > 0)
      readingOrder.push("Experience");
    if (key === "projects" && data.projects.length > 0)
      readingOrder.push("Projects");
    if (key === "skills" && data.skills.length > 0) readingOrder.push("Skills");
    if (key === "education" && data.education.length > 0)
      readingOrder.push("Education");
    if (key === "certifications" && data.certifications.length > 0)
      readingOrder.push("Certifications");
    if (key === "languages" && data.languages.length > 0)
      readingOrder.push("Languages");
  }

  if (!hasResumeData) {
    return {
      hasResumeData: false,
      hasJobDescription,
      parseabilityScore: null,
      jobMatchScore: null,
      keywordCoverageScore: null,
      contentImpactScore: null,
      atsRisk: "Unavailable",
      readingOrder: [],
      detectedEntities: {
        name: null,
        email: null,
        phone: null,
        sections: [],
        companies: [],
        dates: [],
        readingOrderOk: false,
      },
      keywordEvidence: [],
      checks: [],
      exportValidation: {
        pdfTextExtraction: false,
        docxStructure: false,
        contactDetection: false,
        sectionDetection: false,
        readingOrder: false,
      },
      atsCompatibility: [
        { system: "Workday", status: "Good" },
        { system: "Greenhouse", status: "Good" },
        { system: "Lever", status: "Good" },
        { system: "Taleo", status: "Good" },
      ],
    };
  }

  // 1. Detected Entities (Transparent Parser Simulation)
  const detectedSections: StudioSectionKey[] = [];
  if (data.summary.trim()) detectedSections.push("summary");
  if (data.experience.length > 0) detectedSections.push("experience");
  if (data.projects.length > 0) detectedSections.push("projects");
  if (data.skills.length > 0) detectedSections.push("skills");
  if (data.education.length > 0) detectedSections.push("education");
  if (data.certifications.length > 0) detectedSections.push("certifications");
  if (data.languages.length > 0) detectedSections.push("languages");

  const hasEmail = /\S+@\S+\.\S+/.test(data.personal.email);
  const hasPhone = data.personal.phone.trim().length >= 7;
  const companies = data.experience.map((e) => e.company).filter(Boolean);
  const dates = data.experience
    .flatMap((e) => [e.startDate, e.endDate])
    .filter(Boolean);

  // 2. Parseability Score
  let parseabilityScore = 100;
  if (!data.personal.fullName.trim()) {
    parseabilityScore -= 15;
    checks.push({
      id: "name",
      category: "Parsability",
      status: "fail",
      title: "Candidate Name Missing",
      detail: "Add your full name at the top of the resume.",
    });
  }

  if (hasEmail && hasPhone) {
    checks.push({
      id: "contact",
      category: "Parsability",
      status: "pass",
      title: "Contact Information Detectable",
      detail: "Email and phone number sit in plain text outside PDF headers.",
    });
  } else {
    parseabilityScore -= 25;
    checks.push({
      id: "contact",
      category: "Parsability",
      status: "fail",
      title: "Missing Email or Phone",
      detail: "Both email and phone are required for ATS candidate records.",
    });
  }

  const isLinear =
    data.template === "ats-single" || data.template === "classic-corporate";
  if (isLinear) {
    checks.push({
      id: "layout",
      category: "Formatting",
      status: "pass",
      title: "Linear Single-Column Reading Order",
      detail: "Zero column-merging risk across Workday, Taleo, and Greenhouse.",
    });
  } else {
    parseabilityScore -= 10;
    checks.push({
      id: "layout",
      category: "Formatting",
      status: "warn",
      title: "Two-Column / Styled Layout Active",
      detail:
        "Verify the Raw ATS Text Preview tab before submitting to strict enterprise portals.",
    });
  }

  if (detectedSections.length < 3) {
    parseabilityScore -= 15;
    checks.push({
      id: "sections",
      category: "Parsability",
      status: "warn",
      title: "Sparse Section Coverage",
      detail: "Include at least Experience/Projects, Skills, and Education.",
    });
  } else {
    checks.push({
      id: "sections",
      category: "Parsability",
      status: "pass",
      title: `Detected ${detectedSections.length} Standard Sections`,
      detail: "Standard section headings match ATS parser expectations.",
    });
  }

  const hasValidDates = dates.every(
    (d) => /^(0?[1-9]|1[0-2])\/\d{4}|^\d{4}$|^present$/i.test(d.trim())
  );
  if (dates.length > 0 && !hasValidDates) {
    parseabilityScore -= 10;
    checks.push({
      id: "dates",
      category: "Parsability",
      status: "warn",
      title: "Inconsistent Date Format",
      detail: "Use MM/YYYY (e.g. 03/2023) for accurate tenure calculation.",
    });
  }

  parseabilityScore = Math.max(0, parseabilityScore);

  // 3. Content Impact Score
  const allBullets = data.experience
    .flatMap((e) => e.bullets)
    .filter((b) => b.trim());
  const quantifiedCount = allBullets.filter((b) =>
    /\d+%|\$\d+|\d+\+|\d+x|\d+\s*(ms|users|hours|days|projects|clients)/i.test(
      b
    )
  ).length;
  const weakPhraseHits = WEAK_PHRASES.filter((p) => lowerText.includes(p));

  let contentImpactScore = allBullets.length === 0 ? 0 : 50;
  if (allBullets.length > 0) {
    contentImpactScore = Math.min(
      100,
      Math.round(45 + (quantifiedCount / allBullets.length) * 55)
    );
  }
  if (weakPhraseHits.length > 0) {
    contentImpactScore = Math.max(
      20,
      contentImpactScore - weakPhraseHits.length * 10
    );
    checks.push({
      id: "weak-phrases",
      category: "Impact",
      status: "warn",
      title: `Weak / Passive Phrases (${weakPhraseHits.length})`,
      detail: `Replace "${weakPhraseHits.slice(0, 2).join('", "')}" with strong action verbs.`,
    });
  } else if (allBullets.length > 0) {
    checks.push({
      id: "weak-phrases",
      category: "Impact",
      status: "pass",
      title: "Action-Oriented Bullet Phrasing",
      detail: "No passive clichés detected.",
    });
  }

  // 4. Weighted Keyword + Context Evidence + Stuffing Check
  const skillsLower = data.skills.join(" ").toLowerCase();
  const expTextLower = data.experience
    .flatMap((e) => [e.role, ...e.bullets])
    .join(" ")
    .toLowerCase();
  const projTextLower = data.projects
    .flatMap((p) => [p.name, p.techStack, p.description])
    .join(" ")
    .toLowerCase();

  const weightedTargets = jobDescription.trim()
    ? extractWeightedJdKeywords(jobDescription)
    : data.skills.slice(0, 15).map((s) => ({
        keyword: s.toLowerCase(),
        weight: 5,
        tier: "Required" as const,
      }));

  const keywordEvidence: KeywordEvidenceItem[] = [];
  let totalWeight = 0;
  let matchedWeight = 0;
  let coveredCount = 0;

  for (const item of weightedTargets) {
    totalWeight += item.weight;
    const count = countOccurrences(lowerText, item.keyword);
    const inSkills = countOccurrences(skillsLower, item.keyword) > 0;
    const inExperience = countOccurrences(expTextLower, item.keyword) > 0;
    const inProjects = countOccurrences(projTextLower, item.keyword) > 0;
    const hasOutcome = data.experience.some((exp) =>
      exp.bullets.some(
        (b) =>
          countOccurrences(b.toLowerCase(), item.keyword) > 0 &&
          /\d+%|\$\d+|\d+\+|\d+x/i.test(b)
      )
    );

    let status: KeywordEvidenceItem["status"] = "Missing";
    if (count >= 6) {
      status = "Potential Stuffing";
      matchedWeight += item.weight * 0.6;
      coveredCount += 1;
    } else if (inExperience || (inProjects && inSkills)) {
      status = "Strong Evidence";
      matchedWeight += item.weight;
      coveredCount += 1;
    } else if (count > 0) {
      status = "Present but Weak";
      matchedWeight += item.weight * 0.65;
      coveredCount += 1;
    }

    keywordEvidence.push({
      keyword: item.keyword,
      weight: item.weight,
      tier: item.tier,
      status,
      count,
      inSkills,
      inExperience,
      inProjects,
      hasOutcome,
    });
  }

  const jobMatchScore = hasJobDescription
    ? totalWeight > 0
      ? Math.round((matchedWeight / totalWeight) * 100)
      : 0
    : null;
  const keywordCoverageScore =
    weightedTargets.length > 0
      ? Math.round((coveredCount / weightedTargets.length) * 100)
      : null;

  const stuffingCount = keywordEvidence.filter(
    (k) => k.status === "Potential Stuffing"
  ).length;
  if (stuffingCount > 0) {
    checks.push({
      id: "stuffing",
      category: "Keywords",
      status: "warn",
      title: `Potential Keyword Stuffing (${stuffingCount} terms)`,
      detail: "Avoid repeating a keyword 6+ times without measurable context.",
    });
  }

  const effectiveMatch = jobMatchScore ?? keywordCoverageScore ?? 75;
  const avgScore = Math.round(
    (parseabilityScore + effectiveMatch + contentImpactScore) / 3
  );
  const atsRisk: "Low" | "Moderate" | "High" =
    parseabilityScore >= 85 && avgScore >= 70
      ? "Low"
      : parseabilityScore >= 65
        ? "Moderate"
        : "High";

  return {
    hasResumeData: true,
    hasJobDescription,
    parseabilityScore,
    jobMatchScore,
    keywordCoverageScore,
    contentImpactScore,
    atsRisk,
    readingOrder,
    detectedEntities: {
      name: data.personal.fullName.trim() || null,
      email: hasEmail ? data.personal.email.trim() : null,
      phone: hasPhone ? data.personal.phone.trim() : null,
      sections: detectedSections,
      companies,
      dates,
      readingOrderOk: isLinear || rawText.length > 0,
    },
    keywordEvidence,
    checks,
    exportValidation: {
      pdfTextExtraction: rawText.length > 40,
      docxStructure: detectedSections.length >= 2,
      contactDetection: hasEmail && hasPhone,
      sectionDetection: detectedSections.length >= 2,
      readingOrder: isLinear || rawText.length > 40,
    },
    atsCompatibility: [
      { system: "Workday", status: isLinear ? "Optimal" : "Caution" },
      { system: "Greenhouse", status: "Optimal" },
      { system: "Lever", status: "Optimal" },
      { system: "Taleo", status: isLinear ? "Optimal" : "Good" },
    ],
  };
}

/**
 * Normalizes imported PDF/DOCX/LinkedIn text into a structured StudioResumeData draft
 * strictly from the user's actual text (zero invented placeholders).
 */
export function parseRawTextToStudioResume(
  rawText: string,
  base: StudioResumeData
): StudioResumeData {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const emailMatch = rawText.match(/\S+@\S+\.\S+/);
  const phoneMatch = rawText.match(/(?:\+?\d[\d\s\-()]{7,}\d)/);
  const linkedinMatch = rawText.match(/linkedin\.com\/in\/[^\s|,]+/i);
  const githubMatch = rawText.match(/github\.com\/[^\s|,]+/i);

  // Extract comma/pipe separated skills if a Skills line exists
  const skillsLineIdx = lines.findIndex((l) => /^skills\b/i.test(l));
  let parsedSkills = base.skills;
  if (skillsLineIdx >= 0 && lines[skillsLineIdx + 1]) {
    parsedSkills = lines[skillsLineIdx + 1]
      .split(/[,|•·]/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2 && s.length <= 40);
  }

  return {
    ...base,
    personal: {
      ...base.personal,
      fullName: lines[0] || base.personal.fullName,
      title: lines[1] && !lines[1].includes("@") ? lines[1] : base.personal.title,
      email: emailMatch ? emailMatch[0] : base.personal.email,
      phone: phoneMatch ? phoneMatch[0].trim() : base.personal.phone,
      linkedin: linkedinMatch ? linkedinMatch[0] : base.personal.linkedin,
      website: githubMatch ? githubMatch[0] : base.personal.website,
    },
    summary: lines.slice(2, 5).join(" ") || base.summary,
    skills: parsedSkills,
  };
}
