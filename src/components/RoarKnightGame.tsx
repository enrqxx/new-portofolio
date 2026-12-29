"use client";

/**
 * THE ROARING KNIGHT — secret boss Deltarune Chapter 3, versi mini (HARD).
 *
 * Urutan serangan (sesuai wiki Fandom):
 *   Putaran pertama : Crystal Barrage, Knife Dance, Board Rend, Sword Tunnel, Sanguine Slash
 *   Putaran lanjut  : Crystal Barrage, Board Rend, Sword Tunnel, Knife Dance, Sanguine Slash
 *
 * Saat HP Knight <= 75%: CRYSTAL NOVA (Knight ke tengah layar, kristal ditarik
 * acak lalu berputar dari dua titik, 8 bintang pola bintang, semburan 3 bintang
 * acak yang pecah jadi serpihan, ditutup tebasan diagonal). Setelah selamat,
 * Knight lengah → satu FIGHT menamatkan battle. MERCY dicoret.
 *
 * Arena digambar di <canvas> dengan fixed timestep 60 fps; menu, HP,
 * dan teks tetap DOM supaya memakai font + TypewriterText proyekmu.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import SoulHeart from "@/components/ui/SoulHeart";
import TypewriterText from "@/components/ui/TypewriterText";
import GameOver, { type Phase as GameOverPhase } from "@/components/GameOver";
import { useSound } from "@/components/providers/SoundProvider";
import { PLAYER } from "@/lib/data";
import { emitHudToast } from "@/lib/hudToast";
import { markVisited } from "@/lib/progress";
import { preloadSounds } from "@/lib/sound";

/* ====================================================================
   KONFIGURASI
   ==================================================================== */

const W = 640;
const H = 330;
const BOX_DEFAULT: Rect = { x: 40, y: 160, w: 560, h: 150 };
const BOX_BOTTOM = 310;

const SOUL_R = 5; // hitbox kecil seperti di game
const GRAZE_R = 17; // radius graze ala Deltarune (menyerempet peluru)
const GRAZE_FRAMES = 14; // lama cincin putih graze menyala
const SOUL_SPEED = 2.6;
const BREATH_BONUS = 0.7; // ACT "Hold Breath"
const I_FRAMES = 40; // HARD: invincibility lebih singkat

const PLAYER_MAX_HP = 100;
const BOSS_MAX_HP = 100;
const MAX_TP = 100;
const GRAZE_TP = 4; // TP didapat tiap menyerempet peluru
const FIGHT_TP = 8; // TP didapat saat menyerang biasa
const NOVA_THRESHOLD = 75; // HP% Knight saat Crystal Nova terpicu
const MAX_HIT = 11; // damage FIGHT maksimum (tengah target)

const DUST_FRAMES = 150; // lama Knight hancur menjadi debu
const DUST_FADE = 45; // umur tiap butir setelah mulai terlepas
const DUST_STEP = 1; // ukuran butir (px canvas) — sprite 180x146, jadi 1 butir = 1 piksel sprite
const DUST_LEVELS = 8; // jumlah tingkat abu-abu

const FINGER = { x: 372, y: 74 }; // sisi kanan Knight (asal Star Show)

/* ====================================================================
   TIPE
   ==================================================================== */

type Rect = { x: number; y: number; w: number; h: number };
type PlayFn = ReturnType<typeof useSound>["play"];
type AttackKind = "barrage" | "knife" | "rend" | "tunnel" | "sanguine" | "nova";
type Pose = "idle" | "point" | "raise" | "vanish" | "glow" | "center";
type EngineMode = "idle" | "enemy" | "bar" | "resolve" | "dust";
type DustP = { x: number; y: number; vx: number; vy: number; d: number };

type Bullet = {
  k: "b";
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  style: "star" | "shard" | "orb";
  age: number;
  ghost?: boolean; // hiasan, tidak melukai
  life?: number; // hapus otomatis setelah N frame
  burst?: { at: number; count: number; speed: number; dmg?: number };
};
type Blade = {
  k: "blade";
  x: number;
  y: number;
  ang: number;
  state: "lock" | "fly";
  age: number;
  lock: number;
  speed: number;
  len: number;
  dmg: number;
};
type Slash = {
  k: "slash";
  px: number;
  py: number;
  ang: number;
  warn: number;
  flash: number;
  age: number;
  dmg: number;
  w: number;
};
type SwordRow = { k: "rect"; x: number; y: number; w: number; h: number; vy: number; dmg: number };
type Hazard = Bullet | Blade | Slash | SwordRow;

type Callbacks = {
  onHp: (hp: number) => void;
  onTp: (tp: number) => void;
  onTurnEnd: () => void;
  onFightDone: () => void;
  onDeath: () => void;
};

/* ====================================================================
   SPRITE KNIGHT — frame PNG transparan HD 1:1 di public/knight/
   (dipotong langsung dari sprite sheet 2448x4210, 144x144 per frame).
   Digambar 1:1 di canvas (tanpa pembesaran blur) + afterimage.
   ==================================================================== */

const BOSS_DRAW_SIZE = 144; // 1:1 piksel asli HD dari sprite sheet
const POSE_FRAMES: Record<Exclude<Pose, "vanish">, { files: string[]; speed: number }> = {
  idle: {
    files: [
      "/knight/hd-idle-0.png",
      "/knight/hd-idle-1.png",
      "/knight/hd-idle-2.png",
      "/knight/hd-idle-3.png",
    ],
    speed: 9,
  },
  point: {
    files: [
      "/knight/hd-point-0.png",
      "/knight/hd-point-1.png",
      "/knight/hd-point-2.png",
      "/knight/hd-point-3.png",
    ],
    speed: 7,
  },
  raise: {
    files: [
      "/knight/hd-raise-0.png",
      "/knight/hd-raise-1.png",
      "/knight/hd-raise-2.png",
      "/knight/hd-raise-3.png",
      "/knight/hd-raise-4.png",
    ],
    speed: 6,
  },
  glow: {
    files: ["/knight/hd-glow-0.png", "/knight/hd-glow-1.png", "/knight/hd-glow-2.png"],
    speed: 6,
  },
  center: {
    files: ["/knight/hd-center-0.png"],
    speed: 8,
  },
};

const VFX_FILES = {
  star: ["/knight/vfx/star-0.png", "/knight/vfx/star-1.png", "/knight/vfx/star-2.png"],
  sword: ["/knight/vfx/sword.png"],
  bulletFlow: ["/knight/vfx/bullet-flow.png"],
  lineGrate: ["/knight/vfx/line-grate.png"],
  quickSlash: [
    "/knight/vfx/quickslash-0.png",
    "/knight/vfx/quickslash-1.png",
    "/knight/vfx/quickslash-2.png",
    "/knight/vfx/quickslash-3.png",
  ],
  splitFlame: [
    "/knight/vfx/splitflame-0.png",
    "/knight/vfx/splitflame-1.png",
    "/knight/vfx/splitflame-2.png",
    "/knight/vfx/splitflame-3.png",
  ],
  redSlash: [
    "/knight/vfx/redslash-0.png",
    "/knight/vfx/redslash-1.png",
    "/knight/vfx/redslash-2.png",
    "/knight/vfx/redslash-3.png",
  ],
  shockwave: [
    "/knight/vfx/shockwave-0.png",
    "/knight/vfx/shockwave-1.png",
    "/knight/vfx/shockwave-2.png",
    "/knight/vfx/shockwave-3.png",
  ],
} as const;
type VfxKey = keyof typeof VFX_FILES;

// Bentuk hati (sama dengan SoulHeart) untuk digambar di canvas
const SOUL_RECTS: [number, number, number, number][] = [
  [2, 2, 3, 1],
  [11, 2, 3, 1],
  [1, 3, 5, 2],
  [10, 3, 5, 2],
  [0, 5, 7, 3],
  [9, 5, 7, 3],
  [1, 8, 14, 2],
  [2, 10, 12, 2],
  [4, 12, 8, 1],
  [6, 13, 4, 1],
];

/* ====================================================================
   ENGINE (simulasi + render canvas)
   ==================================================================== */

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

class Engine {
  private ctx: CanvasRenderingContext2D;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private font: string;
  private reduce: boolean;

  cb: Callbacks;
  keys = new Set<string>();

  // arena
  board: Rect = { ...BOX_DEFAULT };
  target: Rect = { ...BOX_DEFAULT };
  split: { axis: "v" | "h"; gap: number; goal: number; half: 0 | 1 } | null = null;
  cut = 0; // sisa frame efek garis belahan
  cutAxis: "v" | "h" = "v";

  // pemain
  soul = { x: W / 2, y: 235 };
  soulOn = false;
  speedBonus = false;
  hp = PLAYER_MAX_HP;
  tp = 0;
  inv = 0;
  dead = false;
  private graze = 0;
  private grazeCd = 0;
  private grazed = new WeakSet<Hazard>();
  private touchDelta = { x: 0, y: 0 };

  // boss
  bossHp = BOSS_MAX_HP;
  pose: Pose = "idle";
  bossShake = 0;
  private bossY = 0; // geser vertikal (%) saat Knight ke tengah layar
  hpShow = 0;

  // efek
  frame = 0;
  shake = 0;
  flash = 0;
  pull = 0;

  // serangan
  hazards: Hazard[] = [];
  mode: EngineMode = "idle";
  private gen: Generator<number, void, undefined> | null = null;
  private waitF = 0;
  private tail = 0;

  // fight bar
  private bar = { x: 0, delay: 0, stopped: false, dmg: 0, finisher: false, crit: false };
  private rt = 0; // timer fase resolve
  private dust: { levels: DustP[][]; t: number } | null = null;
  private gone = false; // Knight sudah hancur → sprite DOM tetap tersembunyi
  private dmgNum: { t: number; text: string } = { t: -1, text: "" };

  private poseImgs: Record<Exclude<Pose, "vanish">, HTMLImageElement[]> = {
    idle: [],
    point: [],
    raise: [],
    glow: [],
    center: [],
  };
  private vfxImgs: Record<VfxKey, HTMLImageElement[]> = {
    star: [],
    sword: [],
    bulletFlow: [],
    lineGrate: [],
    quickSlash: [],
    splitFlame: [],
    redSlash: [],
    shockwave: [],
  };

  constructor(
    canvas: HTMLCanvasElement,
    private play: PlayFn,
    cb: Callbacks
  ) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D tidak tersedia");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;
    this.cb = cb;
    this.font = getComputedStyle(canvas).fontFamily || "monospace";
    this.reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Preload semua frame PNG transparan dari public/knight/
    (Object.keys(POSE_FRAMES) as Exclude<Pose, "vanish">[]).forEach((key) => {
      this.poseImgs[key] = POSE_FRAMES[key].files.map((src) => {
        const im = new Image();
        im.src = src;
        return im;
      });
    });
    (Object.keys(VFX_FILES) as VfxKey[]).forEach((key) => {
      this.vfxImgs[key] = VFX_FILES[key].map((src) => {
        const im = new Image();
        im.src = src;
        return im;
      });
    });
  }

  private vfxImg(key: VfxKey, index = 0): HTMLImageElement | null {
    const list = this.vfxImgs[key];
    if (!list || list.length === 0) return null;
    const im = list[index % list.length];
    return im && im.complete && im.naturalWidth > 0 ? im : null;
  }

  /* ---------- siklus hidup ---------- */

  start() {
    this.last = performance.now();
    const loop = (t: number) => {
      this.acc += Math.min(100, t - this.last);
      this.last = t;
      let n = 0;
      while (this.acc >= 1000 / 60 && n < 5) {
        this.step();
        this.acc -= 1000 / 60;
        n++;
      }
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
  }

  reset() {
    this.hp = PLAYER_MAX_HP;
    this.tp = 0;
    this.bossHp = BOSS_MAX_HP;
    this.inv = 0;
    this.graze = 0;
    this.grazeCd = 0;
    this.grazed = new WeakSet<Hazard>();
    this.touchDelta.x = 0;
    this.touchDelta.y = 0;
    this.dead = false;
    this.hazards = [];
    this.gen = null;
    this.mode = "idle";
    this.soulOn = false;
    this.speedBonus = false;
    this.pose = "idle";
    this.bossY = 0;
    this.split = null;
    this.pull = 0;
    this.flash = 0;
    this.shake = 0;
    this.hpShow = 0;
    this.dust = null;
    this.gone = false;
    this.board = { ...BOX_DEFAULT };
    this.target = { ...BOX_DEFAULT };
  }

  heal(n: number) {
    this.hp = Math.min(PLAYER_MAX_HP, this.hp + n);
    this.cb.onHp(this.hp);
  }

  addTp(n: number) {
    const next = Math.min(MAX_TP, this.tp + n);
    if (next !== this.tp) {
      this.tp = next;
      this.cb.onTp(this.tp);
    }
  }

  spendTp(cost: number): boolean {
    if (this.tp < cost) return false;
    this.tp = Math.max(0, this.tp - cost);
    this.cb.onTp(this.tp);
    return true;
  }

  castBuster(finisher: boolean) {
    const dmg = finisher ? this.bossHp : 18;
    this.bar = {
      x: this.target.x + this.target.w / 2,
      delay: 0,
      stopped: true,
      dmg,
      finisher,
      crit: true,
    };
    this.flash = 8;
    this.addShake(7);
    this.play("slash");
    this.mode = "resolve";
    this.rt = 18;
  }

  /* ---------- API untuk giliran ---------- */

  startEnemyTurn(kind: AttackKind, diff: number) {
    this.hazards = [];
    this.mode = "enemy";
    this.soulOn = true;
    this.soul = { x: W / 2, y: 240 };
    this.tail = 0;
    this.waitF = 24;
    this.gen = ATTACKS[kind](this, diff);
    this.inv = Math.max(this.inv, 30);
  }

  startFightBar(finisher: boolean) {
    this.setBoardSize(560, 110);
    this.mode = "bar";
    this.bar = { x: 0, delay: 22, stopped: false, dmg: 0, finisher, crit: false };
    this.bar.x = this.target.x + 12;
  }

  pressConfirm() {
    if (this.mode !== "bar" || this.bar.stopped || this.bar.delay > 0) return;
    const b = this.bar;
    const cx = this.target.x + this.target.w / 2;
    const half = this.target.w / 2 - 12;
    const dist = Math.abs(b.x - cx);
    b.stopped = true;
    b.crit = dist < 8;
    if (b.finisher) {
      b.dmg = this.bossHp;
    } else {
      const raw = MAX_HIT * (1 - Math.min(1, dist / half));
      b.dmg = Math.max(1, Math.round(raw * (b.crit ? 1.3 : 1)));
      this.addTp(FIGHT_TP);
    }
    this.play("select");
    this.mode = "resolve";
    this.rt = 0;
  }

  /* ---------- helper untuk script serangan ---------- */

  setBoardSize(w: number, h: number) {
    this.target = { x: W / 2 - w / 2, y: BOX_BOTTOM - h, w, h };
  }

  setBoardFull() {
    this.target = { x: 8, y: 8, w: W - 16, h: H - 16 };
  }

  doSplit(axis: "v" | "h", gap: number) {
    const rects = this.boardRects();
    const r = rects[0];
    const side =
      axis === "v" ? (this.soul.x < r.x + r.w / 2 ? 0 : 1) : this.soul.y < r.y + r.h / 2 ? 0 : 1;
    this.split = { axis, gap: 0, goal: gap, half: side as 0 | 1 };
    this.cut = 12;
    this.cutAxis = axis;
    this.play("boxbreak");
  }

  unsplit() {
    if (this.split) this.split.goal = 0;
  }

  bullet(b: Partial<Bullet> & { x: number; y: number; vx: number; vy: number }) {
    this.hazards.push({ k: "b", r: 6, dmg: 10, style: "orb", age: 0, ...b });
  }

  blade(x: number, y: number, ang: number, lock: number, speed: number, dmg: number) {
    this.hazards.push({ k: "blade", x, y, ang, state: "lock", age: 0, lock, speed, len: 46, dmg });
  }

  slash(px: number, py: number, ang: number, warn: number, flash: number, w: number, dmg: number) {
    this.hazards.push({ k: "slash", px, py, ang, warn, flash, age: 0, w, dmg });
  }

  sword(x: number, y: number, w: number, vy: number, dmg: number) {
    this.hazards.push({ k: "rect", x, y, w, h: 16, vy, dmg });
  }

  boardCenter() {
    return { x: this.target.x + this.target.w / 2, y: this.target.y + this.target.h / 2 };
  }

  sfx(name: Parameters<PlayFn>[0]) {
    this.play(name);
  }

  addShake(n: number) {
    if (!this.reduce) this.shake = n;
  }

  addFlash(n: number) {
    if (!this.reduce) this.flash = n;
  }

  /* ---------- simulasi ---------- */

  private boardRects(): Rect[] {
    const b = this.board;
    if (!this.split) return [b];
    const g = this.split.gap;
    if (this.split.axis === "v") {
      const w = (b.w - g) / 2;
      return [
        { x: b.x, y: b.y, w, h: b.h },
        { x: b.x + w + g, y: b.y, w, h: b.h },
      ];
    }
    const h = (b.h - g) / 2;
    return [
      { x: b.x, y: b.y, w: b.w, h },
      { x: b.x, y: b.y + h + g, w: b.w, h },
    ];
  }

  private step() {
    this.frame++;

    // kotak mengikuti target dengan easing
    const k = 0.22;
    this.board.x += (this.target.x - this.board.x) * k;
    this.board.y += (this.target.y - this.board.y) * k;
    this.board.w += (this.target.w - this.board.w) * k;
    this.board.h += (this.target.h - this.board.h) * k;

    if (this.split) {
      this.split.gap += (this.split.goal - this.split.gap) * 0.25;
      if (this.split.goal === 0 && this.split.gap < 0.5) this.split = null;
    }

    if (this.inv > 0) this.inv--;
    if (this.shake > 0) this.shake--;
    if (this.cut > 0) this.cut--;
    if (this.bossShake > 0) this.bossShake--;
    if (this.hpShow > 0) this.hpShow--;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - 0.04);

    if (this.mode === "enemy") this.stepEnemy();
    else if (this.mode === "bar") this.stepBar();
    else if (this.mode === "resolve") this.stepResolve();
    else if (this.mode === "dust") this.stepDust();
  }

  private stepEnemy() {
    if (this.graze > 0) this.graze--;
    if (this.grazeCd > 0) this.grazeCd--;
    this.moveSoul();

    if (this.gen) {
      if (this.waitF > 0) this.waitF--;
      else {
        const r = this.gen.next();
        if (r.done) {
          this.gen = null;
          this.tail = 0;
        } else this.waitF = Math.max(1, Math.round(r.value));
      }
    }

    this.updateHazards();
    if (this.mode !== "enemy") return; // mati di tengah update

    if (!this.gen) {
      this.tail++;
      const live = this.hazards.some((h) => !(h.k === "b" && h.ghost));
      if (!live || this.tail > 240) this.endEnemy();
    }
  }

  private endEnemy() {
    this.hazards = [];
    this.soulOn = false;
    this.graze = 0;
    this.grazeCd = 0;
    this.pose = "idle";
    this.pull = 0;
    this.split = null;
    this.mode = "idle";
    this.target = { ...BOX_DEFAULT };
    this.cb.onTurnEnd();
  }

  addTouchDelta(dx: number, dy: number) {
    if (this.mode !== "enemy") return;
    this.touchDelta.x += dx;
    this.touchDelta.y += dy;
  }

  private moveSoul() {
    let dx = 0;
    let dy = 0;
    if (this.keys.has("ArrowLeft")) dx -= 1;
    if (this.keys.has("ArrowRight")) dx += 1;
    if (this.keys.has("ArrowUp")) dy -= 1;
    if (this.keys.has("ArrowDown")) dy += 1;
    if (dx && dy) {
      dx *= 0.7071;
      dy *= 0.7071;
    }
    const sp = SOUL_SPEED + (this.speedBonus ? BREATH_BONUS : 0);
    this.soul.x += dx * sp + this.touchDelta.x;
    this.soul.y += dy * sp + this.touchDelta.y;
    this.touchDelta.x = 0;
    this.touchDelta.y = 0;

    if (this.pull > 0) {
      const c = this.boardCenter();
      const vx = c.x - this.soul.x;
      const vy = c.y - this.soul.y;
      const d = Math.hypot(vx, vy) || 1;
      this.soul.x += (vx / d) * this.pull;
      this.soul.y += (vy / d) * this.pull;
    }

    const rects = this.boardRects();
    const r = this.split ? rects[this.split.half] : rects[0];
    this.soul.x = clamp(this.soul.x, r.x + 10, r.x + r.w - 10);
    this.soul.y = clamp(this.soul.y, r.y + 10, r.y + r.h - 10);
  }

  private updateHazards() {
    const list = this.hazards;
    for (let i = list.length - 1; i >= 0; i--) {
      const h = list[i];
      let remove = false;

      if (h.k === "b") {
        h.x += h.vx;
        h.y += h.vy;
        h.age++;
        if (h.burst && h.age >= h.burst.at) {
          this.play("starBurst");
          const { count, speed } = h.burst;
          const off = Math.random() * Math.PI;
          for (let n = 0; n < count; n++) {
            const a = off + (n / count) * Math.PI * 2;
            this.bullet({
              x: h.x,
              y: h.y,
              vx: Math.cos(a) * speed,
              vy: Math.sin(a) * speed,
              r: 4,
              dmg: h.burst.dmg ?? 8,
              style: "shard",
            });
          }
          remove = true;
        }
        if (h.life !== undefined && h.age >= h.life) remove = true;
        if (h.x < -50 || h.x > W + 50 || h.y < -50 || h.y > H + 50) remove = true;
      } else if (h.k === "blade") {
        h.age++;
        if (h.state === "lock") {
          if (h.age >= h.lock) {
            // kunci terakhir: arahkan ke posisi SOUL saat ini, lalu melesat
            h.ang = Math.atan2(this.soul.y - h.y, this.soul.x - h.x);
            h.state = "fly";
            h.age = 0;
            this.play("swordDrop");
          }
        } else {
          h.x += Math.cos(h.ang) * h.speed;
          h.y += Math.sin(h.ang) * h.speed;
          if (h.x < -320 || h.x > W + 320 || h.y < -320 || h.y > H + 320) remove = true;
        }
      } else if (h.k === "slash") {
        h.age++;
        if (h.age === h.warn) {
          this.play("slash");
          this.addShake(4);
        }
        if (h.age >= h.warn + h.flash + 6) remove = true;
      } else {
        h.y += h.vy;
        if (h.y > H + 30) remove = true;
      }

      if (remove) {
        list.splice(i, 1);
        continue;
      }
      if (this.inv === 0 && this.hits(h, SOUL_R)) {
        this.damage(h.dmg);
      } else if (!this.grazed.has(h) && this.hits(h, GRAZE_R)) {
        this.grazed.add(h);
        this.graze = GRAZE_FRAMES;
        this.addTp(GRAZE_TP);
        if (this.grazeCd === 0) {
          this.play("graze");
          this.grazeCd = 6;
        }
      }
      if (this.mode !== "enemy") return;
    }
  }

  private hits(h: Hazard, r: number = SOUL_R): boolean {
    const sx = this.soul.x;
    const sy = this.soul.y;
    if (h.k === "b") {
      if (h.ghost) return false;
      const rr = h.r + r;
      return (h.x - sx) ** 2 + (h.y - sy) ** 2 < rr * rr;
    }
    if (h.k === "blade") {
      if (h.state !== "fly") return false;
      const dx = Math.cos(h.ang);
      const dy = Math.sin(h.ang);
      const t = clamp((sx - h.x) * dx + (sy - h.y) * dy, -h.len / 2, h.len / 2);
      const px = h.x + dx * t;
      const py = h.y + dy * t;
      const rr = 4 + r;
      return (px - sx) ** 2 + (py - sy) ** 2 < rr * rr;
    }
    if (h.k === "slash") {
      if (h.age < h.warn || h.age >= h.warn + h.flash) return false;
      const d = Math.abs((sx - h.px) * Math.sin(h.ang) - (sy - h.py) * Math.cos(h.ang));
      return d < h.w / 2 + r;
    }
    return sx + r > h.x && sx - r < h.x + h.w && sy + r > h.y && sy - r < h.y + h.h;
  }

  private damage(d: number) {
    this.hp = Math.max(0, this.hp - d);
    this.inv = I_FRAMES;
    this.addShake(6);
    this.play("hurt");
    this.cb.onHp(this.hp);
    if (this.hp <= 0) {
      this.dead = true;
      this.mode = "idle";
      this.cb.onDeath();
    }
  }

  private stepBar() {
    if (this.bar.delay > 0) {
      this.bar.delay--;
      this.bar.x = this.target.x + 12;
      return;
    }
    this.bar.x += 12;
    if (this.bar.x > this.target.x + this.target.w - 12) {
      // lewat ujung = meleset
      this.bar.stopped = true;
      this.bar.dmg = 0;
      this.bar.crit = false;
      this.mode = "resolve";
      this.rt = 0;
    }
  }

  private stepResolve() {
    this.rt++;
    if (this.rt === 30) {
      if (this.bar.dmg > 0) {
        this.play("bossHurt");
        this.bossHp = Math.max(0, this.bossHp - this.bar.dmg);
        this.bossShake = 16;
        this.hpShow = 85;
        this.dmgNum = { t: 0, text: String(this.bar.dmg) };
      } else {
        this.play("back");
        this.dmgNum = { t: 0, text: "MISS" };
        this.hpShow = 55;
      }
    }
    if (this.dmgNum.t >= 0) this.dmgNum.t++;
    if (this.rt >= 110) {
      this.target = { ...BOX_DEFAULT };
      this.dmgNum.t = -1;
      if (this.bossHp <= 0) {
        this.startDust(); // boss kalah → hancur jadi debu, lalu onFightDone
        return;
      }
      this.mode = "idle";
      this.cb.onFightDone();
    }
  }

  /* ---------- Knight hancur jadi debu ---------- */

  private currentBossImg(): HTMLImageElement | null {
    const p: Exclude<Pose, "vanish"> = this.pose === "vanish" ? "idle" : this.pose;
    const list = this.poseImgs[p];
    if (!list || list.length === 0) return null;
    const idx = Math.floor(this.frame / POSE_FRAMES[p].speed) % list.length;
    const im = list[idx];
    return im && im.complete && im.naturalWidth > 0 ? im : null;
  }

  private bossRect(): { rx: number; ry: number; rw: number; rh: number } {
    const bob = Math.sin(this.frame * 0.05) * 3;
    const hit = this.bossShake > 0 ? (this.bossShake % 4 < 2 ? -5 : 5) : 0;
    const rw = BOSS_DRAW_SIZE;
    const rh = BOSS_DRAW_SIZE;
    const rx = Math.round(W / 2 - rw / 2 + hit);
    const ry = Math.round(10 + bob + this.bossY * 1.4);
    return { rx, ry, rw, rh };
  }

  private startDust() {
    const im = this.currentBossImg();
    const finish = () => {
      this.gone = true;
      this.dust = null;
      this.mode = "idle";
      this.cb.onFightDone();
    };
    if (!im || this.reduce) return finish();

    const { rx, ry, rw, rh } = this.bossRect();

    let data: Uint8ClampedArray;
    try {
      const off = document.createElement("canvas");
      off.width = rw;
      off.height = rh;
      const oc = off.getContext("2d", { willReadFrequently: true });
      if (!oc) return finish();
      oc.imageSmoothingEnabled = false;
      oc.drawImage(im, 0, 0, rw, rh);
      data = oc.getImageData(0, 0, rw, rh).data;
    } catch {
      return finish();
    }

    // hitam pekat = transparan (sprite di-blend "screen"), sisanya jadi butir debu abu-abu
    const levels: DustP[][] = Array.from({ length: DUST_LEVELS }, () => []);
    for (let y = 0; y < rh; y += DUST_STEP) {
      for (let x = 0; x < rw; x += DUST_STEP) {
        const i = (y * rw + x) * 4;
        if (data[i + 3] < 40) continue;
        const lum = (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 255;
        if (lum < 0.12) continue;
        const lv = Math.min(DUST_LEVELS - 1, Math.floor(lum * DUST_LEVELS));
        levels[lv].push({
          x: rx + x,
          y: ry + y,
          vx: 0.35 + Math.random() * 0.9,
          vy: -(0.15 + Math.random() * 0.75),
          d: ((y / rh) * 0.55 + Math.random() * 0.25) * DUST_FRAMES, // dari atas ke bawah
        });
      }
    }

    this.gone = true;
    this.dust = { levels, t: 0 };
    this.mode = "dust";
    this.play("bossFade");
  }

  private stepDust() {
    if (!this.dust) return;
    this.dust.t++;
    if (this.dust.t >= DUST_FRAMES + DUST_FADE + 15) {
      this.dust = null;
      this.mode = "idle";
      this.cb.onFightDone();
    }
  }

  private drawDust() {
    const d = this.dust;
    if (!d) return;
    const c = this.ctx;
    c.save();
    d.levels.forEach((group, lv) => {
      const g = Math.round(90 + (lv / (DUST_LEVELS - 1)) * 165);
      c.fillStyle = `rgb(${g},${g},${g})`;
      for (const p of group) {
        const age = d.t - p.d;
        if (age < 0) {
          c.globalAlpha = 1;
          c.fillRect(p.x, p.y, DUST_STEP, DUST_STEP);
        } else if (age < DUST_FADE) {
          c.globalAlpha = 1 - age / DUST_FADE;
          c.fillRect(p.x + p.vx * age, p.y + p.vy * age, DUST_STEP, DUST_STEP);
        }
      }
    });
    c.restore();
  }

  /* ---------- render ---------- */

  private draw() {
    const c = this.ctx;
    c.save();
    c.fillStyle = "#000";
    c.fillRect(0, 0, W, H);

    if (this.shake > 0 && !this.reduce) {
      c.translate((Math.random() - 0.5) * this.shake * 1.6, (Math.random() - 0.5) * this.shake * 1.6);
    }

    this.drawBoss();
    this.drawDust();
    this.drawBoard();
    if (this.mode === "bar" || (this.mode === "resolve" && this.rt < 110)) this.drawBar();
    for (const h of this.hazards) this.drawHazard(h);
    if (this.soulOn) this.drawSoul();
    this.drawHud();

    c.restore();

    if (this.flash > 0) {
      c.fillStyle = `rgba(255,255,255,${this.flash * 0.85})`;
      c.fillRect(0, 0, W, H);
    }
  }

  private drawBoss() {
    const c = this.ctx;

    // aura ungu di belakang Knight saat Nova / Roar + Bullet flow & Line grate VFX
    const glowOn = this.pose === "glow" || this.pose === "center";
    this.bossY += ((this.pose === "center" ? 54 : 0) - this.bossY) * 0.06;

    const flow = this.vfxImg("bulletFlow");
    if (flow && (this.mode === "enemy" || glowOn)) {
      c.save();
      c.globalAlpha = glowOn ? 0.36 : 0.18;
      const sx = this.reduce ? 0 : (this.frame * 0.6) % W;
      c.drawImage(flow, sx - W, 0, W, H);
      c.drawImage(flow, sx, 0, W, H);
      c.restore();
    }
    const grate = this.vfxImg("lineGrate");
    if (grate && glowOn) {
      c.save();
      c.globalAlpha = 0.28;
      const gx = this.reduce ? 0 : (this.frame * 3.5) % W;
      c.drawImage(grate, gx - W, 0, W, H);
      c.drawImage(grate, gx, 0, W, H);
      c.restore();
    }

    if (glowOn) {
      const ay = this.pose === "center" ? 150 : 80;
      const g = c.createRadialGradient(W / 2, ay, 10, W / 2, ay, 130);
      g.addColorStop(0, "rgba(190,150,255,0.55)");
      g.addColorStop(1, "rgba(190,150,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    }

    const im = this.currentBossImg();
    if (!im || this.pose === "vanish" || this.gone) return;

    const { rx, ry, rw, rh } = this.bossRect();

    c.save();
    c.imageSmoothingEnabled = false;

    // Efek afterimage khas Roaring Knight (2 bayangan tipis tertinggal di belakang)
    if (!this.reduce) {
      const trailX1 = Math.round(Math.sin(this.frame * 0.06 - 0.5) * 6);
      const trailY1 = Math.round(Math.cos(this.frame * 0.05 - 0.5) * 3);
      c.globalAlpha = 0.24;
      c.drawImage(im, rx - trailX1, ry - trailY1, rw, rh);

      const trailX2 = Math.round(Math.sin(this.frame * 0.06 - 1.1) * 11);
      const trailY2 = Math.round(Math.cos(this.frame * 0.05 - 1.1) * 5);
      c.globalAlpha = 0.11;
      c.drawImage(im, rx - trailX2, ry - trailY2, rw, rh);
    }

    // Sprite utama Knight (PNG transparan murni)
    c.globalAlpha = 1;
    if (this.bossHp <= 0 && !this.gone) {
      c.filter = "grayscale(1) brightness(1.3)";
    } else if (glowOn) {
      c.filter = "drop-shadow(0 0 8px #b896ff) brightness(1.25)";
    }
    c.drawImage(im, rx, ry, rw, rh);
    c.restore();
  }

  private drawBoard() {
    const c = this.ctx;
    const box = (r: Rect) => {
      c.fillStyle = "#000";
      c.fillRect(r.x, r.y, r.w, r.h);
      c.strokeStyle = "#fff";
      c.lineWidth = 4;
      c.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    };
    for (const r of this.boardRects()) box(r);

    if (this.pose === "point") {
      c.fillStyle = "rgba(170,70,255,0.16)";
      for (const r of this.boardRects()) c.fillRect(r.x + 4, r.y + 4, r.w - 8, r.h - 8);
    }

    // Split Flame di celah arena saat Board Rend membelah kotak
    if (this.split && this.split.gap > 6) {
      const sf = this.vfxImg("splitFlame", Math.floor(this.frame / 5));
      if (sf) {
        const b = this.board;
        c.save();
        c.globalAlpha = 0.85;
        if (this.split.axis === "v") {
          const cx = b.x + b.w / 2;
          c.translate(cx, b.y + b.h / 2);
          c.rotate(Math.PI / 2);
          c.drawImage(sf, -b.h / 2, -22, b.h, 44);
        } else {
          const cy = b.y + b.h / 2;
          c.drawImage(sf, b.x, cy - 22, b.w, 44);
        }
        c.restore();
      }
    }

    // garis tebasan saat kotak dibelah
    if (this.cut > 0) {
      const b = this.board;
      c.strokeStyle = "#fff";
      c.lineWidth = 6;
      c.beginPath();
      if (this.cutAxis === "v") {
        c.moveTo(b.x + b.w / 2, b.y - 20);
        c.lineTo(b.x + b.w / 2, b.y + b.h + 20);
      } else {
        c.moveTo(b.x - 20, b.y + b.h / 2);
        c.lineTo(b.x + b.w + 20, b.y + b.h / 2);
      }
      c.stroke();
    }

    // aura Crystal Nova + Sword Break shockwave ring
    if (this.pose === "center") {
      const g = c.createRadialGradient(W / 2, 150, 10, W / 2, 150, 150);
      g.addColorStop(0, "rgba(150,210,255,0.28)");
      g.addColorStop(1, "rgba(150,210,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);

      const sw = this.vfxImg("shockwave", Math.floor(this.frame / 8));
      if (sw) {
        c.save();
        c.globalAlpha = 0.55;
        c.drawImage(sw, W / 2 - 157, 150 - 113, 314, 227);
        c.restore();
      }
    }

    // titik hisap ROAR
    if (this.pose === "glow") {
      const cc = this.boardCenter();
      const r = 16 + Math.sin(this.frame * 0.2) * 5;
      const g = c.createRadialGradient(cc.x, cc.y, 2, cc.x, cc.y, r * 2.4);
      g.addColorStop(0, "rgba(255,255,255,0.95)");
      g.addColorStop(1, "rgba(160,110,255,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(cc.x, cc.y, r * 2.4, 0, Math.PI * 2);
      c.fill();
    }
  }

  private drawBar() {
    const c = this.ctx;
    const b = this.board;
    const cx = b.x + b.w / 2;
    const top = b.y + 14;
    const hgt = b.h - 28;

    // papan target: pita gelap bergradasi ke tengah
    c.fillStyle = "#101010";
    c.fillRect(b.x + 10, top, b.w - 20, hgt);
    for (let i = 0; i < 6; i++) {
      const w = (b.w - 20) * (1 - i * 0.17);
      c.strokeStyle = `rgba(255,255,255,${0.18 + i * 0.1})`;
      c.lineWidth = 2;
      c.strokeRect(cx - w / 2, top + i * 3, w, hgt - i * 6);
    }
    c.fillStyle = "#ffcc00";
    c.fillRect(cx - 2, top - 2, 4, hgt + 4);

    // kursor berkedip putih/hitam seperti di game
    const x = this.bar.x;
    const stopped = this.bar.stopped;
    const blink = stopped ? this.rt % 6 < 3 : this.frame % 8 < 4;
    c.fillStyle = blink ? "#fff" : "#444";
    c.fillRect(x - 5, top - 6, 10, hgt + 12);
    c.strokeStyle = "#000";
    c.lineWidth = 2;
    c.strokeRect(x - 5, top - 6, 10, hgt + 12);
  }

  private drawHazard(h: Hazard) {
    const c = this.ctx;

    if (h.k === "b") {
      c.save();
      c.translate(h.x, h.y);
      if (h.ghost) c.globalAlpha = 0.45;
      if (h.style === "star") {
        c.rotate(h.age * 0.12);
        const st = this.vfxImg("star", Math.floor(h.age / 5));
        if (st) {
          const sz = Math.max(18, Math.round(h.r * 3.4));
          c.drawImage(st, -sz / 2, -sz / 2, sz, sz);
        } else {
          c.fillStyle = "#cfeeff";
          c.beginPath();
          for (let i = 0; i < 8; i++) {
            const rr = i % 2 === 0 ? h.r * 1.7 : h.r * 0.65;
            const a = (i / 8) * Math.PI * 2;
            c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
          }
          c.closePath();
          c.fill();
        }
      } else if (h.style === "shard") {
        c.rotate(Math.atan2(h.vy, h.vx));
        c.fillStyle = "#8fd8ff";
        c.beginPath();
        c.moveTo(h.r * 1.6, 0);
        c.lineTo(0, h.r * 0.8);
        c.lineTo(-h.r * 1.2, 0);
        c.lineTo(0, -h.r * 0.8);
        c.closePath();
        c.fill();
      } else {
        c.fillStyle = h.ghost ? "#b090ff" : "#fff";
        c.beginPath();
        c.arc(0, 0, h.r, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
      return;
    }

    if (h.k === "blade") {
      c.save();
      c.translate(h.x, h.y);
      c.rotate(h.ang);
      const lockJitter = h.state === "lock" ? (Math.random() - 0.5) * 1.5 : 0;
      c.translate(0, lockJitter);
      const sw = this.vfxImg("sword");
      if (sw) {
        if (h.state === "fly") c.filter = "drop-shadow(0 0 6px #ff2b4b)";
        const drawW = h.len + 18;
        const drawH = Math.round(drawW * (32 / 99));
        c.drawImage(sw, -drawW / 2, -drawH / 2, drawW, drawH);
      } else {
        c.fillStyle = h.state === "fly" ? "#ff2b4b" : "#f2f2ff";
        c.fillRect(-h.len / 2, -2, h.len, 4);
        c.beginPath();
        c.moveTo(h.len / 2, -3);
        c.lineTo(h.len / 2 + 10, 0);
        c.lineTo(h.len / 2, 3);
        c.closePath();
        c.fill();
        c.fillStyle = "#5c5c7a";
        c.fillRect(-h.len / 2 - 2, -6, 4, 12);
      }
      c.restore();
      return;
    }

    if (h.k === "slash") {
      const len = 900;
      const dx = Math.cos(h.ang) * len;
      const dy = Math.sin(h.ang) * len;
      c.save();
      c.lineCap = "round";
      if (h.age < h.warn) {
        // telegraf garis merah, makin terang menjelang tebasan
        const a = 0.3 + 0.6 * (h.age / h.warn);
        c.strokeStyle = `rgba(255,43,75,${a})`;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(h.px - dx, h.py - dy);
        c.lineTo(h.px + dx, h.py + dy);
        c.stroke();
      } else {
        const t = h.age - h.warn;
        const fade = t < h.flash ? 1 : 1 - (t - h.flash) / 6;
        const qs = this.vfxImg("quickSlash", Math.min(3, Math.floor(t / 2)));
        if (qs) {
          c.translate(h.px, h.py);
          c.rotate(h.ang);
          c.globalAlpha = Math.max(0, fade);
          c.drawImage(qs, -340, -Math.max(22, h.w * 1.4), 680, Math.max(44, h.w * 2.8));
        } else {
          c.strokeStyle = `rgba(255,255,255,${Math.max(0, fade)})`;
          c.lineWidth = h.w * (t < h.flash ? 1 : Math.max(0.1, fade));
          c.beginPath();
          c.moveTo(h.px - dx, h.py - dy);
          c.lineTo(h.px + dx, h.py + dy);
          c.stroke();
        }
      }
      c.restore();
      return;
    }

    // baris pedang (Sword Tunnel): deretan sprite pedang menghadap ke bawah
    const sw = this.vfxImg("sword");
    for (let x = h.x; x < h.x + h.w - 1; x += 14) {
      const bw = Math.min(10, h.x + h.w - x - 2);
      if (bw <= 0) break;
      if (sw) {
        c.save();
        c.translate(x + bw / 2 + 2, h.y + h.h / 2 - 4);
        c.rotate(Math.PI / 2);
        c.drawImage(sw, -(h.h + 14) / 2, -(bw + 6) / 2, h.h + 14, bw + 6);
        c.restore();
      } else {
        c.fillStyle = "#e8e8f4";
        c.fillRect(x + 2, h.y - 14, bw, h.h);
        c.beginPath();
        c.moveTo(x + 2, h.y + h.h - 14);
        c.lineTo(x + 2 + bw, h.y + h.h - 14);
        c.lineTo(x + 2 + bw / 2, h.y + h.h + 2);
        c.closePath();
        c.fill();
        c.fillStyle = "#6a6a88";
        c.fillRect(x, h.y - 16, bw + 4, 4);
      }
    }
  }

  private drawSoul() {
    if (this.inv > 0 && this.frame % 8 < 4) return;
    const c = this.ctx;
    const sx = Math.round(this.soul.x);
    const sy = Math.round(this.soul.y);
    const ox = sx - 8;
    const oy = sy - 8;

    // Cincin putih graze khas Deltarune saat menyerempet serangan
    if (this.graze > 0) {
      const p = this.graze / GRAZE_FRAMES;
      c.save();
      c.globalAlpha = Math.min(1, p * 1.2);
      c.strokeStyle = "#ffffff";
      c.lineWidth = p > 0.55 ? 2 : 1.5;
      c.beginPath();
      c.arc(sx, sy, 13 + (1 - p) * 3, 0, Math.PI * 2);
      c.stroke();

      // Kilatan outline putih singkat tepat di sekeliling SOUL
      if (this.graze > GRAZE_FRAMES - 5) {
        c.globalAlpha = 0.7;
        c.fillStyle = "#ffffff";
        for (const [x, y, w, h] of SOUL_RECTS) {
          c.fillRect(ox + x - 1, oy + y - 1, w + 2, h + 2);
        }
      }
      c.restore();
    }

    c.fillStyle = "#ff2b4b";
    for (const [x, y, w, h] of SOUL_RECTS) c.fillRect(ox + x, oy + y, w, h);
  }

  private drawHud() {
    const c = this.ctx;

    // efek tebasan FIGHT / Rude Buster di tubuh Knight (Red Slash + Shockwave VFX)
    if (this.mode === "resolve" && this.rt >= 30 && this.rt < 50 && this.bar.dmg > 0) {
      const p = (this.rt - 30) / 20;
      const rs = this.vfxImg("redSlash", Math.min(3, Math.floor(p * 4)));
      if (rs) {
        c.save();
        c.drawImage(rs, W / 2 - 48, 18, 96, 136);
        if (this.bar.crit) {
          const sw = this.vfxImg("shockwave", Math.min(3, Math.floor(p * 4)));
          if (sw) {
            c.globalAlpha = 0.65 * (1 - p * 0.5);
            c.drawImage(sw, W / 2 - 110, 4, 220, 160);
          }
        }
        c.restore();
      } else {
        c.strokeStyle = "#fff";
        c.lineWidth = 6;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(W / 2 - 44, 24);
        c.lineTo(W / 2 - 44 + 88 * p, 24 + 88 * p);
        c.stroke();
      }
    }

    // bar HP Knight (abu-abu + hijau) muncul sesaat setelah kena
    if (this.hpShow > 0) {
      const w = 150;
      const x = W / 2 - w / 2;
      const y = 124;
      c.fillStyle = "#555";
      c.fillRect(x, y, w, 12);
      c.fillStyle = "#00c000";
      c.fillRect(x, y, w * (this.bossHp / BOSS_MAX_HP), 12);
    }

    // angka damage
    if (this.dmgNum.t >= 0 && this.dmgNum.t < 70) {
      const t = this.dmgNum.t;
      const bounce = Math.abs(Math.sin(Math.min(1, t / 14) * Math.PI)) * 22;
      c.font = `28px ${this.font}`;
      c.textAlign = "center";
      c.fillStyle = this.dmgNum.text === "MISS" ? "#c8c8c8" : "#ff3030";
      c.strokeStyle = "#000";
      c.lineWidth = 4;
      const y = 112 - bounce;
      c.strokeText(this.dmgNum.text, W / 2, y);
      c.fillText(this.dmgNum.text, W / 2, y);
    }
  }
}

/* ====================================================================
   SERANGAN KNIGHT (script berbasis generator: yield = tunggu N frame)
   ==================================================================== */

type Script = (e: Engine, d: number) => Generator<number, void, undefined>;

// 1. Crystal Barrage — kristal-bintang dari ujung jari, pecah jadi serpihan
function* crystalBarrage(e: Engine, d: number) {
  e.setBoardSize(215, 145);
  e.pose = "point";
  e.sfx("alert");
  yield 45;

  const volleys = Math.round(5 + d * 2);
  for (let v = 0; v < volleys; v++) {
    const base = Math.atan2(e.soul.y - FINGER.y, e.soul.x - FINGER.x);
    const n = v % 2 === 0 ? 6 : 5;
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * 0.3 + Math.sin(v * 1.7) * 0.15;
      const sp = 2.6 * Math.min(d, 1.7);
      e.bullet({
        x: FINGER.x,
        y: FINGER.y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 6,
        dmg: 12,
        style: "star",
        burst: { at: 38, count: 7, speed: 2.5, dmg: 8 },
      });
    }
    e.sfx("blip");
    yield Math.max(18, 34 - d * 6);
  }
  yield 90;
}

// 2. Knife Dance — pisau mengunci SOUL dari berbagai arah, lalu melesat merah
function* knifeDance(e: Engine, d: number) {
  e.setBoardSize(260, 145);
  e.pose = "raise";
  e.sfx("alert");
  yield 45;

  const axes = [0, Math.PI / 2, Math.PI / 4, (3 * Math.PI) / 4];
  const rounds = 4;
  for (let r = 0; r < rounds; r++) {
    const n = 5 + Math.floor(d * 2);
    for (let i = 0; i < n; i++) {
      const a = axes[(i + r) % 4];
      const sgn = i % 2 === 0 ? 1 : -1;
      const dist = 190;
      const tx = e.soul.x + (Math.random() - 0.5) * 40;
      const ty = e.soul.y + (Math.random() - 0.5) * 40;
      e.blade(
        tx - Math.cos(a) * dist * sgn,
        ty - Math.sin(a) * dist * sgn,
        a,
        40 + i * 5,
        7 + d,
        22
      );
    }
    yield Math.max(58, 88 - d * 12);
  }
  yield 60;
}

// 3. Board Rend — kotak dibelah, proyektil diagonal (putaran lanjut: 2x belahan)
function* boardRend(e: Engine, d: number) {
  e.setBoardSize(320, 175);
  e.pose = "raise";
  yield 55;

  const first: "v" | "h" = Math.random() < 0.5 ? "v" : "h";
  const passes = d > 1.4 ? 2 : 1;

  for (let p = 0; p < passes; p++) {
    const axis: "v" | "h" = p === 0 ? first : first === "v" ? "h" : "v";
    e.sfx("slash");
    e.addShake(8);
    e.doSplit(axis, 44);
    yield 24;

    const b = e.target;
    const count = Math.round(14 + d * 6);
    for (let i = 0; i < count; i++) {
      const fromLeft = Math.random() < 0.5;
      const sx = fromLeft ? b.x - 14 : b.x + b.w + 14;
      const sy = b.y + Math.random() * b.h;
      const s = 2.6 * Math.min(d, 1.7);
      if (i % 3 === 2) {
        const a = Math.atan2(e.soul.y - sy, e.soul.x - sx);
        e.bullet({ x: sx, y: sy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 6, dmg: 14, style: "shard" });
      } else {
        e.bullet({
          x: sx,
          y: sy,
          vx: fromLeft ? s : -s,
          vy: (Math.random() < 0.5 ? 1 : -1) * s * 0.85,
          r: 6,
          dmg: 14,
          style: "shard",
        });
      }
      yield Math.max(6, 12 - d * 2);
    }
    yield 70;
    e.unsplit();
    yield 36;
  }
  yield 10;
}

// 4. Sword Tunnel — Knight lenyap, lorong pedang menerjang SOUL
function* swordTunnel(e: Engine, d: number) {
  e.setBoardSize(260, 190);
  e.pose = "vanish";
  e.sfx("alert");
  yield 55;

  const b = e.target;
  const L = b.x;
  const R = b.x + b.w;
  const speed = 3.8 + d * 0.6;
  const spacing = 44;
  const gapW = Math.max(62, 86 - d * 8);
  const phase = Math.random() * 6;
  const freq = 0.5;
  const amp = Math.min(66, (b.w - gapW) / 2 - 8);

  for (let i = 0; i < 32; i++) {
    const cx = (L + R) / 2 + Math.sin(phase + i * freq) * amp;
    const gl = cx - gapW / 2;
    const gr = cx + gapW / 2;
    e.sword(L, b.y - 18, gl - L, speed, 26);
    e.sword(gr, b.y - 18, R - gr, speed, 26);
    yield Math.round(spacing / speed);
  }
  yield 80;
}

// 5. Sanguine Slash — garis merah lalu tebasan, tiap ronde nambah garis
function* sanguineSlash(e: Engine, d: number) {
  e.setBoardSize(240, 170);
  e.pose = "raise";
  yield 45;

  const rounds = Math.round(6 + (d - 1) * 5);
  for (let r = 0; r < rounds; r++) {
    const lines = Math.min(1 + Math.floor(r * 0.8), 5);
    for (let j = 0; j < lines; j++) {
      const jitter = j === 0 ? 10 : 70;
      e.slash(
        e.soul.x + (Math.random() - 0.5) * 2 * jitter,
        e.soul.y + (Math.random() - 0.5) * 2 * jitter,
        Math.random() * Math.PI,
        Math.max(22, 38 - d * 5),
        10,
        18,
        32
      );
    }
    e.sfx("slashWarn");
    yield Math.max(42, 70 - d * 8) + 10;
  }
  yield 35;
}

// 6. Crystal Nova — Knight ke tengah layar (HP 75%), tarik kristal acak lalu
//    berputar, bintang pola 8, semburan 3 bintang acak, tutup dengan tebasan diagonal.
function* crystalNova(e: Engine, d: number) {
  e.setBoardFull();
  e.pose = "center";
  e.soul = { x: W / 2, y: 275 };
  e.sfx("roar");
  e.sfx("novaCharge");
  e.addFlash(0.7);
  e.addShake(12);
  yield 90;

  const c = e.boardCenter();
  const P1 = { x: 70, y: 60 }; // dua titik berlawanan
  const P2 = { x: W - 70, y: H - 60 };

  // A. tarik kristal acak ke arah Knight (hiasan)
  for (let i = 0; i < 30; i++) {
    for (const P of [P1, P2]) {
      const sx = P.x + (Math.random() - 0.5) * 90;
      const sy = P.y + (Math.random() - 0.5) * 90;
      const tx = c.x + (Math.random() - 0.5) * 160;
      const ty = c.y + (Math.random() - 0.5) * 100;
      e.bullet({ x: sx, y: sy, vx: (tx - sx) / 38, vy: (ty - sy) / 38, r: 4, dmg: 0, style: "shard", ghost: true, life: 38 });
    }
    if (i % 5 === 0) e.sfx("blip");
    yield 3;
  }
  yield 10;

  // B. pola berputar dari dua titik berlawanan (kali ini melukai)
  e.pull = 0.4;
  for (let t = 0; t < 150; t++) {
    if (t % 3 === 0) {
      for (const [P, flip] of [
        [P1, 1],
        [P2, -1],
      ] as const) {
        const base = Math.atan2(c.y - P.y, c.x - P.x);
        const a = base + t * 0.2 * flip;
        const sp = 2.7;
        e.bullet({ x: P.x, y: P.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 4, dmg: 9, style: "shard", life: 130 });
      }
    }
    yield 1;
  }
  e.pull = 0;
  yield 40;
  e.inv = Math.max(e.inv, 40);

  // C. 8 bintang berpola bintang, 3 gelombang berputar
  for (let w = 0; w < 3; w++) {
    const off = w * (Math.PI / 8) + Math.random() * 0.2;
    for (let i = 0; i < 8; i++) {
      const a = off + (i / 8) * Math.PI * 2;
      e.bullet({
        x: c.x,
        y: c.y,
        vx: Math.cos(a) * 2.2,
        vy: Math.sin(a) * 2.2,
        r: 7,
        dmg: 14,
        style: "star",
        burst: { at: 46, count: 8, speed: 2.4, dmg: 9 },
      });
    }
    e.sfx("blip");
    yield 52;
  }
  yield 20;

  // D. semburan 3 bintang, sebaran acak
  const bursts = Math.round(7 + d * 2);
  for (let b = 0; b < bursts; b++) {
    const dir = Math.atan2(e.soul.y - c.y, e.soul.x - c.x) + (Math.random() - 0.5) * 2.4;
    for (let k = -1; k <= 1; k++) {
      const a = dir + k * (0.25 + Math.random() * 0.45);
      const sp = 2.4 + Math.random() * 0.8;
      e.bullet({
        x: c.x,
        y: c.y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 7,
        dmg: 14,
        style: "star",
        burst: { at: 38 + Math.floor(Math.random() * 22), count: 8, speed: 2.4, dmg: 9 },
      });
    }
    e.sfx("blip");
    yield Math.max(26, 44 - d * 8);
  }
  yield 90;

  // E. tebasan diagonal menembus tengah layar
  const diag = Math.random() < 0.5 ? Math.PI / 4 : -Math.PI / 4;
  e.slash(c.x, c.y, diag, 70, 18, 46, 50);
  e.sfx("alert");
  yield 120;
  e.flash = 0;
}

const ATTACKS: Record<AttackKind, Script> = {
  barrage: crystalBarrage,
  knife: knifeDance,
  rend: boardRend,
  tunnel: swordTunnel,
  sanguine: sanguineSlash,
  nova: crystalNova,
};
// Pool serangan acak (shuffle-bag): tiap putaran diacak dan tidak pernah
// mengulang serangan yang sama dua kali berturut-turut.
const ATTACK_POOL: AttackKind[] = ["barrage", "knife", "rend", "tunnel", "sanguine"];

function shuffleAttacks(avoidFirst: AttackKind | null): AttackKind[] {
  const bag = [...ATTACK_POOL];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  // pastikan elemen pertama yang akan di-pop (ujung array) tidak sama dengan serangan sebelumnya
  if (avoidFirst && bag[bag.length - 1] === avoidFirst) {
    const swapIdx = Math.floor(Math.random() * (bag.length - 1));
    [bag[bag.length - 1], bag[swapIdx]] = [bag[swapIdx], bag[bag.length - 1]];
  }
  return bag;
}

/* ====================================================================
   UI (React)
   ==================================================================== */

type Phase = "intro" | "menu" | "act" | "item" | "bar" | "dialog" | "enemy" | "won" | "lost";

const MENU = ["FIGHT", "ACT", "ITEM", "MERCY"] as const;
const ACTS = [
  { name: "Check", tp: 0 },
  { name: "Hold Breath", tp: 0 },
  { name: "Heal Prayer", tp: 32 },
  { name: "Rude Buster", tp: 50 },
] as const;
const FLAVOR = [
  "* The Roaring Knight's blade gleams.",
  "* A cold wind howls through the arena.",
  "* The Knight stares. It does not blink.",
  "* Your SOUL trembles... but holds.",
];

type Item = { name: string; heal: number; left: number };
const START_ITEMS: Item[] = [
  { name: "Dark Candy", heal: 30, left: 2 },
  { name: "CD Bagel", heal: 55, left: 1 },
];

const CSS = `
.rk-wrap { max-width: 640px; margin: 0 auto; container-type: inline-size; font-family: var(--font-terminal), monospace; color: #fff; }
.rk-stage { position: relative; background: #000; }
.rk-canvas { display: block; width: 100%; height: auto; image-rendering: pixelated; font-family: var(--font-pixel), monospace; touch-action: none; user-select: none; }
.rk-boss { position: absolute; left: 35.9375%; top: 1.8%; width: 28.125%; height: auto; image-rendering: pixelated; mix-blend-mode: screen; pointer-events: none; user-select: none; transition: opacity 0.15s linear; }
.rk-overlay { position: absolute; left: 6.25%; top: 48.5%; width: 87.5%; height: 45.4%; padding: 3.4cqw 3.8cqw; overflow: hidden; font-size: 3.7cqw; line-height: 1.45; }
.rk-overlay--won { display: flex; flex-direction: column; justify-content: space-between; align-items: flex-start; padding: 2.6cqw 3.8cqw 3cqw; }
.rk-overlay--tap { cursor: pointer; }
.rk-go--sm { font-size: 2.2cqw; padding: 0.9cqw 2.8cqw; border-width: 0.45cqw; }
.rk-dialog-next { position: absolute; right: 3cqw; bottom: 2cqw; font-family: var(--font-pixel), monospace; font-size: 2.2cqw; color: #ff0; animation: ut-blink 0.8s steps(1) infinite; }
.rk-back-item { color: #8b8b8b; }
.rk-touch { display: none; align-items: center; justify-content: space-between; gap: 1rem; max-width: 640px; margin: 0.85rem auto 0; padding: 0 0.25rem; user-select: none; -webkit-user-select: none; }
.rk-dpad { display: grid; grid-template-columns: repeat(3, 44px); grid-template-rows: repeat(3, 44px); gap: 4px; }
.rk-pad-btn { display: flex; align-items: center; justify-content: center; background: #000; border: 2px solid #fff; color: #fff; font-family: var(--font-pixel), monospace; font-size: 0.75rem; touch-action: none; cursor: pointer; }
.rk-pad-btn:active { background: #fff; color: #000; }
.rk-pad-up { grid-column: 2; grid-row: 1; }
.rk-pad-left { grid-column: 1; grid-row: 2; }
.rk-pad-right { grid-column: 3; grid-row: 2; }
.rk-pad-down { grid-column: 2; grid-row: 3; }
.rk-ab { display: flex; align-items: center; gap: 0.75rem; }
.rk-ab-btn { width: 56px; height: 56px; display: flex; align-items: center; justify-content: center; background: #000; border: 3px solid #ff7f27; color: #ff7f27; font-family: var(--font-pixel), monospace; font-size: 0.85rem; touch-action: none; cursor: pointer; }
.rk-ab-btn--z { border-color: #ff2b4b; color: #ff2b4b; }
.rk-ab-btn:active { background: #ff0; border-color: #ff0; color: #000; }
@media (hover: none) and (pointer: coarse) {
  .rk-touch { display: flex; }
}
.rk-text { margin: 0; white-space: pre-wrap; color: #fff; }
.rk-list { display: grid; grid-template-columns: 1fr 1fr; gap: 1.4cqw 3cqw; align-content: start; }
.rk-item { display: flex; align-items: center; gap: 1.6cqw; background: none; border: 0; color: #fff; font: inherit; text-align: left; cursor: pointer; padding: 0; }
.rk-item[disabled] { color: #808080; cursor: default; }
.rk-soulslot { width: 2.6cqw; height: 2.6cqw; display: inline-flex; align-items: center; justify-content: center; flex: none; }
.rk-intro { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2.4cqw; background: rgba(0,0,0,0.8); text-align: center; padding: 0 6cqw; }
.rk-intro p { margin: 0; font-size: 3.8cqw; }
.rk-go { background: #000; color: #ff7f27; border: 0.6cqw solid #ff7f27; font-family: var(--font-pixel), monospace; font-size: 3.4cqw; padding: 1.4cqw 5cqw; cursor: pointer; }
.rk-go:hover, .rk-go:focus-visible { color: #ff0; border-color: #ff0; outline: none; }
.rk-hud { display: flex; align-items: center; justify-content: space-between; gap: 2.2cqw; padding: 1.6cqw 2cqw 0.6cqw; font-size: 3.3cqw; white-space: nowrap; }
.rk-hud__name { overflow: hidden; text-overflow: ellipsis; max-width: 20cqw; }
.rk-hud__lbl { font-family: var(--font-pixel), monospace; font-size: 2.2cqw; }
.rk-hp { display: flex; align-items: center; gap: 1.4cqw; }
.rk-hp__bar { width: 17cqw; height: 3.4cqw; background: #c00; }
.rk-hp__fill { height: 100%; background: #ff0; }
.rk-tp { display: flex; align-items: center; gap: 1.2cqw; color: #ff7f27; }
.rk-tp__bar { width: 13cqw; height: 3.4cqw; background: #2b1408; border: 0.3cqw solid #ff7f27; }
.rk-tp__fill { height: 100%; background: #ff7f27; transition: width 0.12s linear, background 0.15s; }
.rk-tp--ready { color: #ffe600; }
.rk-tp--ready .rk-tp__bar { border-color: #ffe600; }
.rk-tp--ready .rk-tp__fill { background: #ffe600; }
.rk-tp-cost { margin-left: auto; font-family: var(--font-pixel), monospace; font-size: 2cqw; color: #ff7f27; }
.rk-item[disabled] .rk-tp-cost { color: #666; }
.rk-btns { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2cqw; padding: 1cqw 0.5cqw 0; }
.rk-btn { display: flex; align-items: center; justify-content: center; gap: 1.2cqw; background: #000; border: 0.6cqw solid #ff7f27; color: #ff7f27; font-family: var(--font-pixel), monospace; font-size: 3cqw; padding: 1.5cqw 0; cursor: pointer; }
.rk-btn--on { border-color: #ff0; color: #ff0; }
.rk-btn--dim .rk-btn__label { text-decoration: line-through; opacity: 0.7; }
.rk-btn[disabled] { cursor: default; }
`;

export default function RoarKnightGame() {
  const { play, setBgmPaused } = useSound();
  const playRef = useRef(play);
  const bgmRef = useRef(setBgmPaused);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);

  // Update ref di effect, bukan saat render (aturan react-hooks)
  useEffect(() => {
    playRef.current = play;
    bgmRef.current = setBgmPaused;
  }, [play, setBgmPaused]);

  const [phase, setPhase] = useState<Phase>("intro");
  useEffect(() => {
    bgmRef.current(phase === "lost");
  }, [phase]);
  // pastikan BGM tidak tertahan kalau komponen ditinggalkan saat game over
  useEffect(() => () => bgmRef.current(false), []);
  useEffect(() => {
    preloadSounds([
      "roar",
      "slash",
      "hurt",
      "boxbreak",
      "bossHurt",
      "bossFade",
      "bossWin",
      "novaCharge",
      "starBurst",
      "swordDrop",
      "slashWarn",
    ]);
  }, []);
  const [menuIdx, setMenuIdx] = useState(0);
  const [subIdx, setSubIdx] = useState(0);
  const [text, setText] = useState("");
  const [hp, setHp] = useState(PLAYER_MAX_HP);
  const [tp, setTp] = useState(0);
  const [items, setItems] = useState<Item[]>(START_ITEMS);

  // meta battle (tidak perlu me-render ulang)
  const meta = useRef<{
    turn: number;
    novaDone: boolean;
    justNova: boolean;
    guardDown: boolean;
    bag: AttackKind[];
    lastAttack: AttackKind | null;
  }>({
    turn: 0,
    novaDone: false,
    justNova: false,
    guardDown: false,
    bag: [],
    lastAttack: null,
  });
  const typed = useRef(false);

  // cermin state terbaru untuk handler keyboard & callback engine
  const ui = useRef({ phase, menuIdx, subIdx, items });
  useEffect(() => {
    ui.current = { phase, menuIdx, subIdx, items };
  }, [phase, menuIdx, subIdx, items]);

  const showText = useCallback((t: string) => {
    typed.current = false;
    setText(t);
  }, []);

  const beginEnemyTurn = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const m = meta.current;
    let kind: AttackKind;
    // HARD: kesulitan awal 1.2, naik 0.25 tiap putaran 5 serangan
    const diff = 1.2 + Math.floor(m.turn / ATTACK_POOL.length) * 0.25;
    if (!m.novaDone && eng.bossHp <= NOVA_THRESHOLD) {
      kind = "nova";
      m.novaDone = true;
      m.justNova = true;
    } else {
      if (m.bag.length === 0) m.bag = shuffleAttacks(m.lastAttack);
      kind = m.bag.pop()!;
      m.lastAttack = kind;
      m.turn++;
    }
    setPhase("enemy");
    eng.startEnemyTurn(kind, diff);
  }, []);

  const backToMenu = useCallback(() => {
    const m = meta.current;
    setPhase("menu");
    if (m.justNova) {
      m.justNova = false;
      m.guardDown = true;
      showText("* The Roaring Knight lowers its blade.\n* Its guard is down!");
    } else {
      showText(FLAVOR[Math.floor(Math.random() * FLAVOR.length)]);
    }
  }, [showText]);

  const startBattle = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.reset();
    meta.current = {
      turn: 0,
      novaDone: false,
      justNova: false,
      guardDown: false,
      bag: shuffleAttacks(null),
      lastAttack: null,
    };
    setHp(PLAYER_MAX_HP);
    setTp(0);
    setItems(START_ITEMS.map((i) => ({ ...i })));
    setMenuIdx(0);
    setSubIdx(0);
    playRef.current("encounter");
    setPhase("menu");
    showText("* The Roaring Knight appeared.");
  }, [showText]);

  const dialog = useCallback((t: string) => {
    setPhase("dialog");
    showText(t);
  }, [showText]);

  const advanceDialog = useCallback(() => beginEnemyTurn(), [beginEnemyTurn]);

  const confirmMenu = useCallback((idx: number) => {
    const eng = engineRef.current;
    if (!eng) return;
    playRef.current("select");
    if (idx === 0) {
      setPhase("bar");
      eng.startFightBar(meta.current.guardDown);
    } else if (idx === 1) {
      setSubIdx(0);
      setPhase("act");
    } else if (idx === 2) {
      setSubIdx(0);
      setPhase("item");
    } else {
      playRef.current("back");
      showText("* The Roaring Knight can't be spared.\n* There is no mercy here.");
    }
  }, [showText]);

  const doAct = useCallback((i: number) => {
    const eng = engineRef.current;
    const act = ACTS[i];
    if (!eng || !act) return;
    if (act.tp > 0 && eng.tp < act.tp) {
      playRef.current("back");
      return;
    }

    if (i === 0) {
      playRef.current("select");
      dialog(
        "* ROARING KNIGHT - ATK ?? DEF ??\n* Graze its attacks to build TP for Heal Prayer or Rude Buster!"
      );
    } else if (i === 1) {
      playRef.current("select");
      if (eng.speedBonus) {
        dialog("* You're already holding your breath.");
      } else {
        eng.speedBonus = true;
        dialog("* You held your breath.\n* Your SOUL feels lighter. SPEED up!");
      }
    } else if (i === 2) {
      eng.spendTp(act.tp);
      playRef.current("heal");
      const before = eng.hp;
      eng.heal(40);
      const gained = eng.hp - before;
      dialog(
        `* You cast HEAL PRAYER!\n* ${eng.hp >= PLAYER_MAX_HP ? "HP maxed out!" : `Recovered ${gained} HP.`}`
      );
    } else if (i === 3) {
      eng.spendTp(act.tp);
      setPhase("bar");
      eng.castBuster(meta.current.guardDown);
    }
  }, [dialog]);

  const doItem = useCallback((i: number) => {
    const eng = engineRef.current;
    const it = ui.current.items[i];
    if (!eng || !it || it.left <= 0) {
      playRef.current("back");
      return;
    }
    playRef.current("heal");
    const before = eng.hp;
    eng.heal(it.heal);
    const gained = eng.hp - before;
    setItems((prev) => prev.map((x, n) => (n === i ? { ...x, left: x.left - 1 } : x)));
    dialog(
      `* You used the ${it.name}.\n* ${eng.hp >= PLAYER_MAX_HP ? "HP maxed out!" : `Recovered ${gained} HP.`}`
    );
  }, [dialog]);

  // fungsi terbaru diakses engine / keyboard lewat ref (hindari closure basi)
  const fns = useRef({ beginEnemyTurn, backToMenu, startBattle, confirmMenu, doAct, doItem, advanceDialog });
  useEffect(() => {
    fns.current = { beginEnemyTurn, backToMenu, startBattle, confirmMenu, doAct, doItem, advanceDialog };
  }, [beginEnemyTurn, backToMenu, startBattle, confirmMenu, doAct, doItem, advanceDialog]);

  /* ---------- engine ---------- */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new Engine(canvas, (n) => playRef.current(n), {
      onHp: (v) => setHp(v),
      onTp: (v) => setTp(v),
      onTurnEnd: () => fns.current.backToMenu(),
      onFightDone: () => {
        const eng = engineRef.current;
        if (eng && eng.bossHp <= 0) {
          playRef.current("bossWin");
          markVisited("/roar");
          emitHudToast("* KNIGHT DEFEATED! ★");
          setPhase("won");
          typed.current = false;
          setText("* YOU WON!\n* The Roaring Knight fades into the dark.");
        } else {
          fns.current.beginEnemyTurn();
        }
      },
      onDeath: () => {
        playRef.current("hurt");
        setPhase("lost");
      },
    });
    engineRef.current = engine;
    engine.start();
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  /* ---------- datang dari transisi encounter → langsung bertarung ---------- */
  useEffect(() => {
    const KEY = "encounter:pending"; // sama dengan ENCOUNTER_KEY di EncounterProvider
    let raw: string | null = null;
    try {
      raw = sessionStorage.getItem(KEY);
    } catch {
      /* abaikan */
    }
    if (!raw) return; // buka langsung via URL → tetap tampilkan layar intro + tombol FIGHT

    const [state, ts] = raw.split(":");
    if (Date.now() - Number(ts) > 10000) {
      try {
        sessionStorage.removeItem(KEY);
      } catch {
        /* abaikan */
      }
      return; // penanda basi
    }

    let done = false;
    const fire = () => {
      if (done) return;
      done = true;
      try {
        sessionStorage.removeItem(KEY);
      } catch {
        /* abaikan */
      }
      fns.current.startBattle();
    };

    window.addEventListener("encounter:reveal", fire);
    // cadangan kalau event terlewat
    const t = setTimeout(fire, state === "go" ? 0 : 2500);
    return () => {
      window.removeEventListener("encounter:reveal", fire);
      clearTimeout(t);
    };
  }, []);

  /* ---------- keyboard ---------- */
  useEffect(() => {
    const ARROWS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];

    // kembali dari submenu: tampilkan flavor baru
    const showTextSafe = () => {
      typed.current = false;
      setText(FLAVOR[Math.floor(Math.random() * FLAVOR.length)]);
    };

    const onDown = (e: KeyboardEvent) => {
      if (!e.isTrusted) return; // abaikan event sintetis (lihat skip teks)
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;

      const { phase: ph, menuIdx: mi, subIdx: si, items: its } = ui.current;
      const eng = engineRef.current;
      if (!eng) return;

      // gerak SOUL saat giliran Knight
      if (ARROWS.includes(e.key)) {
        eng.keys.add(e.key);
        if (ph !== "intro" && ph !== "lost") e.preventDefault();
      }
      if (ph === "enemy") return;

      const confirm = e.key === "z" || e.key === "Z" || e.key === "Enter";
      const cancel = e.key === "x" || e.key === "X" || e.key === "Shift";

      if (ph === "bar") {
        if (confirm && !e.repeat) {
          e.preventDefault();
          eng.pressConfirm();
        }
        return;
      }

      if (ph === "menu") {
        if (e.key === "ArrowLeft") {
          const n = (mi + MENU.length - 1) % MENU.length;
          setMenuIdx(n);
          playRef.current("move");
        } else if (e.key === "ArrowRight") {
          const n = (mi + 1) % MENU.length;
          setMenuIdx(n);
          playRef.current("move");
        } else if (confirm && !e.repeat) {
          e.preventDefault();
          fns.current.confirmMenu(mi);
        }
        return;
      }

      if (ph === "act" || ph === "item") {
        const len = ph === "act" ? ACTS.length : its.length;
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          setSubIdx((si + len - 1) % len);
          playRef.current("move");
        } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          setSubIdx((si + 1) % len);
          playRef.current("move");
        } else if (confirm && !e.repeat) {
          e.preventDefault();
          if (ph === "act") fns.current.doAct(si);
          else fns.current.doItem(si);
        } else if (cancel && !e.repeat) {
          setPhase("menu");
          showTextSafe();
          playRef.current("back");
        }
        return;
      }

      if (ph === "dialog") {
        if (confirm && !e.repeat) {
          e.preventDefault();
          if (typed.current) fns.current.advanceDialog();
          else window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" })); // skip ketikan
        }
        return;
      }

      if (ph === "won" && confirm && !e.repeat) {
        e.preventDefault();
        fns.current.startBattle();
      }
    };

    const onUp = (e: KeyboardEvent) => engineRef.current?.keys.delete(e.key);
    const onBlur = () => engineRef.current?.keys.clear();

    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  /* ---------- kontrol sentuh (mobile / tablet) ---------- */
  const dragRef = useRef<{ id: number; x: number; y: number } | null>(null);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const eng = engineRef.current;
    if (!eng) return;

    if (ui.current.phase === "bar") {
      e.preventDefault();
      eng.pressConfirm();
      return;
    }

    if (ui.current.phase === "enemy") {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    const eng = engineRef.current;
    if (!drag || drag.id !== e.pointerId || !eng) return;

    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dx = ((e.clientX - drag.x) * W) / rect.width;
    const dy = ((e.clientY - drag.y) * H) / rect.height;
    drag.x = e.clientX;
    drag.y = e.clientY;
    eng.addTouchDelta(dx, dy);
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current?.id === e.pointerId) {
      dragRef.current = null;
    }
  };

  const handleDialogTap = () => {
    if (ui.current.phase !== "dialog") return;
    if (typed.current) fns.current.advanceDialog();
    else window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
  };

  const cancelSubmenu = () => {
    if (ui.current.phase !== "act" && ui.current.phase !== "item") return;
    setPhase("menu");
    typed.current = false;
    setText(FLAVOR[Math.floor(Math.random() * FLAVOR.length)]);
    playRef.current("back");
  };

  const pressVirtualZ = () => {
    const { phase: ph, menuIdx: mi, subIdx: si } = ui.current;
    const eng = engineRef.current;
    if (!eng) return;
    if (ph === "intro" || ph === "won") fns.current.startBattle();
    else if (ph === "bar") eng.pressConfirm();
    else if (ph === "menu") fns.current.confirmMenu(mi);
    else if (ph === "act") fns.current.doAct(si);
    else if (ph === "item") fns.current.doItem(si);
    else if (ph === "dialog") handleDialogTap();
  };

  const handlePadDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    const key = e.currentTarget.dataset.key;
    if (!key) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    engineRef.current?.keys.add(key);
  };

  const handlePadUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const key = e.currentTarget.dataset.key;
    if (!key) return;
    engineRef.current?.keys.delete(key);
  };

  /* ---------- game over (reuse komponen GameOver) ---------- */
  const handleGameOverPhase = (p: GameOverPhase) => {
    if (p === "crack") playRef.current("crack");
    else if (p === "shatter") playRef.current("shatter");
    else if (p === "text") playRef.current("gameover");
  };
  const handleGameOverDone = () => {
    engineRef.current?.reset();
    setPhase("intro");
  };

  /* ---------- render ---------- */
  const showOverlay =
    phase === "menu" || phase === "act" || phase === "item" || phase === "dialog" || phase === "won";
  const menuActive = phase === "menu" || phase === "act" || phase === "item";
  const typedText = (
    <TypewriterText
      key={text}
      text={text}
      speed={26}
      className="rk-text"
      onComplete={() => {
        typed.current = true;
      }}
    />
  );

  return (
    <section className="ut-section ut-roar">
      <style>{CSS}</style>

      <div className="ut-section__head">
        <h2 className="ut-section__title">THE ROARING KNIGHT</h2>
        <p className="ut-section__sub">* SECRET BOSS</p>
      </div>

      <div className="rk-wrap">
        <div className="rk-stage">
          <canvas
            ref={canvasRef}
            className="rk-canvas"
            aria-label="Battle arena: The Roaring Knight"
            role="img"
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerCancel={handleCanvasPointerUp}
          />

          {showOverlay && (
            <div
              className={`rk-overlay ${phase === "dialog" ? "rk-overlay--tap" : ""} ${phase === "won" ? "rk-overlay--won" : ""}`}
              onClick={phase === "dialog" ? handleDialogTap : undefined}
            >
              {(phase === "menu" || phase === "dialog" || phase === "won") && typedText}

              {phase === "dialog" && (
                <span className="rk-dialog-next" aria-hidden="true">
                  ▼
                </span>
              )}

              {phase === "won" && (
                <button type="button" className="rk-go rk-go--sm" onClick={() => fns.current.startBattle()}>
                  PLAY AGAIN
                </button>
              )}

              {phase === "act" && (
                <div className="rk-list">
                  {ACTS.map((a, i) => {
                    const locked = a.tp > 0 && tp < a.tp;
                    return (
                      <button
                        key={a.name}
                        type="button"
                        className="rk-item"
                        disabled={locked}
                        onMouseEnter={() => i !== subIdx && (setSubIdx(i), playRef.current("move"))}
                        onClick={() => fns.current.doAct(i)}
                      >
                        <span className="rk-soulslot">{subIdx === i && <SoulHeart size={14} animated={false} />}</span>
                        <span>* {a.name}</span>
                        {a.tp > 0 && <span className="rk-tp-cost">{a.tp}%</span>}
                      </button>
                    );
                  })}
                  <button type="button" className="rk-item rk-back-item" onClick={cancelSubmenu}>
                    <span className="rk-soulslot" />
                    ◀ Back
                  </button>
                </div>
              )}

              {phase === "item" && (
                <div className="rk-list">
                  {items.map((it, i) => (
                    <button
                      key={it.name}
                      type="button"
                      className="rk-item"
                      disabled={it.left <= 0}
                      onMouseEnter={() => i !== subIdx && (setSubIdx(i), playRef.current("move"))}
                      onClick={() => fns.current.doItem(i)}
                    >
                      <span className="rk-soulslot">{subIdx === i && <SoulHeart size={14} animated={false} />}</span>
                      * {it.name} x{it.left}
                    </button>
                  ))}
                  <button type="button" className="rk-item rk-back-item" onClick={cancelSubmenu}>
                    <span className="rk-soulslot" />
                    ◀ Back
                  </button>
                </div>
              )}
            </div>
          )}

          {phase === "intro" && (
            <div className="rk-intro">
              <p>* The ROARING KNIGHT draws near!</p>
              <button type="button" className="rk-go" onClick={() => fns.current.startBattle()} onMouseEnter={() => play("move")}>
                FIGHT
              </button>
            </div>
          )}
        </div>

        <div className="rk-hud">
          <span className="rk-hud__name">{String(PLAYER.name).toUpperCase()}</span>
          <span className="rk-hud__lbl">LV {PLAYER.level}</span>
          <span className="rk-hp">
            <span className="rk-hud__lbl">HP</span>
            <span className="rk-hp__bar">
              <span className="rk-hp__fill" style={{ display: "block", width: `${(hp / PLAYER_MAX_HP) * 100}%` }} />
            </span>
            <span>
              {hp}/{PLAYER_MAX_HP}
            </span>
          </span>
          <span className={`rk-tp ${tp >= 50 ? "rk-tp--ready" : ""}`} title="Tension Points — graze attacks to charge">
            <span className="rk-hud__lbl">TP</span>
            <span className="rk-tp__bar">
              <span className="rk-tp__fill" style={{ display: "block", width: `${tp}%` }} />
            </span>
            <span>{tp}%</span>
          </span>
        </div>

        <div className="rk-btns">
          {MENU.map((label, i) => {
            const on = menuActive && menuIdx === i;
            return (
              <button
                key={label}
                type="button"
                disabled={phase !== "menu"}
                className={`rk-btn ${on ? "rk-btn--on" : ""} ${label === "MERCY" ? "rk-btn--dim" : ""}`}
                onMouseEnter={() => {
                  if (phase === "menu" && menuIdx !== i) {
                    setMenuIdx(i);
                    playRef.current("move");
                  }
                }}
                onClick={() => phase === "menu" && fns.current.confirmMenu(i)}
              >
                <span className="rk-soulslot">{on && <SoulHeart size={14} animated={false} />}</span>
                <span className="rk-btn__label">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Kontrol sentuh khusus layar touch (HP/tablet) */}
      <div className="rk-touch" aria-label="Touch controls">
        <div className="rk-dpad">
          <button
            type="button"
            className="rk-pad-btn rk-pad-up"
            aria-label="Move up"
            data-key="ArrowUp"
            onPointerDown={handlePadDown}
            onPointerUp={handlePadUp}
            onPointerCancel={handlePadUp}
          >
            ▲
          </button>
          <button
            type="button"
            className="rk-pad-btn rk-pad-left"
            aria-label="Move left"
            data-key="ArrowLeft"
            onPointerDown={handlePadDown}
            onPointerUp={handlePadUp}
            onPointerCancel={handlePadUp}
          >
            ◀
          </button>
          <button
            type="button"
            className="rk-pad-btn rk-pad-right"
            aria-label="Move right"
            data-key="ArrowRight"
            onPointerDown={handlePadDown}
            onPointerUp={handlePadUp}
            onPointerCancel={handlePadUp}
          >
            ▶
          </button>
          <button
            type="button"
            className="rk-pad-btn rk-pad-down"
            aria-label="Move down"
            data-key="ArrowDown"
            onPointerDown={handlePadDown}
            onPointerUp={handlePadUp}
            onPointerCancel={handlePadUp}
          >
            ▼
          </button>
        </div>

        <div className="rk-ab">
          <button
            type="button"
            className="rk-ab-btn"
            aria-label="Cancel"
            onPointerDown={(e) => {
              e.preventDefault();
              cancelSubmenu();
            }}
          >
            X
          </button>
          <button
            type="button"
            className="rk-ab-btn rk-ab-btn--z"
            aria-label="Confirm or Attack"
            onPointerDown={(e) => {
              e.preventDefault();
              pressVirtualZ();
            }}
          >
            Z
          </button>
        </div>
      </div>

      <p className="ut-roar-hint">
        [ ← → ↑ ↓ / DRAG ] MOVE &nbsp;·&nbsp; [ Z / TAP ] CONFIRM &nbsp;·&nbsp; [ X ] CANCEL — hit Z at the center of the bar!
      </p>

      {phase === "lost" && <GameOver onPhase={handleGameOverPhase} onDone={handleGameOverDone} />}
    </section>
  );
}