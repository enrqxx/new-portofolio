"use client";

/**
 * Maskot Annoying Dog — berpatroli di sepanjang garis atas BattleBox Hub:
 * tidur → bangun & jalan melintasi garis atas → tidur lagi.
 * Menari maracas saat semua 5 path portfolio selesai dijelajahi atau saat diklik.
 */

import { useEffect, useRef, useState } from "react";
import { useSound } from "@/components/providers/SoundProvider";
import { emitHudToast } from "@/lib/hudToast";

const SLEEP_FRAMES = ["/img/dog/sleep-0.png", "/img/dog/sleep-1.png"] as const;
const WALK_FRAMES = ["/img/dog/walk-0.png", "/img/dog/walk-1.png"] as const;
const MARACAS_FRAMES = [
  "/img/dog/maracas-0.png",
  "/img/dog/maracas-1.png",
  "/img/dog/maracas-2.png",
  "/img/dog/maracas-3.png",
] as const;

type DogAction = "sleep" | "walk";

export default function AnnoyingDog({ dancing = false }: { dancing?: boolean }) {
  const { play } = useSound();
  const [frame, setFrame] = useState(0);
  const [action, setAction] = useState<DogAction>("sleep");
  const [posX, setPosX] = useState(96);
  const [facing, setFacing] = useState<"left" | "right">("left");
  const [party, setParty] = useState(false);

  const partyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const posRef = useRef(96);
  const cycleRef = useRef(0);

  const isDancing = dancing || party;

  useEffect(() => {
    return () => {
      if (partyTimer.current) clearTimeout(partyTimer.current);
    };
  }, []);

  // Frame animation loop (tidur / jalan / maracas)
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setFrame(0);
      return;
    }

    const count = isDancing
      ? MARACAS_FRAMES.length
      : action === "walk"
        ? WALK_FRAMES.length
        : SLEEP_FRAMES.length;
    const ms = isDancing ? 140 : action === "walk" ? 180 : 650;

    const id = window.setInterval(() => {
      setFrame((f) => (f + 1) % count);
    }, ms);
    return () => window.clearInterval(id);
  }, [isDancing, action]);

  // Autonomous patrol state machine: sleep <-> walk
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || isDancing) return;

    if (action === "sleep") {
      const delay = cycleRef.current === 0 ? 4200 : 5000;
      const t = window.setTimeout(() => {
        setAction("walk");
      }, delay);
      return () => window.clearTimeout(t);
    }

    // action === "walk"
    const goingLeft = posRef.current > 50;
    const offsets = [10, 18, 8, 22];
    const offset = offsets[cycleRef.current % offsets.length];
    const target = goingLeft ? offset : 100 - offset;
    cycleRef.current += 1;

    setFacing(goingLeft ? "left" : "right");

    let raf = 0;
    let last = performance.now();
    const speed = 16; // % per detik

    const step = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;

      const diff = target - posRef.current;
      const move = speed * dt;
      if (Math.abs(diff) <= move) {
        posRef.current = target;
        setPosX(target);
        setAction("sleep");
        return;
      }

      posRef.current += Math.sign(diff) * move;
      setPosX(posRef.current);
      raf = window.requestAnimationFrame(step);
    };

    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [action, isDancing]);

  const handleClick = () => {
    play("mercy");
    emitHudToast("* Bark! The dog absorbs the portfolio.");
    setParty(true);
    setFrame(0);
    if (partyTimer.current) clearTimeout(partyTimer.current);
    partyTimer.current = setTimeout(() => setParty(false), 2600);
  };

  const src = isDancing
    ? MARACAS_FRAMES[frame % MARACAS_FRAMES.length]
    : action === "walk"
      ? WALK_FRAMES[frame % WALK_FRAMES.length]
      : SLEEP_FRAMES[frame % SLEEP_FRAMES.length];

  const dims = isDancing
    ? { w: 36, h: 40 }
    : action === "walk"
      ? { w: 34, h: 30 }
      : { w: 44, h: 20 };

  return (
    <div
      className="ut-dog-track"
      style={{
        position: "absolute",
        left: 14,
        right: 14,
        bottom: "calc(100% + 2px)",
        height: 0,
        pointerEvents: "none",
        zIndex: 8,
      }}
    >
      <button
        type="button"
        className={`ut-dog ${isDancing ? "ut-dog--dancing" : ""}`}
        style={{
          position: "absolute",
          left: `${posX}%`,
          bottom: 0,
          transform: `translateX(-${posX}%)`,
          pointerEvents: "auto",
          background: "transparent",
          border: 0,
          padding: 0,
          cursor: "pointer",
          display: "inline-flex",
          alignItems: "flex-end",
          lineHeight: 0,
        }}
        onClick={handleClick}
        title={
          isDancing
            ? "The dog is celebrating!"
            : action === "walk"
              ? "* (It's on patrol... click to pet.)"
              : "* (It's sleeping... click to pet.)"
        }
        aria-label="Annoying Dog easter egg"
      >
        {!isDancing && action === "sleep" && (
          <span
            className="ut-dog__zzz"
            style={{
              position: "absolute",
              right: -6,
              top: -10,
              pointerEvents: "none",
            }}
            aria-hidden="true"
          >
            z
          </span>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt=""
          width={dims.w}
          height={dims.h}
          style={{
            imageRendering: "pixelated",
            display: "block",
            transform:
              !isDancing && action === "walk" && facing === "right"
                ? "scaleX(-1)"
                : undefined,
          }}
          draggable={false}
        />
      </button>
    </div>
  );
}
