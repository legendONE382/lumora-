import { NextResponse } from "next/server";
import { getServerProject, saveServerProject, toPublicProject, isPathInside, DATA_DIR } from "@/lib/projects/server-store";
import { getUserIdFromRequest } from "@/lib/auth/session";
import path from "node:path";
import fs from "node:fs";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userId = await getUserIdFromRequest(request);
    if (!userId) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { id } = await params;
    const project = getServerProject(id, userId);

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    return NextResponse.json(toPublicProject(project));
  } catch (error) {
    console.error("[projects] failed to get project:", error);
    return NextResponse.json({ error: "Failed to get project" }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userId = await getUserIdFromRequest(request);
    if (!userId) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { id } = await params;
    const project = getServerProject(id, userId);

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const body = await request.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    if (body.plan !== undefined && (!body.plan || typeof body.plan !== "object" || !Array.isArray(body.plan.scenes))) {
      return NextResponse.json({ error: "plan must contain a scenes array" }, { status: 400 });
    }
    if (body.plan?.scenes?.length > 30) {
      return NextResponse.json({ error: "plan cannot contain more than 30 scenes" }, { status: 400 });
    }

    // Only creative fields are client-writable. Render state, paths, and
    // ownership stay server-controlled.
    const projectDir = path.join(DATA_DIR, id);
    const plan = body.plan !== undefined
      ? {
          ...body.plan,
          narration:
            body.plan.narration?.path &&
            isPathInside(projectDir, body.plan.narration.path) &&
            fs.existsSync(body.plan.narration.path)
              ? body.plan.narration
              : project.plan.narration,
          scenes: body.plan.scenes.map((scene: any) => {
            const existing = project.plan.scenes.find((item) => item.id === scene.id);
            const existingAudio =
              existing?.audioPath &&
              isPathInside(projectDir, existing.audioPath) &&
              fs.existsSync(existing.audioPath)
                ? existing.audioPath
                : undefined;
            const requestedAudio =
              typeof scene.audioPath === "string" &&
              isPathInside(projectDir, scene.audioPath) &&
              fs.existsSync(scene.audioPath)
                ? scene.audioPath
                : undefined;
            return { ...scene, audioPath: requestedAudio || existingAudio };
          }),
        }
      : project.plan;

    const updated = {
      ...project,
      ...(typeof body.title === "string" ? { title: body.title } : {}),
      ...(body.plan !== undefined ? { plan } : {}),
      ...(typeof body.inputUrl === "string" ? { inputUrl: body.inputUrl } : {}),
      ...(typeof body.inputText === "string" ? { inputText: body.inputText } : {}),
      id,
      userId: project.userId,
      updatedAt: new Date().toISOString(),
    };

    saveServerProject(updated);
    return NextResponse.json(toPublicProject(updated));
  } catch (error) {
    console.error("[projects] failed to update project:", error);
    return NextResponse.json({ error: "Failed to update project" }, { status: 500 });
  }
}