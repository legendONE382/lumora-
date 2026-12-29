import Link from "next/link";
import { ArrowUpRight, Play } from "lucide-react";
import type { Project } from "@/types";
import { VIDEO_CATEGORY_LABELS, resolveStoredCategory } from "@/lib/ai/creative-planner";

function formatTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return date.toLocaleDateString();
}

const STATUS_STYLES: Record<Project["status"], string> = {
  planning: "bg-paper text-ink",
  generating: "bg-lime text-ink",
  rendering: "bg-sky text-ink",
  completed: "bg-ink text-lime",
  error: "bg-flame text-white",
  expired: "bg-canvas text-muted",
};

const STATUS_LABELS: Record<Project["status"], string> = {
  planning: "Planning",
  generating: "Generating",
  rendering: "Rendering",
  completed: "Ready",
  error: "Needs attention",
  expired: "Expired",
};

const GRADIENTS: Record<string, string> = {
  advertisement: "linear-gradient(135deg, #ff5b35 0%, #ffb347 48%, #d8ff4f 100%)",
  educational: "linear-gradient(135deg, #b8ccff 0%, #d8ff4f 100%)",
  motivational: "linear-gradient(135deg, #171611 0%, #ff5b35 100%)",
  psychological: "linear-gradient(135deg, #2a2821 0%, #b8ccff 100%)",
  storytelling: "linear-gradient(135deg, #ffb347 0%, #ff5b35 55%, #171611 100%)",
  documentary: "linear-gradient(135deg, #746f62 0%, #d8d2c3 100%)",
  explainer: "linear-gradient(135deg, #d8ff4f 0%, #b8ccff 100%)",
  announcement: "linear-gradient(135deg, #ff5b35 0%, #d8ff4f 100%)",
};

interface ProjectCardProps {
  project: Project;
}

export default function ProjectCard({ project }: ProjectCardProps) {
  const category = resolveStoredCategory(project.plan);
  const gradient = GRADIENTS[category] || GRADIENTS.advertisement;

  return (
    <Link
      href={`/projects/${project.id}`}
      className="group flex flex-col overflow-hidden rounded-[1.75rem] border border-ink/10 bg-paper transition duration-500 hover:-translate-y-1 hover:border-ink/25 hover:shadow-[0_24px_60px_-30px_rgba(23,22,17,0.45)]"
    >
      <div className="relative aspect-[4/3] overflow-hidden" style={{ background: gradient }}>
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(23,22,17,0.05),rgba(23,22,17,0.55))]" />
        <div className="absolute inset-0 grid-lines opacity-20" />
        <span className="absolute left-4 top-4 rounded-full bg-black/20 px-3 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-white backdrop-blur">
          {VIDEO_CATEGORY_LABELS[category]}
        </span>
        <span className={`absolute right-4 top-4 rounded-full px-3 py-1 font-mono text-[9px] uppercase tracking-[0.14em] ${STATUS_STYLES[project.status]}`}>
          {STATUS_LABELS[project.status]}
        </span>

        <span className="absolute -bottom-5 right-3 font-display text-[7rem] font-semibold leading-none tracking-[-0.08em] text-white/15">
          {String(project.plan.scenes.length).padStart(2, "0")}
        </span>

        <div className="absolute bottom-4 left-4 flex items-center gap-2">
          {project.videoUrl && (
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-lime text-ink">
              <Play className="ml-0.5 h-4 w-4" />
            </span>
          )}
          <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/80">
            {project.plan.duration}s · {project.plan.aspectRatio}
          </span>
        </div>

        <ArrowUpRight className="absolute right-4 top-1/2 h-6 w-6 -translate-y-1/2 text-white/0 transition duration-300 group-hover:text-white" />
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-xl font-semibold leading-tight tracking-[-0.04em] text-ink transition group-hover:text-flame">
            {project.title}
          </h3>
          <span className="shrink-0 font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
            {formatTimeAgo(project.createdAt)}
          </span>
        </div>
        <p className="mt-3 line-clamp-2 text-sm leading-6 text-muted">
          {project.plan.script.slice(0, 140)}
        </p>
        <div className="mt-auto flex items-center justify-between border-t border-ink/10 pt-4">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
            {project.plan.scenes.length} scenes
          </span>
          <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-ink">
            {project.videoUrl ? "Open film" : "View brief"}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
