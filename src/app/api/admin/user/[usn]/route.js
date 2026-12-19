// GET /api/admin/user/[usn]
// Bearer token required — caller must be admin or superadmin
// Returns full user profile + subject/topic counts
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import Subject from "@/models/Subject";
import Topic from "@/models/Topic";
import { authenticateRequestToken } from "@/lib/authSessions";
import { adminUserIdentifierFilter } from "@/lib/adminUserIdentifier";

async function getCallerFromBearer(req) {
  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7);
  try {
    const decoded = await authenticateRequestToken(token);
    if (!decoded) return null;
    const caller = await User.findById(decoded.userId).lean();
    return caller;
  } catch {
    return null;
  }
}

export const GET = async (req, { params }) => {
  try {
    await connectDB();

    const caller = await getCallerFromBearer(req);
    if (!caller || (caller.role !== "admin" && caller.role !== "superadmin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { usn } = await params;
    if (!usn) return NextResponse.json({ error: "USN is required" }, { status: 400 });

    const user = await User.findOne(adminUserIdentifierFilter(usn))
      .select("-password -token")
      .lean();

    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

    // Fetch subject + topic counts for this user
    const subjects = await Subject.find({ userId: user._id })
      .select("subject visibility createdAt")
      .lean();

    const subjectIds = subjects.map((s) => s._id);
    const topicCount = await Topic.countDocuments({ userId: user._id });

    return NextResponse.json({
      user: {
        ...user,
        role: user.role || "user",
      },
      subjects,
      subjectCount: subjects.length,
      topicCount,
    });
  } catch (err) {
    console.error("Admin user profile fetch error:", err);
    return NextResponse.json({ error: "Failed to fetch user profile" }, { status: 500 });
  }
};
