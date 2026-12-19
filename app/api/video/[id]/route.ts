import { NextResponse } from "next/server";
import { getServerProject, DATA_DIR } from "@/lib/projects/server-store";
import path from "node:path";
import fs from "node:fs";
import { getUserIdFromRequest } from "@/lib/auth/session";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userId = await getUserIdFromRequest(request);
    if (!userId) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { id } = await params;
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
      return NextResponse.json({ error: "Invalid project id" }, { status: 400 });
    }

    const project = getServerProject(id, userId);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const dataRoot = path.resolve(DATA_DIR);
    let videoPath = project.videoPath
      ? path.resolve(path.isAbsolute(project.videoPath) ? project.videoPath : path.join(process.cwd(), project.videoPath))
      : path.join(dataRoot, id, "final.mp4");

    const relativeToData = path.relative(dataRoot, videoPath);
    if (relativeToData.startsWith("..") || path.isAbsolute(relativeToData)) {
      console.warn("[video] refusing to serve file outside data dir:", videoPath);
      return NextResponse.json({ error: "Video file not found on disk" }, { status: 404 });
    }

    if (!fs.existsSync(videoPath)) {
      return NextResponse.json(
        { error: "Video file not found on disk" },
        { status: 404 }
      );
    }

    const stats = fs.statSync(videoPath);
    const range = request.headers.get("range");

    if (range) {
      const match = /bytes=(\d+)-(\d*)/.exec(range);
      if (match) {
        const start = parseInt(match[1], 10);
        const end = match[2] ? Math.min(parseInt(match[2], 10), stats.size - 1) : stats.size - 1;
        if (!Number.isFinite(start) || start < 0 || start >= stats.size || end < start) {
          return new NextResponse(null, {
            status: 416,
            headers: { "Content-Range": `bytes */${stats.size}` },
          });
        }
        const chunkSize = end - start + 1;
        const stream = fs.createReadStream(videoPath, { start, end });
        return new NextResponse(stream as any, {
          status: 206,
          headers: {
            "Content-Range": `bytes ${start}-${end}/${stats.size}`,
            "Accept-Ranges": "bytes",
            "Content-Length": chunkSize.toString(),
            "Content-Type": "video/mp4",
            "Cache-Control": "private, max-age=86400",
          },
        });
      }
    }

    const stream = fs.createReadStream(videoPath);
    return new NextResponse(stream as any, {
      status: 200,
      headers: {
        "Content-Type": "video/mp4",
        "Content-Length": stats.size.toString(),
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, max-age=86400",
      },
    });
  } catch (error) {
    console.error("[video] error serving video:", error);
    return NextResponse.json(
      { error: "Failed to serve video" },
      { status: 500 }
    );
  }
}