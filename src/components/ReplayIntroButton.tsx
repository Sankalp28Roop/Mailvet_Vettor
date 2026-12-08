"use client";

import { RotateCcw } from "lucide-react";
import { REPLAY_SPLASH_EVENT } from "@/components/LaunchSplash";

export function ReplayIntroButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(REPLAY_SPLASH_EVENT))}
      className="inline-flex items-center gap-1.5 rounded-lg border border-[#26262B] bg-[#141417] px-3 py-1.5 text-xs font-medium text-[#A1A1AA] transition hover:border-[#E5C158]/40 hover:text-[#E5C158]"
    >
      <RotateCcw className="h-3 w-3" />
      Replay Intro
    </button>
  );
}
