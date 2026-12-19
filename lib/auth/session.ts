import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

const SESSION_COOKIE_NAME = "lumora_session";
// Set COOKIE_SECURE=false when the deployment is served over plain HTTP;
// otherwise browsers silently drop the session cookie and every API call 401s.
const COOKIE_SECURE = process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false";

export interface Session {
  userId: string;
  createdAt: number;
  expiresAt: number;
}

function generateUserId(): string {
  return "user_" + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
}

export async function getSession(): Promise<Session | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);
  
  if (!sessionCookie?.value) {
    return null;
  }
  
  try {
    let raw = sessionCookie.value;
    try {
      raw = decodeURIComponent(raw);
    } catch {
      // Next may hand back an already-decoded value.
    }
    const session: Session = JSON.parse(raw);
    if (!session.userId || typeof session.expiresAt !== "number" || session.expiresAt < Date.now()) {
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export async function getSessionFromRequest(request: Request): Promise<Session | null> {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) {
    return null;
  }
  
  const cookies = cookieHeader.split(";").reduce((acc, cookie) => {
    const eqIndex = cookie.indexOf("=");
    if (eqIndex > 0) {
      const key = cookie.substring(0, eqIndex).trim();
      const value = cookie.substring(eqIndex + 1).trim();
      if (key) {
        try {
          acc[key] = decodeURIComponent(value);
        } catch {
          acc[key] = value;
        }
      }
    }
    return acc;
  }, {} as Record<string, string>);
  
  const sessionCookie = cookies[SESSION_COOKIE_NAME];
  if (!sessionCookie) {
    return null;
  }
  
  try {
    const session: Session = JSON.parse(sessionCookie);
    if (!session.userId || typeof session.expiresAt !== "number" || session.expiresAt < Date.now()) {
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function createSession(): Session {
  const now = Date.now();
  return {
    userId: generateUserId(),
    createdAt: now,
    expiresAt: now + 30 * 24 * 60 * 60 * 1000, // 30 days
  };
}

export async function setSessionCookie(session: Session) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, JSON.stringify(session), {
    httpOnly: true,
    secure: COOKIE_SECURE,
    sameSite: "lax",
    maxAge: 30 * 24 * 60 * 60, // 30 days
    path: "/",
  });
}

export function setSessionCookieOnResponse(response: NextResponse, session: Session): void {
  response.cookies.set(SESSION_COOKIE_NAME, JSON.stringify(session), {
    httpOnly: true,
    secure: COOKIE_SECURE,
    sameSite: "lax",
    maxAge: 30 * 24 * 60 * 60, // 30 days
    path: "/",
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getOrCreateSession(): Promise<Session> {
  const existing = await getSession();
  if (existing) return existing;
  
  const newSession = createSession();
  await setSessionCookie(newSession);
  return newSession;
}

export async function getUserIdFromRequest(request: Request): Promise<string | null> {
  const session = await getSessionFromRequest(request);
  return session?.userId || null;
}