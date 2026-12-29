"use client";

/**
 * Kursor SOUL yang meluncur halus antar slot `[data-soul-slot="index"]`
 * sambil meninggalkan 2 bayangan afterimage merah ala Deltarune.
 */

import { useCallback, useEffect, useState, type RefObject } from "react";
import SoulHeart from "@/components/ui/SoulHeart";

export default function GlidingSoul({
  containerRef,
  activeIndex,
  size = 14,
}: {
  containerRef: RefObject<HTMLElement | null>;
  activeIndex: number;
  size?: number;
}) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  const measure = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const slot = container.querySelector<HTMLElement>(
      `[data-soul-slot="${activeIndex}"]`
    );
    if (!slot) {
      setPos(null);
      return;
    }

    const cr = container.getBoundingClientRect();
    const sr = slot.getBoundingClientRect();
    setPos({
      x: sr.left - cr.left + (sr.width - size) / 2,
      y: sr.top - cr.top + (sr.height - size) / 2,
    });
  }, [containerRef, activeIndex, size]);

  useEffect(() => {
    measure();
    const container = containerRef.current;
    if (!container) return;

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => measure())
        : null;
    ro?.observe(container);
    window.addEventListener("resize", measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [containerRef, measure]);

  if (!pos) return null;

  const style: React.CSSProperties = {
    position: "absolute",
    left: 0,
    top: 0,
    pointerEvents: "none",
    zIndex: 10,
    transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
  };

  return (
    <>
      <span className="ut-glide-soul ut-glide-soul--trail-2" style={style} aria-hidden="true">
        <SoulHeart size={size} animated={false} />
      </span>
      <span className="ut-glide-soul ut-glide-soul--trail-1" style={style} aria-hidden="true">
        <SoulHeart size={size} animated={false} />
      </span>
      <span className="ut-glide-soul ut-glide-soul--main" style={style} aria-hidden="true">
        <SoulHeart size={size} animated={false} />
      </span>
    </>
  );
}
