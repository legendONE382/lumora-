import { NextResponse } from "next/server";
import { generateCreativePlan } from "@/lib/ai/gemini";
import { getServerProject, saveServerProject } from "@/lib/projects/server-store";
import { getUserIdFromRequest } from "@/lib/auth/session";

export async function POST(request: Request) {
  try {
    const userId = await getUserIdFromRequest(request);
    if (!userId) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    console.log("[generate-plan] userId:", userId);

    const body = await request.json();
    const { url, text, projectId, objective, audience, platform, duration, tone, cta, ctaUrl, contentType, category } = body;
    console.log("[generate-plan] body:", { url, text: text?.slice(0, 50), projectId, contentType, category, objective, audience, platform, duration, tone, cta });

    if (!projectId) {
      return NextResponse.json({ error: "projectId is required" }, { status: 400 });
    }

    const project = getServerProject(projectId, userId);
    console.log("[generate-plan] project found:", !!project, "projectId:", projectId, "userId:", project?.userId);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    console.log("[generate-plan] calling generateCreativePlan");
    const plan = await generateCreativePlan(url, text, {
      objective,
      audience,
      platform,
      duration,
      tone,
      cta,
      ctaUrl,
      contentType: contentType ?? category,
    });
    console.log("[generate-plan] plan created:", plan.title, "scenes:", plan.scenes.length);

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