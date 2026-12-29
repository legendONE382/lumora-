import type { Project } from "@/types";

export function buildCreateHref(project: Project, options: { start?: boolean } = {}): string {
  const params = new URLSearchParams();
  if (options.start) params.set("start", "1");
  if (project.inputText?.trim()) params.set("idea", project.inputText.trim());
  if (project.inputUrl?.trim()) params.set("url", project.inputUrl.trim());
  if (project.plan.contentType) params.set("contentType", project.plan.contentType);
  if (project.plan.objective?.trim()) params.set("objective", project.plan.objective.trim());
  if (project.plan.audience?.trim()) params.set("audience", project.plan.audience.trim());
  if (project.plan.platform) params.set("platform", project.plan.platform);
  if (project.plan.duration) params.set("duration", String(project.plan.duration));
  if (project.plan.tone?.trim()) params.set("tone", project.plan.tone.trim());
  if (project.plan.voiceEngine) params.set("voiceEngine", project.plan.voiceEngine);
  if (project.plan.cta?.text) params.set("cta", project.plan.cta.text);
  if (project.plan.cta?.url) params.set("ctaUrl", project.plan.cta.url);
  return `/create?${params.toString()}`;
}
