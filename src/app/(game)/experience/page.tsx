import type { Metadata } from "next";
import ExperienceSection from "@/components/sections/ExperienceSection";
import BackToHub from "@/components/BackToHub";

export const metadata: Metadata = {
  title: "JOURNEY — Experience",
  description:
    "Career journey and education of Muhammad Yusyfi Fuada from Pasundan University to PT Indosiar Visual Mandiri.",
};

export default function ExperiencePage() {
  return (
    <>
      <ExperienceSection />
      <BackToHub />
    </>
  );
}
