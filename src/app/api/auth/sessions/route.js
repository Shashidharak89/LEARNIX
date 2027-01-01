import User from "@/models/User";
import { isSharedGuest } from "@/lib/academic-access.mjs";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import UserLoginInfo from "@/models/UserLoginInfo";
import { isActiveAuthSession, MAX_ACTIVE_SESSIONS, resolveAccessTokenForSessionManagement } from "@/lib/authSessions";

export async function GET(req) {
  try {
    await connectDB();
    const auth = await resolveAccessTokenForSessionManagement(req);
    if (!auth) return NextResponse.json({ error: "Please sign in again to view your login sessions." }, { status: 401 });

    const guest = isSharedGuest(await User.findById(auth.userId).select("usn").lean());
    const now = new Date();
    const sessions = await UserLoginInfo.find({ userId: auth.userId, ...(guest && { sessionId: auth.sessionId }), status: "active", expiresAt: { $gt: now } })
      .select("sessionId deviceId deviceType browser os ipAddress loginAt tokenGeneratedAt expiresAt lastActiveAt status")
      .sort({ loginAt: -1 })
      .lean();
    const validatedSessions = await Promise.all(sessions.map(async (session) => (
      await isActiveAuthSession(session.sessionId, auth.userId) ? session : null
    )));
    const activeSessions = validatedSessions.filter(Boolean);

    return NextResponse.json({
      sessions: activeSessions.map((session) => {
        const safeSession = { ...session };
        delete safeSession._id;
        return { ...safeSession, isCurrent: session.sessionId === auth.sessionId };
      }),
      activeCount: activeSessions.length,
      maxSessions: MAX_ACTIVE_SESSIONS,
    });
  } catch (error) {
    console.error("GET /api/auth/sessions error:", error);
    return NextResponse.json({ error: "Could not load login sessions." }, { status: 503 });
  }
}
