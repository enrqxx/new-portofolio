import type { Metadata } from "next";
import StatsSection from "@/components/sections/StatsSection";
import BackToHub from "@/components/BackToHub";

export const metadata: Metadata = {
  title: "STATS — Skills",
  description:
    "Technical skills of Yusyfi: TypeScript, React, Next.js, Flutter, Vue.js, Laravel, PHP, Node.js, MySQL, PostgreSQL, and Prisma.",
};

export default function SkillsPage() {
  return (
    <>
      <StatsSection />
      <BackToHub />
    </>
  );
}
