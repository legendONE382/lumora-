import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Projects",
  description: "Your private Lumora project library.",
  robots: { index: false, follow: false, nocache: true },
  alternates: { canonical: "/projects" },
};

export default function ProjectsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
