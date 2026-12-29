"use client";

/**
 * HUD melayang — elemen UI game yang menempel di pojok layar:
 * HP bar + nama & LV di kiri bawah, tombol mute + now playing di kanan atas.
 * Nama track mengikuti halaman yang sedang dibuka.
 */

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import SoulHeart from "@/components/ui/SoulHeart";
import { useSound } from "@/components/providers/SoundProvider";
import { PLAYER } from "@/lib/data";
import { HUD_TOAST_EVENT } from "@/lib/hudToast";
import { PORTFOLIO_PATHS, markVisited } from "@/lib/progress";

const TRACK_NAMES: Record<string, string> = {
  "/roar": "ROARING KNIGHT",
};

const DEFAULT_TRACK_NAME = "VS. LANCER";

export default function FloatingHud() {
  const { muted, toggleMute, play } = useSound();
  const pathname = usePathname();
  const trackName = (pathname && TRACK_NAMES[pathname]) || DEFAULT_TRACK_NAME;
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastId = useRef(0);

  useEffect(() => {
    if (pathname && (PORTFOLIO_PATHS as readonly string[]).includes(pathname)) {
      markVisited(pathname);
    }
  }, [pathname]);

  useEffect(() => {
    const onToast = (e: Event) => {
      const msg = (e as CustomEvent<{ message?: string }>).detail?.message;
      if (!msg) return;
      toastId.current += 1;
      setToast({ id: toastId.current, message: msg });
      if (toastTimer.current) clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(null), 2000);
    };
    window.addEventListener(HUD_TOAST_EVENT, onToast);
    return () => {
      window.removeEventListener(HUD_TOAST_EVENT, onToast);
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  return (
    <>
      {/* HP bar pojok kiri bawah */}
      <div
        className={`ut-float-hp ${toast ? "ut-float-hp--ripple" : ""}`}
        aria-label="Player status"
      >
        {toast && (
          <span
            key={toast.id}
            className="ut-float-toast"
            style={{
              position: "absolute",
              left: 0,
              bottom: "calc(100% + 8px)",
              whiteSpace: "nowrap",
              pointerEvents: "none",
            }}
            role="status"
          >
            {toast.message}
          </span>
        )}
        <span className="ut-float-hp__soul">
          <SoulHeart size={14} />
        </span>
        <span className="ut-float-hp__name">{PLAYER.name}</span>
        <span className="ut-float-hp__lv">LV {PLAYER.level}</span>
        <span className="ut-float-hp__bar">
          <span
            className="ut-float-hp__fill"
            style={{ width: `${(PLAYER.hp / PLAYER.maxHp) * 100}%` }}
          />
        </span>
        <span className="ut-float-hp__num">
          {PLAYER.hp}/{PLAYER.maxHp}
        </span>
      </div>

      {/* Mute + now playing pojok kanan atas */}
      <div className="ut-float-mute-group">
        <span className="ut-float-track" title="Now playing">
          <span
            className={`ut-eq ${muted ? "ut-eq--muted" : ""}`}
            aria-hidden="true"
          >
            <i />
            <i />
            <i />
          </span>
          <span className="ut-float-track__name">{trackName}</span>
        </span>
        <button
          type="button"
          className="ut-float-mute"
          onMouseEnter={() => play("blip")}
          onFocus={() => play("blip")}
          onClick={toggleMute}
          aria-pressed={muted}
          aria-label={muted ? "Unmute music" : "Mute music"}
          title={muted ? "Music: OFF" : "Music: ON"}
        >
          <span aria-hidden="true">{muted ? "♪̸" : "♪"}</span>
          <span className="sr-only">{muted ? "Unmute music" : "Mute music"}</span>
        </button>
      </div>
    </>
  );
}
