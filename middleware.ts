import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/auth/session";

const PROTECTED_API_PREFIXES = [
  "/api/projects",
  "/api/generate-plan",
  "/api/generate-visual",
  "/api/generate-audio",
  "/api/render-video",
  "/api/render-status",
  "/api/video",
];

const PUBLIC_PATHS = [
  "/",
  "/create",
  "/projects",
  "/api/extract",
  "/api/health",
];

function isProtectedApi(path: string): boolean {
  return PROTECTED_API_PREFIXES.some((prefix) => path.startsWith(prefix));
}

function isPublicPath(path: string): boolean {
  return PUBLIC_PATHS.some((prefix) => path === prefix || path.startsWith(prefix + "/"));
}

function isPrivatePage(path: string): boolean {
  return path === "/create" || path === "/projects" || path.startsWith("/projects/");
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPrivatePage(pathname)) {
    const response = NextResponse.next();
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    return response;
  }

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }
  
  if (isProtectedApi(pathname)) {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }
    
    const response = NextResponse.next();
    response.headers.set("x-user-id", session.userId);
    return response;
  }
  
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/api/:path*",
    "/projects/:path*",
    "/create",
  ],
};