"use client";

/**
 * Latar belakang Dark World: grid parallax mengikuti kursor + bara pixel
 * melayang pelan seperti di Dark Fountain / Castle Town Deltarune.
 *
 * Menggunakan posisi deterministik (tanpa Math.random di render) agar aman
 * untuk SSR hydration, dan otomatis nonaktif pada `prefers-reduced-motion`.
 */

import { useEffect } from "react";

const EMBERS = [
  { left: "6%", size: 3, dur: "11s", delay: "-2s", drift: "14px", color: "rgba(255, 43, 75, 0.55)" },
  { left: "14%", size: 2, dur: "14s", delay: "-7s", drift: "-10px", color: "rgba(255, 255, 255, 0.35)" },
  { left: "22%", size: 4, dur: "16s", delay: "-4s", drift: "18px", color: "rgba(255, 43, 75, 0.45)" },
  { left: "31%", size: 2, dur: "12s", delay: "-9s", drift: "-14px", color: "rgba(255, 204, 0, 0.4)" },
  { left: "40%", size: 3, dur: "15s", delay: "-1s", drift: "10px", color: "rgba(255, 43, 75, 0.5)" },
  { left: "49%", size: 2, dur: "13s", delay: "-6s", drift: "-12px", color: "rgba(255, 255, 255, 0.3)" },
  { left: "58%", size: 4, dur: "17s", delay: "-11s", drift: "16px", color: "rgba(255, 43, 75, 0.4)" },
  { left: "66%", size: 2, dur: "11.5s", delay: "-3s", drift: "-16px", color: "rgba(255, 204, 0, 0.38)" },
  { left: "74%", size: 3, dur: "14.5s", delay: "-8s", drift: "12px", color: "rgba(255, 43, 75, 0.5)" },
  { left: "82%", size: 2, dur: "12.5s", delay: "-5s", drift: "-10px", color: "rgba(255, 255, 255, 0.35)" },
  { left: "89%", size: 3, dur: "16.5s", delay: "-10s", drift: "14px", color: "rgba(255, 43, 75, 0.45)" },
  { left: "95%", size: 2, dur: "13.5s", delay: "-4.5s", drift: "-12px", color: "rgba(255, 204, 0, 0.35)" },
] as const;

export default function DarkWorldBackdrop() {
  useEffect(() => {
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!finePointer || reduceMotion) return;

    const root = document.documentElement;
    let raf = 0;
    let targetX = 0;
    let targetY = 0;

    const apply = () => {
      raf = 0;
      root.style.setProperty("--ut-px", `${targetX.toFixed(1)}px`);
      root.style.setProperty("--ut-py", `${targetY.toFixed(1)}px`);
    };

    const onMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * -2;
      const ny = (e.clientY / window.innerHeight - 0.5) * -2;
      targetX = nx * 10;
      targetY = ny * 10;
      if (!raf) raf = window.requestAnimationFrame(apply);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (raf) window.cancelAnimationFrame(raf);
      root.style.removeProperty("--ut-px");
      root.style.removeProperty("--ut-py");
    };
  }, []);

  return (
    <div
      className="ut-embers"
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        zIndex: 0,
        overflow: "hidden",
      }}
      aria-hidden="true"
    >
      {EMBERS.map((e, i) => (
        <span
          key={i}
          className="ut-ember"
          style={
            {
              position: "absolute",
              bottom: -12,
              left: e.left,
              width: e.size,
              height: e.size,
              backgroundColor: e.color,
              "--dur": e.dur,
              "--delay": e.delay,
              "--drift": e.drift,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
