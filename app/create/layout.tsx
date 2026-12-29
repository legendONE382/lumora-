import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create a film",
  description: "Direct a short, narrated explainer or real-world story with Lumora.",
  robots: { index: false, follow: false, nocache: true },
  alternates: { canonical: "/create" },
};

export default function CreateLayout({ children }: { children: React.ReactNode }) {
  return children;
}
