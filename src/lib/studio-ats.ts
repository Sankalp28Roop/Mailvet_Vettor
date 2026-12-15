import {
  LANGUAGE_LABELS,
  type AtsCheckItem,
  type AtsScanReport,
  type StudioResumeData,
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
]);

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

export function resumeDataToRawAtsText(data: StudioResumeData): string {
  const labels = LANGUAGE_LABELS[data.language].sections;
  const lines: string[] = [];

  lines.push(data.personal.fullName || "Candidate Name");
  if (data.personal.title) lines.push(data.personal.title);
  const contactParts = [
    data.personal.email,
    data.personal.phone,
    data.personal.location,
    data.personal.linkedin,
    data.personal.website,
  ].filter(Boolean);
  if (contactParts.length > 0) lines.push(contactParts.join(" | "));
  lines.push("");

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

function extractJdKeywords(jdText: string): string[] {
  const tokens = jdText
    .toLowerCase()
    .replace(/[^a-z0-9+.#/\s-]/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^[.-]+|[.-]+$/g, ""))
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));

  const freq = new Map<string, number>();
  for (const tok of tokens) {
    freq.set(tok, (freq.get(tok) ?? 0) + 1);
  }

  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 22)
    .map(([word]) => word);
}

export function runClientAtsScan(
  data: StudioResumeData,
  jobDescription: string
): AtsScanReport {
  const rawText = resumeDataToRawAtsText(data);
  const lowerText = rawText.toLowerCase();
  const checks: AtsCheckItem[] = [];

  // 1. Parsability & Contact Checks
  let parsabilityScore = 100;
  const hasEmail = /\S+@\S+\.\S+/.test(data.personal.email);
  const hasPhone = data.personal.phone.trim().length >= 7;

  if (hasEmail && hasPhone) {
    checks.push({
      id: "contact",
      category: "Parsability",
      status: "pass",
      title: "Contact Information Detectable",
      detail: "Email and phone number are in plain text outside PDF headers.",
    });
  } else {
    parsabilityScore -= 25;
    checks.push({
      id: "contact",
      category: "Parsability",
      status: "fail",
      title: "Missing Email or Phone",
      detail: "Add both email and phone number so ATS recruiters can reach you.",
    });
  }

  if (data.template === "ats-single" || data.template === "classic-corporate") {
    checks.push({
      id: "layout",
      category: "Formatting",
      status: "pass",
      title: "Single-Column Linear Reading Order",
      detail: "Optimal for Workday, Taleo, Greenhouse, and Lever parsers.",
    });
  } else {
    parsabilityScore -= 10;
    checks.push({
      id: "layout",
      category: "Formatting",
      status: "warn",
      title: "Multi-Column / Styled Layout Selected",
      detail:
        "Modern grids look great to humans; verify the Raw ATS Text tab for strict Workday/Taleo portals.",
    });
  }

  // Date format check
  const allDates = data.experience.flatMap((e) => [e.startDate, e.endDate]);
  const hasValidDates = allDates.every(
    (d) => !d || /^(0?[1-9]|1[0-2])\/\d{4}|^\d{4}$|^present$/i.test(d.trim())
  );
  if (hasValidDates) {
    checks.push({
      id: "dates",
      category: "Parsability",
      status: "pass",
      title: "Consistent Date Formatting",
      detail: "Dates follow standard MM/YYYY or YYYY formats.",
    });
  } else {
    parsabilityScore -= 10;
    checks.push({
      id: "dates",
      category: "Parsability",
      status: "warn",
      title: "Inconsistent Date Format",
      detail: "Prefer MM/YYYY (e.g. 03/2023) so ATS timelines calculate tenure accurately.",
    });
  }

  // 2. Impact & Bullet Quality (Resume Worded style)
  const allBullets = data.experience.flatMap((e) => e.bullets).filter((b) => b.trim());
  const quantifiedCount = allBullets.filter((b) =>
    /\d+%|\$\d+|\d+\+|\d+x|\d+\s*(ms|users|hours|days|projects|clients)/i.test(b)
  ).length;
  const weakPhraseHits = WEAK_PHRASES.filter((p) => lowerText.includes(p));

  let impactScore = 55;
  if (allBullets.length > 0) {
    const ratio = quantifiedCount / allBullets.length;
    impactScore = Math.min(100, Math.round(50 + ratio * 50));
  }
  if (weakPhraseHits.length > 0) {
    impactScore = Math.max(25, impactScore - weakPhraseHits.length * 10);
    checks.push({
      id: "weak-phrases",
      category: "Impact",
      status: "warn",
      title: `Weak / Passive Phrases Detected (${weakPhraseHits.length})`,
      detail: `Replace phrases like "${weakPhraseHits.slice(0, 2).join('", "')}" with strong action verbs.`,
    });
  } else {
    checks.push({
      id: "weak-phrases",
      category: "Impact",
      status: "pass",
      title: "Action-Oriented Bullet Tone",
      detail: "No generic clichés or passive filler phrases detected.",
    });
  }

  if (quantifiedCount >= Math.max(1, Math.floor(allBullets.length / 2))) {
    checks.push({
      id: "metrics",
      category: "Impact",
      status: "pass",
      title: "Strong Measurable Metrics",
      detail: `${quantifiedCount} of ${allBullets.length} experience bullets include concrete numbers.`,
    });
  } else {
    checks.push({
      id: "metrics",
      category: "Impact",
      status: "warn",
      title: "Add More Quantified Outcomes",
      detail: `Only ${quantifiedCount} of ${allBullets.length} bullets contain metrics (%, $, latency, scale).`,
    });
  }

  // 3. Keyword Matching & Stuffing Detection (Jobscan style)
  const jdKeywords = jobDescription.trim()
    ? extractJdKeywords(jobDescription)
    : data.skills.map((s) => s.toLowerCase());

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];
  const stuffingWarnings: string[] = [];

  for (const kw of jdKeywords) {
    const regex = new RegExp(
      `\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
      "gi"
    );
    const count = (lowerText.match(regex) || []).length;
    if (count > 0) {
      matchedKeywords.push(kw);
      if (count >= 7) {
        stuffingWarnings.push(`"${kw}" repeated ${count}x (risk of keyword stuffing)`);
      }
    } else {
      missingKeywords.push(kw);
    }
  }

  const keywordScore =
    jdKeywords.length > 0
      ? Math.round((matchedKeywords.length / jdKeywords.length) * 100)
      : 75;

  if (stuffingWarnings.length > 0) {
    checks.push({
      id: "stuffing",
      category: "Keywords",
      status: "warn",
      title: "Potential Keyword Stuffing",
      detail: stuffingWarnings.join("; "),
    });
  } else if (jobDescription.trim()) {
    checks.push({
      id: "kw-density",
      category: "Keywords",
      status: keywordScore >= 70 ? "pass" : "warn",
      title: `JD Keyword Match: ${keywordScore}%`,
      detail: `${matchedKeywords.length} of ${jdKeywords.length} key JD terms found naturally in context.`,
    });
  }

  const overallScore = Math.round(
    parsabilityScore * 0.3 + impactScore * 0.3 + keywordScore * 0.4
  );

  const isLinear =
    data.template === "ats-single" || data.template === "classic-corporate";

  return {
    overallScore,
    keywordScore,
    impactScore,
    parsabilityScore,
    matchedKeywords,
    missingKeywords,
    stuffingWarnings,
    checks,
    atsCompatibility: [
      { system: "Workday", status: isLinear ? "Optimal" : "Caution" },
      { system: "Greenhouse", status: "Optimal" },
      { system: "Lever", status: "Optimal" },
      { system: "Taleo", status: isLinear ? "Optimal" : "Good" },
    ],
  };
}
