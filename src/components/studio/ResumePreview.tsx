"use client";

import { resumeDataToRawAtsText } from "@/lib/studio-ats";
import {
  COLOR_THEMES,
  LANGUAGE_LABELS,
  type StudioResumeData,
  type StudioSectionKey,
} from "@/types/resume-studio";

interface ResumePreviewProps {
  data: StudioResumeData;
  viewMode: "visual" | "raw-ats";
}

export function ResumePreview({ data, viewMode }: ResumePreviewProps) {
  if (viewMode === "raw-ats") {
    return (
      <div className="rounded-2xl border border-[#26262B] bg-[#0B0B0D] p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between border-b border-[#26262B] pb-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#E5C158]">
            Raw ATS Parser Text Stream (Workday / Greenhouse / Taleo View)
          </span>
          <span className="text-xs text-[#A1A1AA]">Linear Reading Order</span>
        </div>
        <pre className="max-h-[780px] overflow-y-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#D4D4D8]">
          {resumeDataToRawAtsText(data)}
        </pre>
      </div>
    );
  }

  const theme = COLOR_THEMES[data.color];
  const langMeta = LANGUAGE_LABELS[data.language];
  const labels = langMeta.sections;
  const isRtl = Boolean(langMeta.rtl);
  const hasAnyContent = Boolean(
    data.personal.fullName.trim() ||
      data.personal.email.trim() ||
      data.summary.trim() ||
      data.experience.length > 0 ||
      data.projects.length > 0 ||
      data.skills.length > 0 ||
      data.education.length > 0
  );

  if (!hasAnyContent) {
    return (
      <div className="mx-auto flex min-h-[420px] w-full max-w-[820px] flex-col items-center justify-center rounded-xl border border-dashed border-[#26262B] bg-[#0E0E10] p-8 text-center text-[#A1A1AA]">
        <p className="text-base font-semibold text-[#FAFAFA]">
          Your Resume Canvas is Empty (Zero Fake Defaults)
        </p>
        <p className="mt-2 max-w-md text-xs leading-relaxed sm:text-sm">
          Start typing in the Builder on the left, click{" "}
          <strong className="text-[#E5C158]">Import PDF/DOCX</strong>, or click{" "}
          <strong className="text-[#E5C158]">Import LinkedIn</strong> to
          populate your real career data.
        </p>
      </div>
    );
  }
  const sizeClass =
    data.fontSize === "sm"
      ? "text-[11px]"
      : data.fontSize === "lg"
        ? "text-[13.5px]"
        : "text-[12.5px]";

  const isTwoCol =
    data.template === "modern-grid" || data.template === "creative-accent";
  const sidebarKeys: StudioSectionKey[] = ["skills", "education", "certifications", "languages"];

  const renderSection = (key: StudioSectionKey) => {
    if (data.hiddenSections.includes(key)) return null;

    if (key === "summary" && data.summary.trim()) {
      return (
        <section key={key} className="mb-4">
          <h2
            className="mb-1.5 border-b pb-0.5 text-xs font-bold uppercase tracking-wider"
            style={{ color: theme.accentHex, borderColor: `${theme.accentHex}40` }}
          >
            {labels.summary}
          </h2>
          <p className="leading-relaxed text-zinc-700">{data.summary}</p>
        </section>
      );
    }

    if (key === "experience" && data.experience.length > 0) {
      return (
        <section key={key} className="mb-4">
          <h2
            className="mb-2 border-b pb-0.5 text-xs font-bold uppercase tracking-wider"
            style={{ color: theme.accentHex, borderColor: `${theme.accentHex}40` }}
          >
            {labels.experience}
          </h2>
          <div className="space-y-3">
            {data.experience.map((exp) => (
              <div key={exp.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-bold text-zinc-900">
                    {exp.role || "Role"}{" "}
                    <span className="font-semibold text-zinc-600">
                      — {exp.company || "Company"}
                    </span>
                  </h3>
                  <span className="text-[11px] font-medium text-zinc-500">
                    {exp.startDate} – {exp.endDate}
                  </span>
                </div>
                {exp.location && (
                  <p className="text-[11px] text-zinc-500">{exp.location}</p>
                )}
                <ul className="mt-1 list-disc space-y-1 pl-4 text-zinc-700">
                  {exp.bullets
                    .filter((b) => b.trim())
                    .map((b, i) => (
                      <li key={i} className="leading-snug">
                        {b}
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (key === "projects" && data.projects.length > 0) {
      return (
        <section key={key} className="mb-4">
          <h2
            className="mb-2 border-b pb-0.5 text-xs font-bold uppercase tracking-wider"
            style={{ color: theme.accentHex, borderColor: `${theme.accentHex}40` }}
          >
            {labels.projects}
          </h2>
          <div className="space-y-2.5">
            {data.projects.map((p) => (
              <div key={p.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-bold text-zinc-900">{p.name}</span>
                  {p.techStack && (
                    <span className="text-[11px] font-medium text-zinc-500">
                      {p.techStack}
                    </span>
                  )}
                </div>
                {p.description && (
                  <p className="mt-0.5 leading-snug text-zinc-700">
                    {p.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (key === "skills" && data.skills.length > 0) {
      return (
        <section key={key} className="mb-4">
          <h2
            className="mb-1.5 border-b pb-0.5 text-xs font-bold uppercase tracking-wider"
            style={{ color: theme.accentHex, borderColor: `${theme.accentHex}40` }}
          >
            {labels.skills}
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {data.skills.map((skill, idx) => (
              <span
                key={idx}
                className="rounded px-2 py-0.5 text-[11px] font-medium text-zinc-800"
                style={{ backgroundColor: theme.subtleBg }}
              >
                {skill}
              </span>
            ))}
          </div>
        </section>
      );
    }

    if (key === "education" && data.education.length > 0) {
      return (
        <section key={key} className="mb-4">
          <h2
            className="mb-1.5 border-b pb-0.5 text-xs font-bold uppercase tracking-wider"
            style={{ color: theme.accentHex, borderColor: `${theme.accentHex}40` }}
          >
            {labels.education}
          </h2>
          <div className="space-y-2">
            {data.education.map((edu) => (
              <div key={edu.id}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-bold text-zinc-900">{edu.degree}</span>
                  <span className="text-[11px] text-zinc-500">{edu.year}</span>
                </div>
                <p className="text-zinc-700">{edu.institution}</p>
                {edu.details && (
                  <p className="text-[11px] text-zinc-500">{edu.details}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (key === "certifications" && data.certifications.length > 0) {
      return (
        <section key={key} className="mb-4">
          <h2
            className="mb-1.5 border-b pb-0.5 text-xs font-bold uppercase tracking-wider"
            style={{ color: theme.accentHex, borderColor: `${theme.accentHex}40` }}
          >
            {labels.certifications}
          </h2>
          <ul className="list-disc space-y-1 pl-4 text-zinc-700">
            {data.certifications
              .filter((c) => c.trim())
              .map((c, i) => (
                <li key={i}>{c}</li>
              ))}
          </ul>
        </section>
      );
    }

    if (key === "languages" && data.languages.length > 0) {
      return (
        <section key={key} className="mb-2">
          <h2
            className="mb-1.5 border-b pb-0.5 text-xs font-bold uppercase tracking-wider"
            style={{ color: theme.accentHex, borderColor: `${theme.accentHex}40` }}
          >
            {labels.languages}
          </h2>
          <p className="text-zinc-700">{data.languages.join(" • ")}</p>
        </section>
      );
    }

    return null;
  };

  const mainKeys = isTwoCol
    ? data.sectionOrder.filter((k) => !sidebarKeys.includes(k))
    : data.sectionOrder;
  const sideKeys = isTwoCol
    ? data.sectionOrder.filter((k) => sidebarKeys.includes(k))
    : [];

  return (
    <div
      id="resume-studio-sheet"
      dir={isRtl ? "rtl" : "ltr"}
      className={`mx-auto w-full max-w-[820px] rounded-xl bg-white p-7 text-zinc-900 shadow-2xl print:max-w-none print:rounded-none print:p-0 print:shadow-none sm:p-9 ${sizeClass} ${
        data.template === "classic-corporate" ? "font-serif" : "font-sans"
      }`}
    >
      {/* Header */}
      <header
        className={`mb-5 pb-4 ${
          data.template === "creative-accent"
            ? "rounded-xl p-5 text-white"
            : "border-b-2"
        }`}
        style={
          data.template === "creative-accent"
            ? { backgroundColor: theme.primaryHex }
            : { borderColor: theme.accentHex }
        }
      >
        <h1
          className={`text-2xl font-bold tracking-tight ${
            data.template === "creative-accent"
              ? "text-white"
              : "text-zinc-950"
          }`}
        >
          {data.personal.fullName || "Your Full Name"}
        </h1>
        {data.personal.title && (
          <p
            className="mt-0.5 text-sm font-semibold"
            style={{
              color:
                data.template === "creative-accent"
                  ? "#F3D77A"
                  : theme.accentHex,
            }}
          >
            {data.personal.title}
          </p>
        )}
        <p
          className={`mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] ${
            data.template === "creative-accent"
              ? "text-zinc-200"
              : "text-zinc-600"
          }`}
        >
          {[
            data.personal.email,
            data.personal.phone,
            data.personal.location,
            data.personal.linkedin,
            data.personal.website,
          ]
            .filter(Boolean)
            .map((item, idx) => (
              <span key={idx}>{item}</span>
            ))}
        </p>
      </header>

      {/* Body */}
      {isTwoCol ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-12">
          <div className="sm:col-span-8">{mainKeys.map(renderSection)}</div>
          <aside
            className="rounded-lg p-3.5 sm:col-span-4"
            style={{ backgroundColor: theme.subtleBg }}
          >
            {sideKeys.map(renderSection)}
          </aside>
        </div>
      ) : (
        <div>{mainKeys.map(renderSection)}</div>
      )}
    </div>
  );
}
