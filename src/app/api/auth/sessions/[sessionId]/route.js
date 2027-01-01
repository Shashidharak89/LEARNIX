import User from "@/models/User";
import { isSharedGuest } from "@/lib/academic-access.mjs";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { clearRefreshCookie, removeLoginSession, resolveAccessTokenForSessionManagement } from "@/lib/authSessions";

export async function DELETE(req, { params }) {
  try {
    await connectDB();
    const auth = await resolveAccessTokenForSessionManagement(req);
    if (!auth) return NextResponse.json({ error: "Please sign in again to manage login sessions." }, { status: 401 });

    const { sessionId } = await params;
    if (sessionId !== auth.sessionId && isSharedGuest(await User.findById(auth.userId).select("usn").lean())) {
      return NextResponse.json({ error: "Only your current guest session can be signed out." }, { status: 403 });
    }
    const removed = await removeLoginSession(sessionId, auth.userId);
    if (!removed) return NextResponse.json({ error: "This login session was already removed." }, { status: 404 });

    const response = NextResponse.json({ success: true, currentSession: sessionId === auth.sessionId });
    if (sessionId === auth.sessionId) clearRefreshCookie(response);
    return response;
  } catch (error) {
    console.error("DELETE /api/auth/sessions/[sessionId] error:", error);
    return NextResponse.json({ error: "Could not log out this device." }, { status: 503 });
  }
}
