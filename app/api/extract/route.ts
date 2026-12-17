import { NextResponse } from "next/server";
import { extractUrlContent, extractTextContent } from "@/lib/ingestion/extractor";
import { saveServerProject } from "@/lib/projects/server-store";
import { Project } from "@/types";
import { getUserIdFromRequest } from "@/lib/auth/session";

export async function POST(request: Request) {
  try {
    let userId = await getUserIdFromRequest(request);
    console.log("[extract] incoming userId:", userId);
    let isNewUser = false;
    
    if (!userId) {
      // Create new session for first-time user
      const newUserId = "user_" + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
      userId = newUserId;
      isNewUser = true;
      console.log("[extract] created new user:", userId);
    }

    const body = await request.json();
    const { url, text } = body;

    let extractedContent;

    if (url && typeof url === "string" && url.trim()) {
      extractedContent = await extractUrlContent(url.trim());
    } else if (text && typeof text === "string" && text.trim()) {
      extractedContent = await extractTextContent(text.trim());
    } else {
      return NextResponse.json(
        { error: "URL or text is required" },
        { status: 400 }
      );
    }

    const project: Project = {
      id: crypto.randomUUID(),
      userId: userId!,
      title: extractedContent.title || "Untitled Project",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: "planning",
      plan: {
        title: extractedContent.title || "Untitled Project",
        objective: "",
        audience: "",
        tone: "",
        visualStyle: "",
        duration: 30,
        aspectRatio: "9:16",
        concept: "",
        script: "",
        voiceoverDirection: "",
        musicMood: "energetic",
        branding: {},
        cta: { text: "Learn more", url: url || "" },
        scenes: [],
      },
      inputUrl: url || "",
      inputText: text || "",
    };

    saveServerProject(project);
    console.log("[extract] saved project:", project.id, "userId:", project.userId);

    const response = NextResponse.json({ projectId: project.id, content: extractedContent, project });
    
    // Set session cookie if this was a new user (no existing session)
    if (!request.headers.get("cookie")?.includes("lumora_session")) {
      const sessionData = {
        userId: userId!,
        createdAt: Date.now(),
        expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
      };
      response.cookies.set("lumora_session", JSON.stringify(sessionData), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 30 * 24 * 60 * 60,
        path: "/",
      });
      console.log("[extract] set session cookie:", sessionData);
    }
    
    return response;
  } catch (error) {
    console.error("Extraction error:", error);
    const message = error instanceof Error ? error.message : "Extraction failed";
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}