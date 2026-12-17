"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSession = getSession;
exports.getSessionFromRequest = getSessionFromRequest;
exports.createSession = createSession;
exports.setSessionCookie = setSessionCookie;
exports.setSessionCookieOnResponse = setSessionCookieOnResponse;
exports.clearSessionCookie = clearSessionCookie;
exports.getOrCreateSession = getOrCreateSession;
exports.getUserIdFromRequest = getUserIdFromRequest;
const headers_1 = require("next/headers");
const SESSION_COOKIE_NAME = "lumora_session";
function generateUserId() {
    return "user_" + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
}
async function getSession() {
    const cookieStore = await (0, headers_1.cookies)();
    const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);
    if (!sessionCookie?.value) {
        return null;
    }
    try {
        const session = JSON.parse(sessionCookie.value);
        if (session.expiresAt < Date.now()) {
            return null;
        }
        return session;
    }
    catch {
        return null;
    }
}
async function getSessionFromRequest(request) {
    const cookieHeader = request.headers.get("cookie");
    if (!cookieHeader) {
        return null;
    }
    const cookies = cookieHeader.split(";").reduce((acc, cookie) => {
        const [key, value] = cookie.trim().split("=");
        if (key && value)
            acc[key] = value;
        return acc;
    }, {});
    const sessionCookie = cookies[SESSION_COOKIE_NAME];
    if (!sessionCookie) {
        return null;
    }
    try {
        const session = JSON.parse(sessionCookie);
        if (session.expiresAt < Date.now()) {
            return null;
        }
        return session;
    }
    catch {
        return null;
    }
}
function createSession() {
    const now = Date.now();
    return {
        userId: generateUserId(),
        createdAt: now,
        expiresAt: now + 30 * 24 * 60 * 60 * 1000, // 30 days
    };
}
async function setSessionCookie(session) {
    const cookieStore = await (0, headers_1.cookies)();
    cookieStore.set(SESSION_COOKIE_NAME, JSON.stringify(session), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 30 * 24 * 60 * 60, // 30 days
        path: "/",
    });
}
function setSessionCookieOnResponse(response, session) {
    response.cookies.set(SESSION_COOKIE_NAME, JSON.stringify(session), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 30 * 24 * 60 * 60, // 30 days
        path: "/",
    });
}
async function clearSessionCookie() {
    const cookieStore = await (0, headers_1.cookies)();
    cookieStore.delete(SESSION_COOKIE_NAME);
}
async function getOrCreateSession() {
    const existing = await getSession();
    if (existing)
        return existing;
    const newSession = createSession();
    await setSessionCookie(newSession);
    return newSession;
}
async function getUserIdFromRequest(request) {
    const session = await getSessionFromRequest(request);
    return session?.userId || null;
}
