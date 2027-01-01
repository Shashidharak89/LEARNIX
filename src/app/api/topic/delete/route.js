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
    const { usn, subject, topic } = await req.json();

    if (!usn || !subject || !topic) {
      return NextResponse.json(
        { error: "USN, subject and topic are required" },
        { status: 400 }
      );
    }

    if (String(user.usn).toUpperCase() !== String(usn).toUpperCase()) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const sub = await Subject.findOne({ userId: user._id, subject });
    if (!sub) {
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }

    // Delete the topic
    const result = await Topic.deleteOne({ 
      userId: user._id, 
      subjectId: sub._id, 
      topic 
    });

    if (result.deletedCount === 0) {
      return NextResponse.json({ error: "Topic not found" }, { status: 404 });
    }

    // Fetch all subjects with topics for response
    const subjects = await Subject.find({ userId: user._id }).lean();
    const subjectsWithTopics = await Promise.all(
      subjects.map(async (s) => {
        const topics = await Topic.find({ subjectId: s._id }).lean();
        return {
          _id: s._id,
          subject: s.subject,
          visibility: s.visibility || "public",
          topics: topics.map(t => ({
            _id: t._id,
            topic: t.topic,
            content: t.content,
            images: t.images,
            visibility: t.visibility || "public",
            timestamp: t.timestamp
          }))
        };
      })
    );

    return NextResponse.json({
      message: "Topic deleted successfully",
      subjects: subjectsWithTopics,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Failed to delete topic", details: err.message },
      { status: 500 }
    );
  }
};

export const DELETE = protectAcademic(handleDelete, { write: true });
