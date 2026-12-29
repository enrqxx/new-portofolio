"use client";

/**
 * Section ABOUT — meniru menu ACT → CHECK pada musuh di Undertale.
 *
 * Menampilkan flavor text, deskripsi, dan stat dasar (ATK/DEF/SPD/DEX)
 * dalam battle box.
 */

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import BattleBox from "@/components/ui/BattleBox";
import HealthBar from "@/components/ui/HealthBar";
import TypewriterText from "@/components/ui/TypewriterText";
import { ShieldIcon } from "@/components/ui/icons";
import { useSound } from "@/components/providers/SoundProvider";
import { ABOUT, PLAYER } from "@/lib/data";
import { emitHudToast } from "@/lib/hudToast";

export default function AboutSection() {
  const { play } = useSound();
  const [flavorIdx, setFlavorIdx] = useState(0);
  const [glitching, setGlitching] = useState(false);
  const glitchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (glitchTimer.current) clearTimeout(glitchTimer.current);
    };
  }, []);

  const flavors = ABOUT.easterEggFlavors;
  const activeFlavor = flavors[flavorIdx] ?? ABOUT.flavorText;

  const handleAvatarClick = () => {
    const nextIdx = (flavorIdx + 1) % flavors.length;
    setFlavorIdx(nextIdx);
    setGlitching(true);
    play("select");
    if (nextIdx === flavors.length - 1) {
      emitHudToast("* You pet the developer!");
    }
    if (glitchTimer.current) clearTimeout(glitchTimer.current);
    glitchTimer.current = setTimeout(() => setGlitching(false), 360);
  };

  return (
    <section id="about" className="ut-section">
      <div className="ut-section__head">
        <h2 className="ut-section__title">CHECK</h2>
        <p className="ut-section__sub">* ABOUT</p>
      </div>

      <BattleBox>
        <div className="ut-enemy-header">
          <button
            type="button"
            className={`ut-enemy-sprite ut-enemy-sprite--photo ut-avatar-btn ${glitching ? "ut-avatar-btn--glitch" : ""}`}
            onClick={handleAvatarClick}
            onMouseEnter={() => play("blip")}
            aria-label="Inspect portrait"
            title="Click me!"
          >
            <Image
              src={PLAYER.avatar}
              alt={`Portrait of ${PLAYER.fullName}`}
              width={144}
              height={144}
              sizes="72px"
              priority
            />
            {glitching && <span className="ut-avatar-glint" aria-hidden="true">✦</span>}
          </button>
          <div className="ut-enemy-meta">
            <p className="ut-enemy-name">{PLAYER.fullName}</p>
            <p className="ut-enemy-flavor">{activeFlavor}</p>
          </div>
        </div>

        <div className="ut-check-panel">
          <TypewriterText
            text={ABOUT.checkLine}
            speed={30}
            className="ut-check-text"
          />

          <TypewriterText
            text={ABOUT.description}
            speed={18}
            startDelay={900}
            className="ut-check-desc"
          />
        </div>

        <div className="ut-stats-grid">
          {ABOUT.stats.map((stat) => (
            <HealthBar
              key={stat.label}
              current={stat.value}
              max={40}
              label={stat.label}
              note={stat.note}
              color="#ffcc00"
              soundOnHover
            />
          ))}
        </div>

        <div className="ut-equip">
          <span
            className="ut-equip__item"
            onMouseEnter={() => play("blip")}
          >
            ⚔ {PLAYER.weapon}
          </span>
          <span
            className="ut-equip__item inline-flex items-center gap-1.5"
            onMouseEnter={() => play("blip")}
          >
            <ShieldIcon className="inline-block h-3.5 w-3.5 shrink-0" />
            <span>{PLAYER.armor}</span>
          </span>
          <span className="ut-equip__gold">G: {PLAYER.gold}</span>
        </div>
      </BattleBox>
    </section>
  );
}
