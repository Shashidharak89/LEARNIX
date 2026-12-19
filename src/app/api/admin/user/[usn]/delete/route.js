// DELETE /api/admin/user/[usn]/delete
// Superadmin only — backs up user to BackupUser, then deletes from User.
// Subjects/Topics created by the user are intentionally NOT deleted.
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { eraseHistory } from "@/lib/activity/storage.mjs";
import { adminUserIdentifierFilter } from "@/lib/adminUserIdentifier";
import { docClient } from "@/lib/dynamodb";
import User from "@/models/User";
import BackupUser from "@/models/BackupUser";
import { revokeAllUserSessions } from "@/lib/authSessions";
import { authenticateRequestToken } from "@/lib/authSessions";

async function getCallerFromBearer(req) {
  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7);
  try {
    const decoded = await authenticateRequestToken(token);
    if (!decoded) return null;
    return await User.findById(decoded.userId).lean();
  } catch { return null; }
}

export const DELETE = async (req, { params }) => {
  try {
    await connectDB();
    const caller = await getCallerFromBearer(req);
    if (!caller || caller.role !== "superadmin")
      return NextResponse.json({ error: "Unauthorized — superadmin only" }, { status: 401 });

    const { usn } = await params;
    const target = await User.findOne(adminUserIdentifierFilter(usn)).lean();
    if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });

    if (target.usn === caller.usn)
      return NextResponse.json({ error: "You cannot delete your own account" }, { status: 400 });

    await revokeAllUserSessions(target._id, "account-deleted");

    if (process.env.DYNAMODB_USER_ACTIVITIES_TABLE || process.env.ACTIVITY_TRACKING_ENABLED !== undefined) {
      try {
        await eraseHistory(docClient, String(target._id));
      } catch (error) {
        const provisioned = process.env.DYNAMODB_USER_ACTIVITIES_TABLE || process.env.ACTIVITY_TRACKING_ENABLED === "true";
        if (provisioned || error.name !== "ResourceNotFoundException") throw error;
      }
    }

    // Backup first
    await BackupUser.create({
      originalId: target._id,
      name: target.name,
      usn: target.usn,
      password: target.password,
      role: target.role,
      profileimg: target.profileimg,
      originalCreatedAt: target.createdAt,
      deletedBy: caller.usn,
    });

    // Delete user only — subjects/topics stay untouched
    await User.deleteOne({ _id: target._id });

    return NextResponse.json({ message: "User deleted and backed up successfully" });
  } catch (err) {
    console.error("Delete user error:", err);
    return NextResponse.json({ error: "Failed to delete user" }, { status: 500 });
  }
};
