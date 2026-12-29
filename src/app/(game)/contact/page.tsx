import type { Metadata } from "next";
import ContactSection from "@/components/sections/ContactSection";
import BackToHub from "@/components/BackToHub";

export const metadata: Metadata = {
  title: "MERCY — Contact",
  description:
    "Get in touch with Yusyfi via email, LinkedIn, GitHub, or WhatsApp, and download the latest CV.",
};

export default function ContactPage() {
  return (
    <>
      <ContactSection />
      <BackToHub />
    </>
  );
}
