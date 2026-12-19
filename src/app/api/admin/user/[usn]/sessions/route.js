import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { verifyAdminOrSuperAdmin } from "@/lib/adminAuth";
import User from "@/models/User";
import UserLoginInfo from "@/models/UserLoginInfo";
import { isActiveAuthSession, removeLoginSession } from "@/lib/authSessions";
import { adminUserIdentifierFilter } from "@/lib/adminUserIdentifier";

export async function GET(req, { params }) {
  try {
    await connectDB();
    const auth = await verifyAdminOrSuperAdmin(req);
    if (!auth.authorized) return auth.response;

    const { usn } = await params;
    const user = await User.findOne(adminUserIdentifierFilter(usn)).select("_id").lean();
    if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });

    const sessions = await UserLoginInfo.find({ userId: user._id, status: "active", expiresAt: { $gt: new Date() } })
      .select("sessionId deviceId deviceType browser os ipAddress loginAt tokenGeneratedAt expiresAt lastActiveAt status")
      .sort({ loginAt: -1 })
      .lean();
    const activeSessions = (await Promise.all(sessions.map(async (session) => (
      await isActiveAuthSession(session.sessionId, user._id) ? session : null
    )))).filter(Boolean);

    return NextResponse.json({ sessions: activeSessions });
  } catch (error) {
    console.error("GET admin user sessions error:", error);
    return NextResponse.json({ error: "Could not load this user's sessions." }, { status: 503 });
  }
}

export async function DELETE(req, { params }) {
  try {
    await connectDB();
    const auth = await verifyAdminOrSuperAdmin(req);
    if (!auth.authorized) return auth.response;

    const { usn } = await params;
    const user = await User.findOne(adminUserIdentifierFilter(usn)).select("_id").lean();
    if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });

    const { sessionId } = await req.json().catch(() => ({}));
    if (!sessionId) return NextResponse.json({ error: "Session ID is required." }, { status: 400 });
    const removed = await removeLoginSession(String(sessionId), user._id);
    if (!removed) return NextResponse.json({ error: "This session is already removed." }, { status: 404 });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE admin user session error:", error);
    return NextResponse.json({ error: "Could not log out this device." }, { status: 503 });
  }
}
