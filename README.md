# 🎮 Yusyfi — Undertale Portfolio

Portfolio pribadi bertema **Undertale & Deltarune**, dibangun dengan Next.js 16 (App Router), React 19, dan Tailwind CSS v4. Menggabungkan sound engine prosedural Web Audio API untuk UI dengan audio SFX khusus pada `/experience`, `/404`, dan secret boss `/roar`.

## ✨ Fitur

- **SAVE screen pembuka** — "* You're filled with DETERMINATION." + menu SAVE / CONTINUE / RESET (keyboard, mouse, & skip intro)
- **Game Over animation** — soul bergetar, retak, pecah, lalu "STAY DETERMINED!" saat RESET
- **5 section utama** (multi-page dengan navigasi antar-section):
  - `/about` — **CHECK** — about + stats (ATK/DEF/SPD/DEX) + quick CV download
  - `/skills` — **STATS** — skill sebagai menu ITEM ala Undertale (icon-only, tanpa bar)
  - `/projects` — **ENCOUNTERS** — project sebagai enemy encounter dengan sprite unik & impact metrics
  - `/experience` — **JOURNEY** — riwayat karir & pendidikan dalam bentuk dialog
  - `/contact` — **MERCY** — kontak + Copy Email + WhatsApp + Download CV
- **Mini game rahasia** di `/roar` — **The Roaring Knight** (boss Deltarune), bullet-hell battle dengan canvas engine & touch controls
- **Sound engine hybrid** — UI SFX prosedural (Web Audio API) + lazy-loaded audio SFX untuk `/experience`, `/404`, dan `/roar`
- **BGM route-aware** — "Vs. Lancer" (default) & "Roaring Knight" (di halaman game), volume 5% (tombol mute hanya mem-mute BGM, SFX tetap aktif)
- **SEO & Metadata** — dynamic `opengraph-image.tsx`, custom `not-found.tsx` ("* But nobody came."), `robots.ts`, dan `sitemap.ts`
- **Pixel art UI** — Press Start 2P + VT323 fonts, scanlines CRT, soul hati merah, battle box

## 🎯 Cara main

| Kontrol | Fungsi |
|---|---|
| **← → ↑ ↓** | Navigasi menu / gerak SOUL |
| **Z / Enter** | Confirm / serang |
| **X / Shift / Esc** | Cancel / kembali |
| **Klik** | Semua juga bisa pakai mouse |

## 🛠️ Development

```bash
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).

### Build

```bash
npm run build
```

## 🚀 Deploy ke Vercel

Project ini siap deploy tanpa konfigurasi tambahan:

1. Push repository ke GitHub
2. Buka [vercel.com/new](https://vercel.com/new) lalu import repository
3. Klik **Deploy** — tidak perlu setting env variable

Atau pakai Vercel CLI:

```bash
npm i -g vercel
vercel
```

## 📁 Struktur

```
src/
├── app/
│   ├── (game)/            # Route group: about, skills, projects, experience, contact, roar
│   ├── layout.tsx         # Root layout: fonts, metadata template, SoundProvider, BgmPlayer
│   ├── page.tsx           # SAVE screen + Hub
│   ├── not-found.tsx      # Custom 404 (* But nobody came.)
│   ├── opengraph-image.tsx# Dynamic OG image
│   ├── robots.ts          # robots.txt generator
│   ├── sitemap.ts         # sitemap.xml generator
│   └── globals.css        # Theme Undertale (colors, animations, battle box)
├── components/
│   ├── sections/          # 5 section utama
│   ├── ui/                # SoulHeart, TypewriterText, HealthBar, icons
│   ├── providers/         # SoundProvider, EncounterProvider
│   ├── SaveScreen.tsx
│   ├── GameOver.tsx
│   ├── Hub.tsx
│   ├── BackToHub.tsx      # Navigasi antar-section & kembali ke Hub
│   ├── FloatingHud.tsx    # HP bar + mute + now playing
│   ├── BgmPlayer.tsx      # BGM route-aware
│   └── RoarKnightGame.tsx # Mini game (canvas engine)
└── lib/
    ├── data.ts            # Konten portfolio (nama, skills, projects, journey, kontak)
    ├── site.ts            # Konfigurasi SITE_URL
    └── sound.ts           # Sound engine hybrid (Web Audio + lazy-loaded SFX)
```

## ✏️ Customize

Semua konten ada di **`src/lib/data.ts`** — nama, role, avatar, skills, projects, journey, kontak, dan teks SAVE screen. Ganti di situ saja, langsung tersimpan ke seluruh halaman.

Ganti avatar: timpa `public/img/avatar.jpeg`.

Ganti BGM: timpa `public/audio/vs-lancer.mp3` & `public/audio/roaring-knight.mp3`.

## 📝 Catatan

- Browser membatasi autoplay audio, jadi BGM & SFX baru mulai setelah klik pertama (SAVE screen)
- Preferensi mute disimpan di `localStorage`
- Mini game di `/roar` pakai canvas + `requestAnimationFrame`, state di luar React untuk performa
