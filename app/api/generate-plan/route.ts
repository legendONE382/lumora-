import { NextResponse } from "next/server";
import { generateCreativePlan } from "@/lib/ai/gemini";
import { getServerProject, saveServerProject } from "@/lib/projects/server-store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { url, text, projectId, objective, audience, platform, duration, tone, cta } = body;

    if (!projectId) {
      return NextResponse.json({ error: "projectId is required" }, { status: 400 });
    }

    const project = getServerProject(projectId);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const plan = await generateCreativePlan(url, text, {
      objective,
      audience,
      platform,
      duration,
      tone,
      cta,
    });

    project.plan = plan;
    project.title = plan.title;
    project.status = "generating";
    saveServerProject(project);

    return NextResponse.json({ plan });
  } catch (error) {
    console.error("[generate-plan] error:", error);
    const message = error instanceof Error ? error.message : "Plan generation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
