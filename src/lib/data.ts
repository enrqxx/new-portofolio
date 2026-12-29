/**
 * Data utama portofolio — nama, role, skills, projects, journey, dan kontak.
 * Semua section dan metadata membaca langsung dari sini.
 */

export const PLAYER = {
  name: "Yusyfi",
  fullName: "Muhammad Yusyfi Fuada",
  // Role/profesi kamu
  role: "Web & Mobile Developer",
  location: "Purwakarta, Indonesia",
  availability: "Open for collaboration",
  // Foto kamu (avatar) — dipakai di section CHECK
  avatar: "/img/avatar.jpeg",
  // File CV PDF — disimpan di folder public/
  cvUrl: "/MuhammadYusyfiFuada-CV.pdf",
  cvFileName: "MuhammadYusyfiFuada-CV.pdf",
  // LV (Love) — di Undertale ini adalah level kamu. Anggap saja "level karir".
  level: 12,
  // HP maksimum kamu
  maxHp: 92,
  hp: 92,
  // Senjata & armor simbolik
  weapon: "Laptop of Determination",
  armor: "Hoodie of Comfort",
  gold: 999,
};

// Dibuka saat pemain memilih "CHECK" di menu ACT.
export const ABOUT = {
  // Baris pertama khas Undertale: "* <NAME> — <role>"
  checkLine: "* A determined fullstack developer who builds things with care.",
  // Paragraf panjang untuk flavor text
  description:
    "Fullstack Web & Mobile Developer with ~3 years of experience using Laravel, Node.js, Flutter, React/Next.js, and Ext JS with MySQL & PostgreSQL. I enjoy building reliable systems and fast, thoughtful interfaces.",
  // Flavour text singkat di bawah nama (seperti flavor text enemy)
  flavorText: "* Smells like freshly brewed coffee.",
  easterEggFlavors: [
    "* Smells like freshly brewed coffee.",
    "* Filled with caffeine & TypeScript.",
    "* Debugging in production? Never.",
    "* Powered by Laravel, Flutter & determination.",
    "* (You pet the developer. He feels motivated!)",
  ],
  stats: [
    { label: "ATK", value: 24, note: "Clean code & architecture" },
    { label: "DEF", value: 18, note: "Testing & type safety" },
    { label: "SPD", value: 30, note: "Fast iteration & shipping" },
    { label: "DEX", value: 21, note: "UI/UX attention to detail" },
  ],
};

// Section STATS — skill kamu ditampilkan seperti stats di game.
// icon memakai nama icon pixel yang ada di components/ui/icons.tsx
export const SKILLS = [
  { name: "TypeScript", icon: "code" as const, note: "Type safety is determination" },
  { name: "React / Next.js", icon: "atom" as const, note: "App Router & RSC" },
  { name: "Flutter", icon: "flutter" as const, note: "Cross-platform mobile apps for Android & iOS" },
  { name: "Vue.js", icon: "vue" as const, note: "Reactive interfaces for enterprise platforms" },
  { name: "Tailwind CSS", icon: "palette" as const, note: "Utility-first styling" },
  { name: "Node.js", icon: "server" as const, note: "APIs & tooling" },
  { name: "PHP", icon: "php" as const, note: "The classic server-side" },
  { name: "Laravel", icon: "laravel" as const, note: "Elegant PHP framework" },
  { name: "CodeIgniter", icon: "codeigniter" as const, note: "Lightweight PHP MVC for public-service apps" },
  { name: "ExtJS", icon: "extjs" as const, note: "Enterprise-grade UI components" },
  { name: "SQL / DB", icon: "database" as const, note: "MySQL & PostgreSQL — schema design, queries & reliability" },
  { name: "Prisma", icon: "prisma" as const, note: "Type-safe ORM & database migrations" },
  { name: "Python", icon: "python" as const, note: "Scripts, data, and beyond" },
  { name: "UI Design", icon: "heart" as const, note: "Empathy-driven interfaces" },
  { name: "Git", icon: "branch" as const, note: "Branch, rebase, repeat" },
];

// Section ENCOUNTERS — project kamu ditampilkan seperti encounter musuh.
export type ProjectSpriteKind = "enterprise" | "hospital" | "fleet" | "school" | "gov";

export type Project = {
  id: string;
  name: string;
  // Gaya nama enemy: uppercase, sedikit mengintimidasi tapi ramah
  enemyName: string;
  description: string;
  checkText: string;
  tags: string[];
  year: string;
  url?: string;
  // Warna aksen enemy ( Undertale enemy sprite berwarna )
  color: string;
  spriteKind?: ProjectSpriteKind;
};

export const PROJECTS: Project[] = [
  {
    id: "project-scm-hub",
    name: "SCM Hub",
    enemyName: "SCM HUB",
    description: "The largest and most challenging enterprise platform I have worked on.",
    checkText:
      "* SCM HUB — Large-scale collaborative full-stack platform at PT Indosiar Visual Mandiri. Multi-team production features shipped and tough bugs defeated.",
    tags: ["Full-stack", "Laravel", "Vue.js", "PostgreSQL", "PHP"],
    year: "2024 – Present",
    url: "https://hub.scm.co.id/",
    color: "#b04bff",
    spriteKind: "enterprise",
  },
  {
    id: "project-rsu-asri",
    name: "SIMRS & RSU Asri Purwakarta",
    enemyName: "RSU ASRI",
    description: "Hospital web platform, SIMRS upgrade, and CentOS server migration.",
    checkText:
      "* RSU ASRI — Upgraded hospital SIMRS features & UI, built the public RSU Asri website, and migrated the server OS from CentOS 6 to CentOS 7.",
    tags: ["PHP", "WordPress", "SIMRS", "CentOS 7"],
    year: "2024",
    url: "https://rsuasripurwakarta.com/",
    color: "#4b8bff",
    spriteKind: "hospital",
  },
  {
    id: "project-mitra-makmur",
    name: "Vehicle & Heavy Equipment System",
    enemyName: "FLEET CORE",
    description: "Backend admin web app for vehicle & heavy equipment operations.",
    checkText:
      "* FLEET CORE — Internal backend system for PT. Mitra Makmur Global. Designed the database schema and implemented asset tracking & operational reporting.",
    tags: ["Backend", "Database Schema", "Asset Tracking"],
    year: "2024",
    color: "#ff9f2b",
    spriteKind: "fleet",
  },
  {
    id: "project-annahar",
    name: "An-Nahar Student Registration",
    enemyName: "AN-NAHAR",
    description: "Automated student registration system for SDIT An-Nahar Pangandaran.",
    checkText:
      "* AN-NAHAR — Automated web registration & validation for SDIT An-Nahar Pangandaran, cutting human error by 85% and processing time by 50%.",
    tags: ["PHP", "MySQL", "Web App"],
    year: "2023",
    color: "#2bd97c",
    spriteKind: "school",
  },
  {
    id: "project-silapak",
    name: "SiLapak Prestasi & Bapenda Purwakarta",
    enemyName: "SILAPAK",
    description: "Public-service & UMKM platforms shipped for Purwakarta government.",
    checkText:
      "* SILAPAK — Built SiLapakPrestasi UMKM portal & Bapenda Purwakarta site (+40% engagement, +60% page views, -25% bounce rate).",
    tags: ["CodeIgniter 3", "PHP", "MySQL"],
    year: "2021",
    url: "https://silapakprestasi-dpmptsp.purwakartakab.go.id/",
    color: "#ff4b4b",
    spriteKind: "gov",
  },
];

// Section JOURNEY — experience/pendidikan dalam bentuk dialog.
export type JourneyEntry = {
  id: string;
  year: string;
  title: string;
  place: string;
  text: string;
};

export const JOURNEY: JourneyEntry[] = [
  {
    id: "j1",
    year: "2018 – 2023",
    title: "Education",
    place: "Pasundan University, Bandung",
    text: "* B.Sc. in Informatics Engineering (S1 Informatika) — where the journey began.",
  },
  {
    id: "j2",
    year: "2021 · 3 Months",
    title: "First Quest",
    place: "Freelance Web Developer · PT Pratama Solusi Teknologi",
    text: "* Shipped Bapenda Purwakarta (+40% engagement, +60% page views, -25% bounce rate) and the SiLapakPrestasi UMKM web app.",
  },
  {
    id: "j3",
    year: "2023 · 2 Months",
    title: "Leveling Up",
    place: "Freelance Web Developer · SDIT An-Nahar Pangandaran",
    text: "* Built the Student Registration System — automated validation cut human error by 85% and processing time by 50%.",
  },
  {
    id: "j4",
    year: "2024 · 4 Months",
    title: "Side Quest",
    place: "Freelance Web Developer · PT. Mitra Makmur Global",
    text: "* Built the Vehicle & Heavy Equipment Management backend — database schema design, asset tracking, and reporting.",
  },
  {
    id: "j5",
    year: "2024 · 4 Months",
    title: "Grinding",
    place: "IT Programmer · RSU Asri Purwakarta",
    text: "* Upgraded SIMRS features & UI, resolved production issues with blameless RCA, and migrated the server OS from CentOS 6 to CentOS 7.",
  },
  {
    id: "j6",
    year: "Jun 2024 – Present",
    title: "Current Quest",
    place: "IT Web & Mobile Developer · PT Indosiar Visual Mandiri",
    text: "* Building scalable web & mobile apps with Laravel, Node.js, Flutter, Ext JS, MySQL & PostgreSQL (Prisma) — promoted to permanent employee in June 2026.",
  },
];

// Section MERCY — kontak
export const CONTACT = {
  mercyText:
    "Feel free to reach out. He never turns down a friendly conversation or a cool collaboration.",
  spareLine: "* You feel like reaching out.",
  email: "yusyfi.fuada@gmail.com",
  socials: [
    { label: "GITHUB", url: "https://github.com/enrqxx" },
    { label: "LINKEDIN", url: "https://www.linkedin.com/in/yusyfi-fuada/" },
    { label: "WHATSAPP", url: "https://api.whatsapp.com/send?phone=6281322601499&text=Hello,%20Yusyfi" },
    { label: "EMAIL", url: "mailto:yusyfi.fuada@gmail.com" },
  ],
};

// Teks pembuka SAVE screen
export const SAVE_SCREEN = {
  determination: "* You're filled with DETERMINATION.",
  prompt: "* Continue your story?",
};

// Baris pembuka hub — dipilih acak tiap kali masuk, supaya tidak
// selalu kalimat yang sama. {name} diganti dengan nama pemain.
export const HUB_LINES = [
  "* {name} stands at a crossroads. Where will you go?",
  "* {name} hears a faint melody. Which path calls to you?",
  "* The road splits in many directions. {name} hesitates...",
  "* A save point glows nearby. But first, pick a destination.",
  "* {name} feels a spark of determination. Where to next?",
  "* Something stirs in the distance. Choose your route.",
  "* {name} checks the map. There are places worth visiting.",
  "* The stars whisper directions. {name} listens closely.",
];

export function randomHubLine(): string {
  const line = HUB_LINES[Math.floor(Math.random() * HUB_LINES.length)];
  return line.replace("{name}", PLAYER.name);
}
