import { protectAcademic } from "@/lib/academic-access";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { resolveAuthenticatedUser } from "@/lib/authUser";
import Subject from "@/models/Subject";
import Topic from "@/models/Topic";

const handleDelete = async (req) => {
  try {
    if (!req.headers.get("authorization")?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    await connectDB();
    const user = await resolveAuthenticatedUser(req);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    const { usn, subject } = await req.json();

    if (!usn || !subject) {
      return NextResponse.json(
        { error: "USN and subject are required" },
        { status: 400 }
      );
    }

    if (String(user.usn).toUpperCase() !== String(usn).toUpperCase()) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // Find and delete the subject
    const subjectDoc = await Subject.findOne({ userId: user._id, subject });
    if (!subjectDoc) {
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }

    // Delete all topics related to this subject
    await Topic.deleteMany({ subjectId: subjectDoc._id });

    // Delete the subject
    await Subject.deleteOne({ _id: subjectDoc._id });

    // Fetch remaining subjects for response
    const subjects = await Subject.find({ userId: user._id }).lean();

    return NextResponse.json({
      message: "Subject deleted successfully",
      subjects,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Failed to delete subject", details: err.message },
      { status: 500 }
    );
  }
};

export const DELETE = protectAcademic(handleDelete, { write: true });
