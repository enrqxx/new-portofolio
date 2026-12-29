"use client";

/**
 * Section ENCOUNTERS — project kamu ditampilkan seperti encounter musuh.
 *
 * Tiap project adalah "musuh" yang bisa di-CHECK untuk lihat detail,
 * atau di-ACT untuk buka link. Navigasi ala Undertale: arrow keys + Z.
 * Mengikuti pola UI: "* <ENEMY NAME> draws near!"
 */

import { useCallback, useEffect, useRef, useState } from "react";
import BattleBox from "@/components/ui/BattleBox";
import SoulHeart from "@/components/ui/SoulHeart";
import TypewriterText from "@/components/ui/TypewriterText";
import { useSound } from "@/components/providers/SoundProvider";
import { PROJECTS, type Project, type ProjectSpriteKind } from "@/lib/data";
import { emitHudToast } from "@/lib/hudToast";
import { preloadSounds } from "@/lib/sound";

const SPARE_FX_MS = 950;
const SCAN_FX_MS = 550;

export default function ProjectsSection() {
  const { play } = useSound();
  const [activeIndex, setActiveIndex] = useState(0);
  const [mode, setMode] = useState<"encounter" | "check">("encounter");
  const [sparedId, setSparedId] = useState<string | null>(null);
  const [checkedFx, setCheckedFx] = useState<{ id: string; tick: number } | null>(null);
  const spareTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scanTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scanTick = useRef(0);

  useEffect(() => {
    preloadSounds(["mercy", "vaporized"]);
    return () => {
      if (spareTimer.current) clearTimeout(spareTimer.current);
      if (scanTimer.current) clearTimeout(scanTimer.current);
    };
  }, []);

  const active = PROJECTS[activeIndex];

  const moveTo = useCallback(
    (index: number) => {
      const next = ((index % PROJECTS.length) + PROJECTS.length) % PROJECTS.length;
      if (next !== activeIndex) {
        setActiveIndex(next);
        setMode("encounter");
        play("move");
      }
    },
    [activeIndex, play]
  );

  const check = useCallback(() => {
    setMode("check");
    play("select");
    scanTick.current += 1;
    setCheckedFx({ id: active.id, tick: scanTick.current });
    if (scanTimer.current) clearTimeout(scanTimer.current);
    scanTimer.current = setTimeout(() => setCheckedFx(null), SCAN_FX_MS);
  }, [active.id, play]);

  const openLink = useCallback(
    (project: Project) => {
      if (!project.url) return;
      play("vaporized");
      emitHudToast(`* ${project.enemyName} spared!`);
      setSparedId(project.id);
      if (spareTimer.current) clearTimeout(spareTimer.current);
      spareTimer.current = setTimeout(() => setSparedId(null), SPARE_FX_MS);
      window.open(project.url, "_blank", "noopener,noreferrer");
    },
    [play]
  );

  // Keyboard navigation
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const el = document.activeElement;
      // jangan intercept saat user sedang fokus di element interaktif lain
      if (el && el.tagName !== "BODY") return;

      switch (e.key) {
        case "ArrowRight":
        case "ArrowDown":
          e.preventDefault();
          moveTo(activeIndex + 1);
          break;
        case "ArrowLeft":
        case "ArrowUp":
          e.preventDefault();
          moveTo(activeIndex - 1);
          break;
        case "z":
        case "Z":
        case "Enter":
          e.preventDefault();
          check();
          break;
        case "x":
        case "X":
        case "Escape":
          e.preventDefault();
          if (mode === "check") {
            setMode("encounter");
            play("back");
          }
          break;
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [activeIndex, mode, moveTo, check, play]);

  return (
    <section id="projects" className="ut-section">
      <div className="ut-section__head">
        <h2 className="ut-section__title">ENCOUNTERS</h2>
        <p className="ut-section__sub">* PROJECTS</p>
      </div>

      <BattleBox>
        {/* Area "arena" tempat enemy muncul */}
        <div className="ut-arena">
          <div className="ut-arena__enemy-row">
            {PROJECTS.map((project, index) => {
              const isActive = index === activeIndex;
              const isSpared = sparedId === project.id;
              const isScanned = checkedFx?.id === project.id;
              return (
                <button
                  key={project.id}
                  type="button"
                  className={`ut-enemy-pick ${isActive ? "ut-enemy-pick--active" : ""} ${isSpared ? "ut-enemy-pick--spared" : ""} ${isScanned ? "ut-enemy-pick--scanned" : ""}`}
                  onMouseEnter={() => moveTo(index)}
                  onFocus={() => moveTo(index)}
                  onClick={() => (mode === "check" && isActive ? openLink(project) : check())}
                  aria-pressed={isActive}
                >
                  {isSpared && (
                    <span className="ut-spare-fx" aria-hidden="true">
                      <span className="ut-spare-fx__label">★ SPARED!</span>
                      <span className="ut-spare-fx__spark ut-spare-fx__spark--1" />
                      <span className="ut-spare-fx__spark ut-spare-fx__spark--2" />
                      <span className="ut-spare-fx__spark ut-spare-fx__spark--3" />
                      <span className="ut-spare-fx__spark ut-spare-fx__spark--4" />
                    </span>
                  )}
                  {isScanned && checkedFx && (
                    <span
                      key={checkedFx.tick}
                      className="ut-scan-fx"
                      style={{
                        position: "absolute",
                        inset: 0,
                        pointerEvents: "none",
                        zIndex: 6,
                      }}
                      aria-hidden="true"
                    >
                      <svg className="ut-scan-fx__slash" viewBox="0 0 40 40" shapeRendering="crispEdges">
                        <line x1="4" y1="36" x2="36" y2="4" stroke="#fff" strokeWidth="4" />
                        <line x1="8" y1="36" x2="36" y2="8" stroke="#ffe600" strokeWidth="2" />
                      </svg>
                      <span className="ut-scan-fx__label">★ CHECKED!</span>
                    </span>
                  )}
                  <span className="ut-enemy-pick__soul">
                    {isActive && <SoulHeart size={12} animated={false} />}
                  </span>
                  <span
                    className="ut-enemy-pick__sprite"
                    style={{
                      color: project.color,
                      animationDelay: `${index * 0.28}s`,
                    }}
                  >
                    <EnemySprite color={project.color} kind={project.spriteKind} />
                  </span>
                  <span className="ut-enemy-pick__name">{project.enemyName}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="ut-encounter-text">
          {mode === "encounter" ? (
            <TypewriterText
              key={`encounter-${active.id}`}
              text={`* ${active.enemyName} draws near! ${active.description}`}
              speed={26}
              className="ut-check-text"
            />
          ) : (
            <div key={`check-${active.id}`}>
              <TypewriterText
                text={active.checkText}
                speed={22}
                className="ut-check-text"
              />
              <div className="ut-check-tags">
                {active.tags.map((tag) => (
                  <span key={tag} className="ut-tag">
                    {tag}
                  </span>
                ))}
                <span className="ut-tag ut-tag--year">{active.year}</span>
              </div>
              {active.url && (
                <button
                  type="button"
                  className="ut-link-btn"
                  onMouseEnter={() => play("blip")}
                  onClick={() => openLink(active)}
                >
                  ▶ VISIT PROJECT
                </button>
              )}
            </div>
          )}
        </div>

        {/* Menu aksi ala Undertale */}
        <div className="ut-actions">
          <button
            type="button"
            className={`ut-action ${mode === "check" ? "ut-action--active" : ""}`}
            onMouseEnter={() => play("blip")}
            onClick={check}
          >
            <span className="ut-action__soul">
              {mode === "check" && <SoulHeart size={11} animated={false} />}
            </span>
            CHECK
          </button>
          <button
            type="button"
            className="ut-action"
            disabled={!active.url}
            onMouseEnter={() => active.url && play("blip")}
            onClick={() => openLink(active)}
          >
            {active.url ? "ACT" : "INTERNAL"}
          </button>
          <button
            type="button"
            className="ut-action"
            onMouseEnter={() => play("blip")}
            onClick={() => moveTo(activeIndex + 1)}
          >
            NEXT
          </button>
        </div>
      </BattleBox>

      <p className="ut-section__hint">
        [ ← → ] SWITCH ENEMY &nbsp;·&nbsp; [ Z ] CHECK &nbsp;·&nbsp; [ X ] BACK
      </p>
    </section>
  );
}

/** Sprite musuh pixel art unik sesuai jenis proyek. */
function EnemySprite({
  color,
  kind,
}: {
  color: string;
  kind?: ProjectSpriteKind;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="38"
      height="38"
      shapeRendering="crispEdges"
      aria-hidden="true"
      style={{ color }}
    >
      {kind === "enterprise" && (
        <>
          {/* Menara / kristal inti */}
          <g fill="currentColor">
            <rect x="7" y="1" width="2" height="2" />
            <rect x="5" y="3" width="6" height="2" />
            <rect x="3" y="5" width="10" height="6" />
            <rect x="2" y="7" width="1" height="4" />
            <rect x="13" y="7" width="1" height="4" />
            <rect x="4" y="11" width="3" height="3" />
            <rect x="9" y="11" width="3" height="3" />
          </g>
          <g fill="#000">
            <rect x="5" y="6" width="2" height="2" />
            <rect x="9" y="6" width="2" height="2" />
            <rect x="7" y="9" width="2" height="1" />
          </g>
        </>
      )}
      {kind === "hospital" && (
        <>
          {/* Siluet medik / palang bersayap */}
          <g fill="currentColor">
            <rect x="6" y="1" width="4" height="13" />
            <rect x="2" y="5" width="12" height="4" />
            <rect x="4" y="3" width="8" height="8" />
          </g>
          <g fill="#000">
            <rect x="5" y="5" width="2" height="2" />
            <rect x="9" y="5" width="2" height="2" />
            <rect x="7" y="8" width="2" height="1" />
          </g>
        </>
      )}
      {kind === "fleet" && (
        <>
          {/* Roda gigi / truk berat */}
          <g fill="currentColor">
            <rect x="2" y="4" width="9" height="6" />
            <rect x="11" y="6" width="3" height="4" />
            <rect x="3" y="10" width="3" height="3" />
            <rect x="10" y="10" width="3" height="3" />
            <rect x="4" y="2" width="5" height="2" />
          </g>
          <g fill="#000">
            <rect x="4" y="6" width="2" height="2" />
            <rect x="8" y="6" width="2" height="2" />
            <rect x="4" y="11" width="1" height="1" />
            <rect x="11" y="11" width="1" height="1" />
          </g>
        </>
      )}
      {kind === "school" && (
        <>
          {/* Buku / topi wisuda */}
          <g fill="currentColor">
            <rect x="2" y="3" width="12" height="2" />
            <rect x="4" y="5" width="8" height="6" />
            <rect x="2" y="11" width="12" height="2" />
            <rect x="13" y="5" width="1" height="4" />
          </g>
          <g fill="#000">
            <rect x="5" y="7" width="2" height="2" />
            <rect x="9" y="7" width="2" height="2" />
          </g>
        </>
      )}
      {(kind === "gov" || !kind) && (
        <>
          {/* Pilar / penjaga gerbang */}
          <g fill="currentColor">
            <rect x="3" y="1" width="10" height="2" />
            <rect x="2" y="3" width="12" height="3" />
            <rect x="1" y="6" width="14" height="5" />
            <rect x="2" y="11" width="3" height="3" />
            <rect x="11" y="11" width="3" height="3" />
            <rect x="6" y="11" width="4" height="2" />
          </g>
          <g fill="#000">
            <rect x="4" y="6" width="2" height="2" />
            <rect x="10" y="6" width="2" height="2" />
          </g>
        </>
      )}
    </svg>
  );
}
