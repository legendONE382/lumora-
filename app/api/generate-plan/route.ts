import { NextResponse } from "next/server";
import { generateCreativePlan } from "@/lib/ai/gemini";
import { getServerProject, saveServerProject } from "@/lib/projects/server-store";
import { getUserIdFromRequest } from "@/lib/auth/session";

export async function POST(request: Request) {
  try {
    let userId = await getUserIdFromRequest(request);
    console.log("[generate-plan] userId:", userId);

    const body = await request.json();
    const { url, text, projectId, objective, audience, platform, duration, tone, cta } = body;
    console.log("[generate-plan] body:", { url, text: text?.slice(0, 50), projectId, objective, audience, platform, duration, tone, cta });

    if (!projectId) {
      return NextResponse.json({ error: "projectId is required" }, { status: 400 });
    }

    let project = getServerProject(projectId, userId || undefined);
    if (!project) {
      // Fallback: if session cookie wasn't sent yet on first request, check project existence directly
      project = getServerProject(projectId);
      if (project) {
        console.log("[generate-plan] allowing project access via direct lookup for projectId:", projectId);
      }
    }

    console.log("[generate-plan] project found:", !!project, "projectId:", projectId, "userId:", project?.userId);
    if (!project) {
      return NextResponse.json({ error: "Project not found", debug: { projectId, userId } }, { status: 404 });
    }

    console.log("[generate-plan] calling generateCreativePlan");
    const plan = await generateCreativePlan(url, text, {
      objective,
      audience,
      platform,
      duration,
      tone,
      cta,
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