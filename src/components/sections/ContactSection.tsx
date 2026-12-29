"use client";

/**
 * Section MERCY — section kontak. Di Undertale, MERCY adalah cara
 * menyelesaikan pertarungan tanpa melukai. Di sini "SPARE" = menghubungi.
 */

import { useEffect, useRef, useState } from "react";
import BattleBox from "@/components/ui/BattleBox";
import SoulHeart from "@/components/ui/SoulHeart";
import TypewriterText from "@/components/ui/TypewriterText";
import { useSound } from "@/components/providers/SoundProvider";
import { CONTACT, PLAYER } from "@/lib/data";
import { emitHudToast } from "@/lib/hudToast";
import { preloadSounds } from "@/lib/sound";

export default function ContactSection() {
  const { play } = useSound();
  const [copied, setCopied] = useState(false);
  const [spareBurst, setSpareBurst] = useState<{ id: number; label: string } | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const spareTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const burstId = useRef(0);

  useEffect(() => {
    preloadSounds(["mercy"]);
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
      if (spareTimer.current) clearTimeout(spareTimer.current);
    };
  }, []);

  const triggerSpare = (label: string) => {
    burstId.current += 1;
    setSpareBurst({ id: burstId.current, label });
    if (spareTimer.current) clearTimeout(spareTimer.current);
    spareTimer.current = setTimeout(() => setSpareBurst(null), 950);
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT.email);
      play("select");
      setCopied(true);
      triggerSpare("★ COPIED!");
      emitHudToast("* Email copied!");
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      play("back");
    }
  };

  const handleSocial = (url: string, label: string) => {
    triggerSpare("★ SPARED!");
    if (label === "EMAIL") {
      play("mercy");
      // Navigasi ke mailto: harus di location utama, bukan tab baru.
      void (() => {
        window.location.href = url;
      })();
      return;
    }
    play("mercy");
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <section id="contact" className="ut-section">
      <div className="ut-section__head">
        <h2 className="ut-section__title">MERCY</h2>
        <p className="ut-section__sub">* CONTACT</p>
      </div>

      <BattleBox>
        <div className="ut-mercy-scene">
          <div className="ut-mercy-soul-wrap">
            {spareBurst && (
              <span key={spareBurst.id} className="ut-mercy-fx" aria-hidden="true">
                <span className="ut-mercy-fx__label">{spareBurst.label}</span>
                <span className="ut-mercy-fx__spark ut-mercy-fx__spark--1" />
                <span className="ut-mercy-fx__spark ut-mercy-fx__spark--2" />
                <span className="ut-mercy-fx__spark ut-mercy-fx__spark--3" />
                <span className="ut-mercy-fx__spark ut-mercy-fx__spark--4" />
                <span className="ut-mercy-fx__spark ut-mercy-fx__spark--5" />
                <span className="ut-mercy-fx__spark ut-mercy-fx__spark--6" />
              </span>
            )}
            <div className={`ut-mercy-soul ${spareBurst ? "ut-mercy-soul--flash" : ""}`}>
              <SoulHeart size={48} />
            </div>
          </div>
          <TypewriterText text={CONTACT.spareLine} speed={32} className="ut-check-text" />
        </div>

        <div className="ut-mercy-panel">
          <TypewriterText
            text={`* You think about reaching out to ${PLAYER.name}. ${CONTACT.mercyText}`}
            speed={22}
            startDelay={700}
            className="ut-check-text ut-check-text--small"
          />

          <div className="ut-mercy-actions">
            {CONTACT.socials.map((social) => (
              <button
                key={social.label}
                type="button"
                className="ut-mercy-btn"
                onMouseEnter={() => play("blip")}
                onFocus={() => play("blip")}
                onClick={() => handleSocial(social.url, social.label)}
              >
                <span className="ut-mercy-btn__soul">
                  <SoulHeart size={11} animated={false} />
                </span>
                {social.label}
              </button>
            ))}
          </div>

          <div className="ut-mercy-email">
            <span className="ut-mercy-email__label">* DIRECT MESSAGE:</span>
            <div className="ut-mercy-email__row">
              <button
                type="button"
                className="ut-mercy-email__addr"
                onMouseEnter={() => play("blip")}
                onClick={() => handleSocial(`mailto:${CONTACT.email}`, "EMAIL")}
              >
                {CONTACT.email}
              </button>
              <button
                type="button"
                className="ut-copy-btn"
                onMouseEnter={() => play("blip")}
                onFocus={() => play("blip")}
                onClick={handleCopyEmail}
                aria-label="Copy email address"
              >
                {copied ? "✓ COPIED!" : "COPY"}
              </button>
            </div>
          </div>
        </div>

        <div className="ut-actions">
          <span className="ut-action ut-action--spare">
            <span className="ut-action__soul">
              <SoulHeart size={11} animated={false} />
            </span>
            SPARE — SAY HELLO
          </span>
          <a
            href={PLAYER.cvUrl}
            download={PLAYER.cvFileName}
            className="ut-action ut-action--cv"
            onMouseEnter={() => play("blip")}
            onFocus={() => play("blip")}
            onClick={() => {
              play("mercy");
              triggerSpare("★ CV SAVED!");
              emitHudToast("* CV saved! HP maxed.");
            }}
          >
            ▼ DOWNLOAD CV
          </a>
        </div>
      </BattleBox>

      <p className="ut-footer">
        <span className="ut-footer__heart">♥</span> THANKS FOR PLAYING — MADE WITH
        DETERMINATION
      </p>
    </section>
  );
}
