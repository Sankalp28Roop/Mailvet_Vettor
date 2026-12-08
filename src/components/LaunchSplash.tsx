"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

const SPLASH_SEEN_KEY = "mailvet_splash_seen";
export const REPLAY_SPLASH_EVENT = "mailvet-replay-splash";

const PERIMETER_SPARKLES = [
  { pos: "-top-5 left-1/4", color: "bg-[#F3D77A]", size: "h-1.5 w-1.5", delay: "0ms" },
  { pos: "-top-3 right-1/4", color: "bg-white/80", size: "h-1 w-1", delay: "250ms" },
  { pos: "top-1/4 -right-6", color: "bg-[#E5C158]", size: "h-2 w-2", delay: "450ms" },
  { pos: "bottom-1/4 -right-5", color: "bg-white/75", size: "h-1 w-1", delay: "700ms" },
  { pos: "-bottom-5 right-1/3", color: "bg-[#F3D77A]", size: "h-1.5 w-1.5", delay: "150ms" },
  { pos: "-bottom-4 left-1/3", color: "bg-white/80", size: "h-1 w-1", delay: "550ms" },
  { pos: "bottom-1/4 -left-6", color: "bg-[#E5C158]", size: "h-2 w-2", delay: "350ms" },
  { pos: "top-1/4 -left-5", color: "bg-white/75", size: "h-1 w-1", delay: "850ms" },
];

export function LaunchSplash() {
  const [visible, setVisible] = useState(false);
  const [runId, setRunId] = useState(0);
  const dismissTimerRef = useRef<number | null>(null);

  const startSplash = useCallback(() => {
    if (dismissTimerRef.current) {
      window.clearTimeout(dismissTimerRef.current);
    }
    setRunId((id) => id + 1);
    setVisible(true);
    dismissTimerRef.current = window.setTimeout(() => {
      setVisible(false);
    }, 2080);
  }, []);

  useEffect(() => {
    const handleReplay = () => {
      startSplash();
    };
    window.addEventListener(REPLAY_SPLASH_EVENT, handleReplay);

    let showTimer: number | null = null;
    try {
      const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      const alreadySeen = sessionStorage.getItem(SPLASH_SEEN_KEY) === "1";

      if (!reducedMotion && !alreadySeen) {
        sessionStorage.setItem(SPLASH_SEEN_KEY, "1");
        showTimer = window.setTimeout(() => {
          startSplash();
        }, 0);
      }
    } catch {
      // Ignore storage/media errors
    }

    return () => {
      window.removeEventListener(REPLAY_SPLASH_EVENT, handleReplay);
      if (showTimer) window.clearTimeout(showTimer);
      if (dismissTimerRef.current) window.clearTimeout(dismissTimerRef.current);
    };
  }, [startSplash]);

  useEffect(() => {
    if (!visible) return;
    const dismissNow = () => {
      if (dismissTimerRef.current) {
        window.clearTimeout(dismissTimerRef.current);
      }
      setVisible(false);
    };
    window.addEventListener("keydown", dismissNow, { once: true });
    return () => {
      window.removeEventListener("keydown", dismissNow);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      key={runId}
      onClick={() => setVisible(false)}
      role="presentation"
      className="splash-cinematic-exit fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center bg-[#050505] select-none"
    >
      {/* Radial champagne-gold aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,_rgba(229,193,88,0.30),_transparent_70%)] blur-3xl"
      />

      <div className="relative flex flex-col items-center">
        {/* Emblem + Orbital Ring + Twinkling Sparkles */}
        <div className="relative flex items-center justify-center">
          {/* Hairline rotating champagne-gold orbital ring */}
          <div
            aria-hidden="true"
            className="splash-orbital-ring pointer-events-none absolute -inset-5 rounded-full border border-dashed border-[#E5C158]/30"
          />
          <div
            aria-hidden="true"
            className="splash-orbital-ring pointer-events-none absolute -inset-7 rounded-full opacity-50"
            style={{
              background:
                "conic-gradient(from 0deg, transparent 0deg, rgba(229,193,88,0.45) 45deg, transparent 110deg, transparent 360deg)",
              WebkitMask:
                "radial-gradient(farthest-side, transparent calc(100% - 1px), #000 calc(100% - 1px))",
              mask: "radial-gradient(farthest-side, transparent calc(100% - 1px), #000 calc(100% - 1px))",
            }}
          />

          {/* 8 Twinkling Perimeter Sparkles */}
          {PERIMETER_SPARKLES.map((sp, idx) => (
            <span
              key={idx}
              aria-hidden="true"
              style={{ animationDelay: sp.delay }}
              className={`pointer-events-none absolute animate-pulse rounded-full ${sp.pos} ${sp.color} ${sp.size}`}
            />
          ))}

          {/* Centerpiece Logo Frame (176x176 mobile, 224x224 desktop) */}
          <div
            className="splash-spring-in splash-logo-sheen relative h-44 w-44 overflow-hidden rounded-3xl border border-[#E5C158]/35 bg-[#050505] p-2 sm:h-56 sm:w-56"
            style={{
              boxShadow: "0 0 48px rgba(229, 193, 88, 0.25)",
            }}
          >
            <Image
              src="/logo.png"
              alt="MailVet Logo"
              width={230}
              height={230}
              priority
              className="h-full w-full object-contain"
            />
          </div>
        </div>

        {/* Wordmark & Gold Progress Line */}
        <div className="splash-wordmark-up mt-8 flex flex-col items-center text-center">
          <h1 className="text-4xl font-semibold tracking-tight text-[#FAFAFA] sm:text-5xl">
            MailVet
          </h1>
          <p className="mt-2 text-xs font-medium uppercase tracking-[0.35em] text-[#E5C158]/90">
            Executive Career Intelligence
          </p>

          {/* Razor-thin metallic gold loading bar */}
          <div className="mt-5 h-[2px] w-48 overflow-hidden rounded-full bg-[#26262B]">
            <div className="splash-progress-bar h-full bg-gradient-to-r from-[#F3D77A] via-[#D4AF37] to-[#B08420]" />
          </div>
        </div>
      </div>
    </div>
  );
}
