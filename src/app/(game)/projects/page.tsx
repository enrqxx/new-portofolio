import type { Metadata } from "next";
import ProjectsSection from "@/components/sections/ProjectsSection";
import BackToHub from "@/components/BackToHub";

export const metadata: Metadata = {
  title: "ENCOUNTERS — Projects",
  description:
    "Selected web and enterprise projects by Yusyfi, including SCM Hub, SIMRS & RSU Asri Purwakarta, and SiLapak Prestasi.",
};

export default function ProjectsPage() {
  return (
    <>
      <ProjectsSection />
      <BackToHub />
    </>
  );
}
