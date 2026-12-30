import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { attachRefreshCookie, clearRefreshCookie, isNativeAuthRequest, refreshLoginSession } from "@/lib/authSessions";

export async function POST(req) {
  try {
    await connectDB();
    const body = await req.clone().json().catch(() => ({}));
    const session = await refreshLoginSession(req, body);
    if (!session) {
      const response = NextResponse.json({ error: "Session revoked or refresh token expired.", code: "SESSION_INVALID" }, { status: 401 });
      clearRefreshCookie(response);
      return response;
    }
    const response = NextResponse.json({ token: session.token, accessToken: session.token, expiresIn: session.expiresIn, ...(isNativeAuthRequest(req, body) || body.refreshToken ? { refreshToken: session.refreshToken, deviceId: session.deviceId } : {}) });
    return attachRefreshCookie(response, session.refreshToken, session.refreshExpiresAt, session.token);
  } catch (error) {
    console.error("POST /api/auth/refresh error:", error);
    return NextResponse.json({ error: "Could not refresh session." }, { status: 503 });
  }
}
