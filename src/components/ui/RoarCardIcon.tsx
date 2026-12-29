"use client";

/**
 * Ikon Black Star (`star-0..2.png`) untuk kartu THE ROAR di Hub.
 * Berdenyut pelan saat diam; berputar & berkilau merah-ungu saat aktif/hover.
 */

import { useEffect, useState } from "react";

const STAR_FRAMES = [
  "/knight/vfx/star-0.png",
  "/knight/vfx/star-1.png",
  "/knight/vfx/star-2.png",
] as const;

export default function RoarCardIcon({ active = false }: { active?: boolean }) {
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setFrame(0);
      return;
    }

    const count = active ? STAR_FRAMES.length : 2;
    const ms = active ? 130 : 480;
    const id = window.setInterval(() => {
      setFrame((f) => (f + 1) % count);
    }, ms);
    return () => window.clearInterval(id);
  }, [active]);

  const src = STAR_FRAMES[frame % STAR_FRAMES.length];

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={src}
      alt=""
      width={28}
      height={28}
      className={active ? "ut-roar-star-icon--active" : undefined}
      style={{
        imageRendering: "pixelated",
        mixBlendMode: "screen",
        display: "block",
        filter: active
          ? "drop-shadow(0 0 8px rgba(255, 43, 75, 0.85)) drop-shadow(0 0 12px rgba(176, 75, 255, 0.65))"
          : "drop-shadow(0 0 4px rgba(176, 75, 255, 0.35))",
      }}
      draggable={false}
    />
  );
}
