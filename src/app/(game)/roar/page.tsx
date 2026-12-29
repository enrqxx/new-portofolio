import type { Metadata } from "next";
import RoarKnightGame from "@/components/RoarKnightGame";
import BackToHub from "@/components/BackToHub";

export const metadata: Metadata = {
  title: "THE ROARING KNIGHT — Secret Boss",
  description:
    "Playable Deltarune-inspired secret boss battle built with HTML5 Canvas and Web Audio API.",
};

export default function RoarPage() {
  return (
    <>
      <RoarKnightGame />
      <BackToHub />
    </>
  );
}
