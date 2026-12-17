import { NextResponse } from "next/server";
import { getServerProject } from "@/lib/projects/server-store";
import { isRenderActive } from "@/lib/video/render-job";
import { getUserIdFromRequest } from "@/lib/auth/session";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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
    return NextResponse.json({
      projectId: id,
      status: project.status,
      error: project.error,
      videoUrl: project.videoUrl,
      active: isRenderActive(id),
    });
  } catch (error) {
    console.error("[render-status] error:", error);
    return NextResponse.json({ error: "Failed to get render status" }, { status: 500 });
  }
}