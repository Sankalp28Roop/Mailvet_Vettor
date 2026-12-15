"use client";

import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  Code2,
  Compass,
  Download,
  ExternalLink,
  Lightbulb,
  Loader2,
  LogIn,
  LogOut,
  Plus,
  Rocket,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useAppLanguage } from "@/components/LanguageProvider";
import {
  generateTopicLessonClient,
  generateUpskillingRoadmapClient,
  getSampleDemoRoadmap,
  getSampleTopicLesson,
} from "@/lib/client-gemini";
import { isMinor } from "@/lib/compliance";
import {
  loadRoadmapsLocally,
  saveRoadmapsLocally,
  type LocalAiConfig,
} from "@/lib/local-vault";
import { lockMinorTracking } from "@/lib/privacy-consent";
import type {
  RoadmapTopic,
  StudentRoadmap,
  TopicLesson,
  TopicStatus,
} from "@/lib/roadmap-store";
import type { PublicStudent } from "@/lib/student-auth";

interface RoadmapTrackerTabProps {
  resumeText: string;
  aiConfig: LocalAiConfig;
  suggestedRole?: string;
  suggestedSkills?: string[];
  onRequireAiKey: (reason: string) => void;
}

const MIN_STUDY_SECONDS = 120; // 2 minutes required before completion/progress
const STUDY_TIMERS_KEY = "mailvet_study_timers_v1";
const EXTERNAL_STUDY_KEY = "mailvet_external_study_v1";

function formatMmSs(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

const STATUS_META: Record<
  TopicStatus,
  { label: string; badgeClass: string }
> = {
  not_started: {
    label: "Not Started",
    badgeClass: "border-[#26262B] bg-[#141417] text-[#A1A1AA]",
  },
  in_progress: {
    label: "In Progress",
    badgeClass: "border-[#E5C158]/50 bg-[#E5C158]/15 text-[#F3D77A]",
  },
  completed: {
    label: "Completed",
    badgeClass: "border-emerald-500/40 bg-emerald-950/40 text-emerald-300",
  },
};

export function RoadmapTrackerTab({
  resumeText,
  aiConfig,
  suggestedRole = "",
  suggestedSkills = [],
  onRequireAiKey,
}: RoadmapTrackerTabProps) {
  const [student, setStudent] = useState<PublicStudent | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [parentName, setParentName] = useState("");
  const [parentEmail, setParentEmail] = useState("");
  const [parentPhone, setParentPhone] = useState("");
  const [pendingConsentMsg, setPendingConsentMsg] = useState<string | null>(
    null
  );
  const [pendingConsentUrl, setPendingConsentUrl] = useState<string | null>(
    null
  );
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const { lang } = useAppLanguage();

  const [roadmaps, setRoadmaps] = useState<StudentRoadmap[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(null);
  const [loadingLessonId, setLoadingLessonId] = useState<string | null>(null);
  const [lessonError, setLessonError] = useState<string | null>(null);
  const [studySecondsByTopic, setStudySecondsByTopic] = useState<
    Record<string, number>
  >({});

  const [subjectInput, setSubjectInput] = useState(suggestedRole);
  const [skillsInput, setSkillsInput] = useState(suggestedSkills.join(", "));
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const flashNotice = (msg: string) => {
    setSyncNotice(msg);
    setTimeout(() => setSyncNotice(null), 3000);
  };

  const fetchAccountRoadmaps = useCallback(async () => {
    try {
      const res = await fetch("/api/roadmap/progress", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { roadmaps?: StudentRoadmap[] };
      if (Array.isArray(data.roadmaps)) {
        setRoadmaps(data.roadmaps);
        void saveRoadmapsLocally(data.roadmaps);
        if (data.roadmaps.length > 0) {
          setSelectedId((prev) => prev || data.roadmaps![0].id);
        }
      }
    } catch {
      // Fall back to local IndexedDB copy
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [localList, authRes] = await Promise.all([
          loadRoadmapsLocally(),
          fetch("/api/roadmap/auth", { cache: "no-store" }),
        ]);
        if (!active) return;

        if (localList.length > 0) {
          setRoadmaps(localList);
          setSelectedId(localList[0].id);
        }

        if (authRes.ok) {
          const data = (await authRes.json()) as {
            student: PublicStudent | null;
          };
          setStudent(data.student);
          if (data.student) {
            await fetchAccountRoadmaps();
          }
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [fetchAccountRoadmaps]);

  const minorDetected = Boolean(dateOfBirth && isMinor(dateOfBirth));

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setPendingConsentMsg(null);
    setPendingConsentUrl(null);

    if (authMode === "register") {
      if (!dateOfBirth) {
        setAuthError("Please enter your Date of Birth for age verification.");
        return;
      }
      if (isMinor(dateOfBirth)) {
        lockMinorTracking();
        if (
          !parentName.trim() ||
          !parentEmail.trim().includes("@") ||
          parentPhone.trim().length < 7
        ) {
          setAuthError(
            "You need verifiable parental consent to continue. Please fill in your Parent/Guardian Name, Email, and Phone."
          );
          return;
        }
      }
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch("/api/roadmap/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: authMode,
          email,
          name,
          password,
          ...(authMode === "register"
            ? {
                dateOfBirth,
                marketingOptIn: minorDetected ? false : marketingOptIn,
                ...(minorDetected
                  ? { parentName, parentEmail, parentPhone }
                  : {}),
              }
            : {}),
        }),
      });
      let data: {
        student?: PublicStudent;
        pendingParentalConsent?: boolean;
        consentUrl?: string;
        message?: string;
        error?: string;
      } = {};
      try {
        data = (await res.json()) as typeof data;
      } catch {
        setAuthError(
          `Server returned status ${res.status}. Please refresh and try again.`
        );
        return;
      }

      if (res.status === 202 && data.pendingParentalConsent) {
        setPendingConsentMsg(
          data.message ||
            "Parental consent request created. Please have your parent approve."
        );
        setPendingConsentUrl(data.consentUrl ?? null);
        return;
      }

      if (!res.ok || !data.student) {
        setAuthError(data.error || `Authentication failed (${res.status}).`);
        return;
      }
      setStudent(data.student);
      setPassword("");

      // Sync any locally created roadmaps up to the newly signed-in account
      try {
        const localExisting = await loadRoadmapsLocally();
        await fetchAccountRoadmaps();
        if (localExisting.length > 0 && authMode === "register") {
          for (const rm of localExisting) {
            await fetch("/api/roadmap/progress", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ roadmap: rm }),
            });
          }
          await fetchAccountRoadmaps();
        }
      } catch {
        // Keep local IndexedDB roadmaps if post-login sync fails
      }
      flashNotice(`Signed in as ${data.student.email} — progress synced.`);
    } catch (err) {
      setAuthError(
        err instanceof Error && err.message
          ? `Connection error: ${err.message}`
          : "Network error while signing in. Please check your connection and try again."
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/roadmap/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    setStudent(null);
    flashNotice("Signed out. Local copy remains in your browser.");
  };

  const handleDownloadMyData = async () => {
    try {
      const res = await fetch("/api/roadmap/account", { cache: "no-store" });
      if (!res.ok) return;
      const jsonText = await res.text();
      const blob = new Blob([jsonText], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mailvet-my-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      flashNotice("Downloaded your account & roadmap data as JSON.");
    } catch {
      setAuthError("Failed to export your data.");
    }
  };

  const handleDeleteAccount = async () => {
    if (
      !window.confirm(
        "Permanently delete your student account and saved roadmap progress from MailVet?"
      )
    ) {
      return;
    }
    setDeletingAccount(true);
    try {
      const res = await fetch("/api/roadmap/account", { method: "DELETE" });
      if (!res.ok) {
        setAuthError("Could not delete account.");
        return;
      }
      setStudent(null);
      setRoadmaps([]);
      setSelectedId(null);
      await saveRoadmapsLocally([]);
      flashNotice("Your account and roadmap data have been permanently deleted.");
    } catch {
      setAuthError("Network error deleting account.");
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleGenerateRoadmap = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenError(null);
    const subject = subjectInput.trim() || "Software Engineering Upskilling";
    const parsedSkills = skillsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const hasAi =
      aiConfig.provider === "ollama" || aiConfig.geminiKey.trim().length > 0;

    setIsGenerating(true);
    try {
      const created = hasAi
        ? await generateUpskillingRoadmapClient(
            subject,
            parsedSkills,
            resumeText,
            aiConfig,
            lang
          )
        : getSampleDemoRoadmap(subject, parsedSkills);

      const nextList = [created, ...roadmaps];
      setRoadmaps(nextList);
      setSelectedId(created.id);
      await saveRoadmapsLocally(nextList);

      if (student) {
        await fetch("/api/roadmap/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ roadmap: created }),
        });
        flashNotice("Roadmap saved to your student account.");
      } else {
        flashNotice(
          hasAi
            ? "Roadmap generated locally. Sign in above to bind it to your account."
            : "Demo roadmap created (add your Gemini key for custom AI roadmaps)."
        );
      }
      setSubjectInput("");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to generate roadmap.";
      if (msg === "GEMINI_KEY_MISSING") {
        onRequireAiKey("Enter your Gemini API key to generate custom roadmaps.");
      } else {
        setGenError(msg);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleTopicStatusChange = useCallback(
    async (
      roadmapId: string,
      topicId: string,
      nextStatus: TopicStatus,
      bypassTimerCheck = false
    ) => {
      if (nextStatus === "completed" && !bypassTimerCheck) {
        const elapsed = studySecondsByTopic[topicId] ?? 0;
        if (elapsed < MIN_STUDY_SECONDS) {
          const remaining = formatMmSs(MIN_STUDY_SECONDS - elapsed);
          flashNotice(
            `Spend at least 2:00 studying this topic (or on its external link) before completing (${remaining} left).`
          );
          return;
        }
      }

      const now = new Date().toISOString();
      setRoadmaps((prev) => {
        const updatedList = prev.map((rm) => {
          if (rm.id !== roadmapId) return rm;
          return {
            ...rm,
            updatedAt: now,
            topics: rm.topics.map((t) =>
              t.id === topicId ? { ...t, status: nextStatus, updatedAt: now } : t
            ),
          };
        });
        void saveRoadmapsLocally(updatedList);
        return updatedList;
      });

      if (student) {
        try {
          await fetch("/api/roadmap/progress", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ roadmapId, topicId, status: nextStatus }),
          });
          flashNotice("Progress saved to your account.");
        } catch {
          // Already saved locally in IndexedDB
        }
      }
    },
    [student, studySecondsByTopic]
  );

  // Load persisted per-topic study timers on mount
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const raw = localStorage.getItem(STUDY_TIMERS_KEY);
        if (raw) {
          setStudySecondsByTopic(JSON.parse(raw) as Record<string, number>);
        }
      } catch {
        // Ignore storage errors
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Track active study time while a topic explanation is open
  useEffect(() => {
    if (!expandedTopicId || !selectedId) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setStudySecondsByTopic((prev) => {
        const nextVal = (prev[expandedTopicId] ?? 0) + 1;
        const next = { ...prev, [expandedTopicId]: nextVal };
        try {
          localStorage.setItem(STUDY_TIMERS_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        if (nextVal === MIN_STUDY_SECONDS) {
          void handleTopicStatusChange(
            selectedId,
            expandedTopicId,
            "completed",
            true
          );
          flashNotice("2:00 study time reached — topic marked Completed!");
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [expandedTopicId, selectedId, handleTopicStatusChange]);

  // Track time spent on external website when returning to MailVet
  useEffect(() => {
    const syncExternalStudyTime = () => {
      if (document.visibilityState === "hidden") return;
      try {
        const raw = localStorage.getItem(EXTERNAL_STUDY_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as {
          roadmapId: string;
          topicId: string;
          openedAt: number;
        };
        localStorage.removeItem(EXTERNAL_STUDY_KEY);
        const elapsedSec = Math.max(
          0,
          Math.floor((Date.now() - parsed.openedAt) / 1000)
        );
        if (elapsedSec <= 0) return;

        setStudySecondsByTopic((prev) => {
          const nextVal = (prev[parsed.topicId] ?? 0) + elapsedSec;
          const next = { ...prev, [parsed.topicId]: nextVal };
          try {
            localStorage.setItem(STUDY_TIMERS_KEY, JSON.stringify(next));
          } catch {
            // Ignore storage errors
          }
          if (nextVal >= MIN_STUDY_SECONDS) {
            void handleTopicStatusChange(
              parsed.roadmapId,
              parsed.topicId,
              "completed",
              true
            );
            flashNotice(
              `Spent ${formatMmSs(nextVal)} studying — topic marked Completed!`
            );
          } else {
            flashNotice(
              `Logged ${formatMmSs(elapsedSec)} on external guide (${formatMmSs(
                MIN_STUDY_SECONDS - nextVal
              )} left for completion).`
            );
          }
          return next;
        });
      } catch {
        // Ignore storage errors
      }
    };

    document.addEventListener("visibilitychange", syncExternalStudyTime);
    window.addEventListener("focus", syncExternalStudyTime);
    return () => {
      document.removeEventListener("visibilitychange", syncExternalStudyTime);
      window.removeEventListener("focus", syncExternalStudyTime);
    };
  }, [handleTopicStatusChange]);

  const handleDeleteRoadmap = async (roadmapId: string) => {
    const filtered = roadmaps.filter((r) => r.id !== roadmapId);
    setRoadmaps(filtered);
    await saveRoadmapsLocally(filtered);
    if (selectedId === roadmapId) {
      setSelectedId(filtered[0]?.id ?? null);
    }
    if (student) {
      await fetch(`/api/roadmap/progress?id=${encodeURIComponent(roadmapId)}`, {
        method: "DELETE",
      });
    }
  };

  const handleStudyTopic = async (
    roadmap: StudentRoadmap,
    topic: RoadmapTopic,
    forceRegenerate = false
  ) => {
    setLessonError(null);
    if (!forceRegenerate && expandedTopicId === topic.id) {
      setExpandedTopicId(null);
      return;
    }

    setExpandedTopicId(topic.id);
    if (topic.lesson && !forceRegenerate) {
      return;
    }

    const hasAi =
      aiConfig.provider === "ollama" || aiConfig.geminiKey.trim().length > 0;
    setLoadingLessonId(topic.id);

    try {
      const lesson: TopicLesson = hasAi
        ? await generateTopicLessonClient(
            roadmap.subject,
            topic.title,
            topic.summary,
            aiConfig,
            lang
          )
        : getSampleTopicLesson(roadmap.subject, topic.title, topic.summary);

      const now = new Date().toISOString();
      const updatedList = roadmaps.map((rm) => {
        if (rm.id !== roadmap.id) return rm;
        return {
          ...rm,
          updatedAt: now,
          topics: rm.topics.map((t) =>
            t.id === topic.id
              ? {
                  ...t,
                  lesson,
                  updatedAt: now,
                }
              : t
          ),
        };
      });

      setRoadmaps(updatedList);
      await saveRoadmapsLocally(updatedList);

      if (student) {
        await fetch("/api/roadmap/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            roadmapId: roadmap.id,
            topicId: topic.id,
            lesson,
          }),
        });
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to load topic explanation.";
      if (msg === "GEMINI_KEY_MISSING") {
        onRequireAiKey(
          "Enter your Gemini API key for custom AI explanations & real-life examples."
        );
      } else {
        setLessonError(msg);
      }
    } finally {
      setLoadingLessonId(null);
    }
  };

  const activeRoadmap =
    roadmaps.find((r) => r.id === selectedId) ?? roadmaps[0] ?? null;

  const completedCount =
    activeRoadmap?.topics.filter((t) => t.status === "completed").length ?? 0;
  const inProgressCount =
    activeRoadmap?.topics.filter((t) => t.status === "in_progress").length ?? 0;
  const totalTopics = activeRoadmap?.topics.length ?? 0;
  const completedPct =
    totalTopics > 0 ? Math.round((completedCount / totalTopics) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* 1. Student Login / Account Sync Card */}
      <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5 shadow-xl shadow-black/30 sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E5C158]/35 bg-[#141417] text-[#E5C158]">
              {student ? (
                <UserCheck className="h-5 w-5" />
              ) : (
                <LogIn className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-[#FAFAFA]">
                {student
                  ? `Signed in as ${student.name} (${student.email})`
                  : "Student Login — Save Roadmap Progress Across Sessions"}
              </h2>
              <p className="mt-0.5 text-sm text-[#A1A1AA]">
                {student
                  ? "Your completed and in-progress study topics stay saved to your account even after closing MailVet."
                  : "Sign in or create a free student login so your completed and in-progress topics persist even after closing the browser."}
              </p>
            </div>
          </div>

          {student && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleDownloadMyData()}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#26262B] bg-[#16161A] px-3.5 py-2 text-xs font-medium text-[#FAFAFA] transition hover:border-[#E5C158]/40"
              >
                <Download className="h-3.5 w-3.5 text-[#E5C158]" />
                Download My Data
              </button>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => void handleDeleteAccount()}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-950/30 px-3.5 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-950/50 disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete My Account
              </button>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#26262B] bg-[#16161A] px-3.5 py-2 text-xs font-medium text-[#FAFAFA] transition hover:border-[#3F3F46]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </div>

        {!authLoading && !student && (
          <form
            onSubmit={(e) => void handleAuthSubmit(e)}
            className="mt-5 space-y-3 border-t border-[#26262B] pt-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setAuthError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  authMode === "login"
                    ? "border-[#E5C158]/50 bg-[#18181B] text-[#FAFAFA]"
                    : "border-[#26262B] bg-[#141417] text-[#A1A1AA]"
                }`}
              >
                <LogIn className="h-3.5 w-3.5 text-[#E5C158]" />
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("register");
                  setAuthError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  authMode === "register"
                    ? "border-[#E5C158]/50 bg-[#18181B] text-[#FAFAFA]"
                    : "border-[#26262B] bg-[#141417] text-[#A1A1AA]"
                }`}
              >
                <UserPlus className="h-3.5 w-3.5 text-[#E5C158]" />
                Create Student Account
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {authMode === "register" && (
                <>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your Name"
                    className="rounded-xl border border-[#2A2A30] bg-[#141417] px-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
                  />
                  <div>
                    <input
                      type="date"
                      required
                      aria-label="Date of Birth (18+ required)"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3.5 py-2.5 text-sm text-[#FAFAFA] focus:border-[#E5C158]/50 focus:outline-none"
                    />
                    <p className="mt-1 text-[11px] text-[#71717A]">
                      Date of Birth (18+ required — DPDP Act)
                    </p>
                  </div>
                </>
              )}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@university.edu"
                className="rounded-xl border border-[#2A2A30] bg-[#141417] px-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 chars)"
                className="rounded-xl border border-[#2A2A30] bg-[#141417] px-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
              />
              <button
                type="submit"
                disabled={authSubmitting}
                className="btn-gold-shimmer inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-4 py-2.5 text-sm font-semibold text-[#09090B] transition disabled:opacity-60"
              >
                {authSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : authMode === "register" ? (
                  "Create & Sync"
                ) : (
                  "Sign In & Sync"
                )}
              </button>
            </div>

            {authMode === "register" && minorDetected && (
              <div className="space-y-3 rounded-xl border border-[#E5C158]/40 bg-[#141417] p-4">
                <p className="text-xs font-semibold text-[#F3D77A] sm:text-sm">
                  You need verifiable parental consent to continue (India DPDP
                  Act, Section 9).
                </p>
                <p className="text-xs text-[#A1A1AA]">
                  Enter your Parent or Guardian&apos;s details below. No
                  tracking, targeted ads, or behavioral monitoring is enabled for
                  under-18 users.
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    placeholder="Parent / Guardian Name"
                    className="rounded-xl border border-[#2A2A30] bg-[#0E0E10] px-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
                  />
                  <input
                    type="email"
                    required
                    value={parentEmail}
                    onChange={(e) => setParentEmail(e.target.value)}
                    placeholder="Parent Email"
                    className="rounded-xl border border-[#2A2A30] bg-[#0E0E10] px-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
                  />
                  <input
                    type="tel"
                    required
                    value={parentPhone}
                    onChange={(e) => setParentPhone(e.target.value)}
                    placeholder="Parent Phone Number"
                    className="rounded-xl border border-[#2A2A30] bg-[#0E0E10] px-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {authMode === "register" && !minorDetected && (
              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#A1A1AA]">
                <input
                  type="checkbox"
                  checked={marketingOptIn}
                  onChange={(e) => setMarketingOptIn(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[#2A2A30] bg-[#0E0E10]"
                />
                <span>
                  Optional: Send me study roadmap reminders (you can{" "}
                  <a
                    href="/unsubscribe"
                    className="text-[#E5C158] underline underline-offset-2"
                  >
                    unsubscribe anytime
                  </a>
                  ).
                </span>
              </label>
            )}

            {pendingConsentMsg && (
              <div className="rounded-xl border border-[#E5C158]/40 bg-[#141417] p-3.5 text-xs text-[#F3D77A]">
                <p>{pendingConsentMsg}</p>
                {pendingConsentUrl && (
                  <a
                    href={pendingConsentUrl}
                    className="mt-2 inline-block font-mono text-xs text-[#E5C158] underline underline-offset-4"
                  >
                    Open Parental Consent Verification Link &rarr;
                  </a>
                )}
              </div>
            )}

            {authError && (
              <p className="text-xs font-medium text-rose-300">{authError}</p>
            )}
          </form>
        )}

        {syncNotice && (
          <div className="mt-3 rounded-xl border border-[#E5C158]/35 bg-[#141417] px-3.5 py-2 text-xs text-[#F3D77A]">
            {syncNotice}
          </div>
        )}
      </section>

      {/* 2. Generate Built-In Upskilling Roadmap */}
      <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5 shadow-xl shadow-black/30 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#26262B] bg-[#141417] text-[#E5C158]">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-[#FAFAFA]">
                Built-in Upskilling Roadmap Generator
              </h2>
              <p className="text-sm text-[#A1A1AA]">
                Generate a topic-by-topic study plan from your missing skills
                and track progress right here.
              </p>
            </div>
          </div>

          <a
            href="https://ai-roadmapper.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#26262B] bg-[#141417] px-3.5 py-2 text-xs font-medium text-[#A1A1AA] transition hover:border-[#E5C158]/40 hover:text-[#E5C158]"
          >
            <Rocket className="h-3.5 w-3.5 text-[#E5C158]" />
            Optional Reference: ai-roadmapper
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <form
          onSubmit={(e) => void handleGenerateRoadmap(e)}
          className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-12"
        >
          <div className="lg:col-span-5">
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#A1A1AA]">
              Subject or Target Role
            </label>
            <input
              type="text"
              value={subjectInput}
              onChange={(e) => setSubjectInput(e.target.value)}
              placeholder="e.g. Full-Stack AI Engineer or System Design"
              className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-5">
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#A1A1AA]">
              Topics / Missing Skills (comma-separated)
            </label>
            <input
              type="text"
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              placeholder="e.g. Docker, Kubernetes, PostgreSQL, Next.js"
              className="w-full rounded-xl border border-[#2A2A30] bg-[#141417] px-3.5 py-2.5 text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#E5C158]/50 focus:outline-none"
            />
          </div>

          <div className="flex items-end lg:col-span-2">
            <button
              type="submit"
              disabled={isGenerating}
              className="btn-gold-shimmer inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420] px-4 py-2.5 text-sm font-semibold text-[#09090B] transition disabled:opacity-60"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Building...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Create Roadmap
                </>
              )}
            </button>
          </div>
        </form>

        {genError && (
          <p className="mt-3 text-xs font-medium text-rose-300">{genError}</p>
        )}
      </section>

      {/* 3. Saved Roadmaps & Interactive Topic Progress */}
      {roadmaps.length > 0 && activeRoadmap ? (
        <section className="rounded-2xl border border-[#26262B] bg-[#0E0E10] p-5 shadow-xl shadow-black/30 sm:p-6">
          {/* Roadmap Selector Tabs */}
          {roadmaps.length > 1 && (
            <div className="mb-5 flex flex-wrap gap-2 border-b border-[#26262B] pb-4">
              {roadmaps.map((rm) => (
                <button
                  key={rm.id}
                  type="button"
                  onClick={() => setSelectedId(rm.id)}
                  className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
                    rm.id === activeRoadmap.id
                      ? "border-[#E5C158]/50 bg-[#18181B] text-[#FAFAFA]"
                      : "border-[#26262B] bg-[#141417] text-[#A1A1AA] hover:text-[#FAFAFA]"
                  }`}
                >
                  {rm.subject}
                </button>
              ))}
            </div>
          )}

          {/* Active Roadmap Header & Progress Bar */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#E5C158]" />
                <h3 className="text-lg font-semibold text-[#FAFAFA]">
                  {activeRoadmap.subject}
                </h3>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-[#A1A1AA]">
                {completedCount} of {totalTopics} completed &bull;{" "}
                {inProgressCount} in progress
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleDeleteRoadmap(activeRoadmap.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#26262B] bg-[#141417] px-3 py-1.5 text-xs font-medium text-[#A1A1AA] transition hover:border-rose-500/40 hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Roadmap
            </button>
          </div>

          <div className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full border border-[#26262B] bg-[#141417]">
            <div
              className="h-full bg-emerald-400 transition-all duration-300"
              style={{ width: `${completedPct}%` }}
              title={`${completedCount} completed`}
            />
          </div>

          {/* Topic Checklist */}
          <div className="mt-5 space-y-3">
            {activeRoadmap.topics.map((topic, idx) => {
              const meta = STATUS_META[topic.status];
              const isExpanded = expandedTopicId === topic.id;
              const isLoadingLesson = loadingLessonId === topic.id;
              return (
                <article
                  key={topic.id}
                  className={`rounded-xl border bg-[#141417] p-4 transition ${
                    isExpanded
                      ? "border-[#E5C158]/55 shadow-lg shadow-black/30"
                      : "border-[#26262B] hover:border-[#E5C158]/35"
                  }`}
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() =>
                          void handleStudyTopic(activeRoadmap, topic)
                        }
                        className="group flex w-full flex-wrap items-center gap-2 text-left"
                      >
                        <span className="text-xs font-mono text-[#E5C158]">
                          #{idx + 1}
                        </span>
                        <h4 className="text-sm sm:text-base font-semibold text-[#FAFAFA] transition group-hover:text-[#F3D77A]">
                          {topic.title}
                        </h4>
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#26262B] bg-[#0E0E10] px-2 py-0.5 text-[11px] text-[#A1A1AA]">
                          <Clock className="h-3 w-3 text-[#E5C158]" />~
                          {topic.estimatedHours}h
                        </span>
                      </button>
                      <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#A1A1AA]">
                        {topic.summary}
                      </p>
                      <p className="mt-2 text-xs text-[#D4D4D8]">
                        <strong className="text-[#E5C158]">
                          Proof-of-Work Task:
                        </strong>{" "}
                        {topic.projectTask}
                      </p>
                    </div>

                    {/* 3-State Status Selector */}
                    <div className="flex shrink-0 flex-wrap gap-1.5">
                      {(
                        ["not_started", "in_progress", "completed"] as TopicStatus[]
                      ).map((statusOption) => {
                        const active = topic.status === statusOption;
                        return (
                          <button
                            key={statusOption}
                            type="button"
                            onClick={() =>
                              void handleTopicStatusChange(
                                activeRoadmap.id,
                                topic.id,
                                statusOption
                              )
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                              active
                                ? STATUS_META[statusOption].badgeClass
                                : "border-[#26262B] bg-[#0E0E10] text-[#71717A] hover:text-[#FAFAFA]"
                            }`}
                          >
                            {statusOption === "completed" ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : statusOption === "in_progress" ? (
                              <Clock className="h-3.5 w-3.5" />
                            ) : (
                              <Circle className="h-3.5 w-3.5" />
                            )}
                            {STATUS_META[statusOption].label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#26262B]/70 pt-2.5 text-[11px] text-[#71717A]">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          void handleStudyTopic(activeRoadmap, topic)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5C158]/35 bg-[#0E0E10] px-2.5 py-1 text-xs font-medium text-[#E5C158] transition hover:border-[#E5C158]"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        {isExpanded
                          ? "Hide Explanation"
                          : "Study & Real-Life Examples"}
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <span>Status: {meta.label}</span>
                      {(studySecondsByTopic[topic.id] ?? 0) > 0 &&
                        topic.status !== "completed" && (
                          <span className="rounded-full border border-[#E5C158]/30 bg-[#0E0E10] px-2 py-0.5 font-mono text-[11px] text-[#E5C158]">
                            Study:{" "}
                            {formatMmSs(studySecondsByTopic[topic.id] ?? 0)} /
                            2:00
                          </span>
                        )}
                    </div>
                    <span>
                      Updated {new Date(topic.updatedAt).toLocaleDateString()}
                    </span>
                  </div>

                  {/* Expanded Interactive Lesson & Real-Life Examples */}
                  {isExpanded && (
                    <div className="mt-4 space-y-4 rounded-xl border border-[#26262B] bg-[#0E0E10] p-4 sm:p-5">
                      {isLoadingLesson ? (
                        <div className="flex items-center gap-2.5 py-4 text-sm text-[#E5C158]">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>
                            Generating detailed explanation &amp; real-life
                            examples...
                          </span>
                        </div>
                      ) : lessonError ? (
                        <p className="text-xs text-rose-300">{lessonError}</p>
                      ) : topic.lesson ? (
                        <>
                          <div>
                            <h5 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#E5C158]">
                              <BookOpen className="h-3.5 w-3.5" />
                              Concept Explanation
                            </h5>
                            <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#D4D4D8]">
                              {topic.lesson.overview}
                            </p>
                          </div>

                          <div className="rounded-xl border border-[#E5C158]/25 bg-[#141417] p-3.5">
                            <h5 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#F3D77A]">
                              <Lightbulb className="h-3.5 w-3.5" />
                              Real-Life Example
                            </h5>
                            <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#FAFAFA]">
                              {topic.lesson.realLifeExample}
                            </p>
                          </div>

                          <div>
                            <h5 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                              <Code2 className="h-3.5 w-3.5 text-[#E5C158]" />
                              Practical Code / Workflow
                            </h5>
                            <pre className="mt-1.5 overflow-x-auto whitespace-pre-wrap rounded-xl border border-[#26262B] bg-[#050505] p-3 font-mono text-xs leading-relaxed text-[#E4E4E7]">
                              {topic.lesson.practicalExample}
                            </pre>
                          </div>

                          {topic.lesson.keyTakeaways.length > 0 && (
                            <div>
                              <h5 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                                Key Takeaways
                              </h5>
                              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs sm:text-sm text-[#D4D4D8]">
                                {topic.lesson.keyTakeaways.map((tip, i) => (
                                  <li key={i}>{tip}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {topic.lesson.resources.length > 0 && (
                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#26262B] pt-3">
                              <div className="flex flex-wrap gap-2">
                                {topic.lesson.resources.map((res, i) => (
                                  <a
                                    key={i}
                                    href={res.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => {
                                      try {
                                        localStorage.setItem(
                                          EXTERNAL_STUDY_KEY,
                                          JSON.stringify({
                                            roadmapId: activeRoadmap.id,
                                            topicId: topic.id,
                                            openedAt: Date.now(),
                                          })
                                        );
                                      } catch {
                                        // Ignore storage errors
                                      }
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#26262B] bg-[#141417] px-3 py-1.5 text-xs font-medium text-[#E5C158] transition hover:border-[#E5C158]/50"
                                  >
                                    {res.label}
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                ))}
                              </div>

                              <div className="flex flex-wrap items-center gap-3">
                                {topic.status !== "completed" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleTopicStatusChange(
                                        activeRoadmap.id,
                                        topic.id,
                                        "completed"
                                      )
                                    }
                                    disabled={
                                      (studySecondsByTopic[topic.id] ?? 0) <
                                      MIN_STUDY_SECONDS
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-950/50 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-900/60 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    {(studySecondsByTopic[topic.id] ?? 0) >=
                                    MIN_STUDY_SECONDS
                                      ? "Mark Topic Completed"
                                      : `Study 2:00 to Complete (${formatMmSs(
                                          MIN_STUDY_SECONDS -
                                            (studySecondsByTopic[topic.id] ?? 0)
                                        )} left)`}
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleStudyTopic(
                                      activeRoadmap,
                                      topic,
                                      true
                                    )
                                  }
                                  className="text-xs text-[#A1A1AA] underline-offset-4 hover:text-[#FAFAFA] hover:underline"
                                >
                                  Regenerate with AI
                                </button>
                              </div>
                            </div>
                          )}
                        </>
                      ) : null}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#26262B] bg-[#0E0E10] p-8 text-center">
          <Compass className="mx-auto h-8 w-8 text-[#E5C158]" />
          <p className="mt-3 text-sm font-medium text-[#FAFAFA]">
            No study roadmaps yet
          </p>
          <p className="mt-1 text-xs sm:text-sm text-[#A1A1AA]">
            Enter a subject or target role above and click{" "}
            <strong>Create Roadmap</strong> to start tracking your completed and
            in-progress topics.
          </p>
        </div>
      )}
    </div>
  );
}
