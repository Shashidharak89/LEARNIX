import { protectAcademic } from "@/lib/academic-access";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { resolveAuthenticatedUser } from "@/lib/authUser";
import Subject from "@/models/Subject";
import Topic from "@/models/Topic";

async function handlePut(req) {
  try {
    if (!req.headers.get("authorization")?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    await connectDB();
    const user = await resolveAuthenticatedUser(req);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    const { usn, topicId, newTopic } = await req.json();

    if (!usn || !topicId || !newTopic) {
      return NextResponse.json(
        { error: "USN, topicId, and newTopic are required" },
        { status: 400 }
      );
    }

    const cleaned = String(newTopic).trim();
    if (!cleaned) {
      return NextResponse.json({ error: "New topic name is required" }, { status: 400 });
    }

    if (String(user.usn).toUpperCase() !== String(usn).toUpperCase()) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const topicDoc = await Topic.findOne({ _id: topicId, userId: user._id });
    if (!topicDoc) {
      return NextResponse.json({ error: "Topic not found" }, { status: 404 });
    }

    // Prevent duplicates within the same subject for this user (case-insensitive exact match)
    const dupe = await Topic.findOne({
      _id: { $ne: topicDoc._id },
      userId: user._id,
      subjectId: topicDoc.subjectId,
      topic: { $regex: `^${cleaned.replace(/[.*+?^${}()|[\\]\\]/g, "\\\\$&")}$`, $options: "i" },
    }).lean();

    if (dupe) {
      return NextResponse.json(
        { error: "A topic with this name already exists in this subject" },
        { status: 409 }
      );
    }

    topicDoc.topic = cleaned;
    await topicDoc.save();

    // Return subjects list (same pattern as other topic endpoints)
    const subjects = await Subject.find({ userId: user._id }).lean();
    const subjectsWithTopics = await Promise.all(
      subjects.map(async (s) => {
        const topics = await Topic.find({ subjectId: s._id }).lean();
        return {
          _id: s._id,
          subject: s.subject,
          visibility: s.visibility || "public",
          topics: topics.map((t) => ({
            _id: t._id,
            topic: t.topic,
            content: t.content,
            images: t.images,
            visibility: t.visibility || "public",
            timestamp: t.timestamp,
          })),
        };
      })
    );

    return NextResponse.json({ message: "Topic renamed successfully", subjects: subjectsWithTopics });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to rename topic", details: error.message },
      { status: 500 }
    );
  }
}

export const PUT = protectAcademic(handlePut, { write: true });
