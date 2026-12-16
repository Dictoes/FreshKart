"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type FarmerMascotMood = "idle" | "typing" | "password" | "cheer" | "error";

export interface FarmerMascotProps {
  mood?: FarmerMascotMood;
  size?: "sm" | "md" | "lg" | "xl";
  variant?: "card" | "peek";
  speech?: string;
  speechTone?: "dark" | "light";
  className?: string;
}

type FrameKey = "idle" | "idleTap" | "blink" | "wave1" | "wave2" | "password";

const SIZE_CLASSES: Record<NonNullable<FarmerMascotProps["size"]>, string> = {
  sm: "w-16 h-16",
  md: "w-36 h-36",
  lg: "w-52 h-52",
  xl: "w-56 h-56 xl:w-64 xl:h-64",
};

/**
 * Chibi 3D-anime Cebu Kalabaw mascot with flicker-free atomic frame switching,
 * idle foot-tapping + tail wag, natural blinks, alternating-foot Wave & Smile
 * greeting dance, and interactive Login states.
 */
export function FarmerMascot({
  mood = "idle",
  size = "lg",
  variant = "card",
  speech,
  speechTone = "light",
  className = "",
}: FarmerMascotProps) {
  const [idleFrame, setIdleFrame] = useState<FrameKey>("idle");
  const [cheerTick, setCheerTick] = useState(false);

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const waveActiveRef = useRef(false);

  const clearChoreography = useCallback(() => {
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
    waveActiveRef.current = false;
  }, []);

  const triggerWaveSmile = useCallback(
    (onFinish?: () => void) => {
      if (waveActiveRef.current) return;
      clearChoreography();
      waveActiveRef.current = true;

      const seq: Array<[FrameKey, number]> = [
        ["wave1", 0],
        ["wave2", 280],
        ["wave1", 560],
        ["wave2", 840],
        ["blink", 1140],
        ["idle", 1320],
      ];

      seq.forEach(([frame, atMs], idx) => {
        const t = setTimeout(() => {
          setIdleFrame(frame);
          if (idx === seq.length - 1) {
            waveActiveRef.current = false;
            onFinish?.();
          }
        }, atMs);
        timersRef.current.push(t);
      });
    },
    [clearChoreography],
  );

  // Idle choreography: breathe -> happy double foot-tap -> blink -> Wave & Dance
  useEffect(() => {
    if (mood !== "idle") {
      clearChoreography();
      return;
    }

    let cancelled = false;

    function runIdleCycle(firstRun = false) {
      if (cancelled) return;
      clearChoreography();

      if (firstRun) {
        const tStart = setTimeout(() => {
          if (!cancelled) triggerWaveSmile(() => runIdleCycle(false));
        }, 650);
        timersRef.current.push(tStart);
        return;
      }

      setIdleFrame("idle");
      const cycle: Array<[FrameKey, number]> = [
        ["idleTap", 900],
        ["idle", 1120],
        ["idleTap", 1340],
        ["idle", 1560],
        ["blink", 1900],
        ["idle", 2050],
      ];

      cycle.forEach(([frame, atMs]) => {
        const t = setTimeout(() => {
          if (!cancelled) setIdleFrame(frame);
        }, atMs);
        timersRef.current.push(t);
      });

      const tWave = setTimeout(() => {
        if (!cancelled) triggerWaveSmile(() => runIdleCycle(false));
      }, 2400);
      timersRef.current.push(tWave);
    }

    runIdleCycle(true);

    return () => {
      cancelled = true;
      clearChoreography();
    };
  }, [mood, clearChoreography, triggerWaveSmile]);

  // Typing mood blinks gently while leaning toward email input
  useEffect(() => {
    if (mood !== "typing") return;
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    function scheduleTypingBlink() {
      const t1 = setTimeout(() => {
        if (cancelled) return;
        setIdleFrame("blink");
        const t2 = setTimeout(() => {
          if (cancelled) return;
          setIdleFrame("idle");
          scheduleTypingBlink();
        }, 150);
        timers.push(t2);
      }, 2400);
      timers.push(t1);
    }

    scheduleTypingBlink();
    return () => {
      cancelled = true;
      timers.forEach((t) => clearTimeout(t));
    };
  }, [mood]);

  // Cheer excitement alternation during login submission
  useEffect(() => {
    if (mood !== "cheer") {
      return;
    }
    const interval = setInterval(() => {
      setCheerTick((prev) => !prev);
    }, 260);
    return () => clearInterval(interval);
  }, [mood]);

  const activeFrame: FrameKey =
    mood === "password"
      ? "password"
      : mood === "cheer"
        ? cheerTick
          ? "wave2"
          : "wave1"
        : mood === "error"
          ? "idle"
          : mood === "idle" || mood === "typing"
            ? idleFrame
            : "idle";

  const isWavingFrame = activeFrame === "wave1" || activeFrame === "wave2";

  const motionClass =
    mood === "cheer"
      ? "fk-anim-cheer"
      : mood === "error"
        ? "fk-anim-shake"
        : mood === "password"
          ? "scale-[0.98] transition-transform duration-300"
          : mood === "typing"
            ? "rotate-3 scale-[1.03] transition-transform duration-300"
            : isWavingFrame
              ? "fk-anim-anime-wave"
              : "fk-anim-anime-breathe";

  const speechStyles =
    speechTone === "dark"
      ? "bg-white/15 border border-white/25 text-white shadow-sm backdrop-blur-sm"
      : "bg-white border border-slate-200 text-slate-800 shadow-md";

  // Atomic opacity switching (no transition-opacity) prevents alpha cross-fade flicker
  const imgBase =
    "absolute inset-0 w-full h-full object-contain pointer-events-none select-none";

  return (
    <div
      className={`inline-flex flex-col items-center select-none ${className}`}
      aria-hidden={!speech}
      onMouseEnter={() => {
        if (mood === "idle") {
          triggerWaveSmile();
        }
      }}
    >
      {speech ? (
        <div
          className={`mb-1 px-3 py-1 rounded-full text-[11px] font-bold tracking-tight whitespace-nowrap transition-all duration-200 ${speechStyles}`}
        >
          {speech}
        </div>
      ) : null}

      <div
        className={`relative ${SIZE_CLASSES[size]} transition-transform duration-300 ${
          variant === "peek" ? "hover:translate-x-2 hover:scale-105" : ""
        }`}
        role="img"
        aria-label="FreshKart Chibi 3D-Anime Kalabaw Mascot"
      >
        {/* Soft studio floor shadow */}
        <span
          className="fk-anim-shadow absolute bottom-1 left-1/2 -translate-x-1/2 w-[56%] h-3 rounded-full bg-slate-900/20 blur-[3px] pointer-events-none"
          aria-hidden="true"
        />

        {/* Rock-solid GPU-composited container with single shadow */}
        <div
          className={`relative w-full h-full drop-shadow-[0_10px_18px_rgba(6,78,59,0.20)] will-change-transform ${motionClass}`}
        >
          <img
            src="/mascot/kalabaw-anime-idle.png"
            alt=""
            draggable={false}
            loading="eager"
            decoding="sync"
            className={`${imgBase} ${activeFrame === "idle" ? "opacity-100" : "opacity-0"}`}
          />
          <img
            src="/mascot/kalabaw-anime-idle-tap.png"
            alt=""
            draggable={false}
            loading="eager"
            decoding="sync"
            className={`${imgBase} ${activeFrame === "idleTap" ? "opacity-100" : "opacity-0"}`}
          />
          <img
            src="/mascot/kalabaw-anime-blink.png"
            alt=""
            draggable={false}
            loading="eager"
            decoding="sync"
            className={`${imgBase} ${activeFrame === "blink" ? "opacity-100" : "opacity-0"}`}
          />
          <img
            src="/mascot/kalabaw-anime-wave1.png"
            alt=""
            draggable={false}
            loading="eager"
            decoding="sync"
            className={`${imgBase} ${activeFrame === "wave1" ? "opacity-100" : "opacity-0"}`}
          />
          <img
            src="/mascot/kalabaw-anime-wave2.png"
            alt=""
            draggable={false}
            loading="eager"
            decoding="sync"
            className={`${imgBase} ${activeFrame === "wave2" ? "opacity-100" : "opacity-0"}`}
          />
          <img
            src="/mascot/kalabaw-anime-password.png"
            alt=""
            draggable={false}
            loading="eager"
            decoding="sync"
            className={`${imgBase} ${activeFrame === "password" ? "opacity-100" : "opacity-0"}`}
          />
        </div>
      </div>
    </div>
  );
}
