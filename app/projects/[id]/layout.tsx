import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Project",
  description: "A private Lumora project.",
  robots: { index: false, follow: false, nocache: true },
};

export default function ProjectDetailLayout({ children }: { children: React.ReactNode }) {
  return children;
}
