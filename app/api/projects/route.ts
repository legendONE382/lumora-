import { NextResponse } from "next/server";
import { getAllServerProjects, toPublicProject } from "@/lib/projects/server-store";
import { getUserIdFromRequest } from "@/lib/auth/session";

export async function GET(request: Request) {
  try {
    const userId = await getUserIdFromRequest(request);
    if (!userId) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const projects = getAllServerProjects(userId).map(toPublicProject);
    return NextResponse.json({ projects });
  } catch (error) {
    console.error("[projects] failed to list:", error);
    return NextResponse.json(
      { error: "Failed to list projects" },
      { status: 500 }
    );
  }
}