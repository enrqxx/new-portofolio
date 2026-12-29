import type { Metadata } from "next";
import AboutSection from "@/components/sections/AboutSection";
import BackToHub from "@/components/BackToHub";

export const metadata: Metadata = {
  title: "CHECK — About",
  description:
    "About Muhammad Yusyfi Fuada (Yusyfi), a Fullstack Web & Mobile Developer based in Purwakarta, Indonesia.",
};

export default function AboutPage() {
  return (
    <>
      <AboutSection />
      <BackToHub />
    </>
  );
}
