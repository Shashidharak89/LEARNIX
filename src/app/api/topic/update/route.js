import { protectAcademic } from "@/lib/academic-access";
import { parseUploadRights } from "@/lib/upload-rights.mjs";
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
    const { usn, subject, topic, images, uploadRights } = await req.json();

    if (!usn || !subject || !topic || !images || !Array.isArray(images)) {
      return NextResponse.json({ error: "USN, subject, topic, and images array are required" }, { status: 400 });
    }

    if (String(user.usn).toUpperCase() !== String(usn).toUpperCase()) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // Find the subject
    const subj = await Subject.findOne({ userId: user._id, subject });
    if (!subj) {
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }

    // Find and update the topic
    const topicDoc = await Topic.findOne({ 
      userId: user._id, 
      subjectId: subj._id, 
      topic 
    });
    if (!topicDoc) {
      return NextResponse.json({ error: "Topic not found" }, { status: 404 });
    }

    // Append new images
    const rights = parseUploadRights(uploadRights, topicDoc.visibility);
    if (rights.error) return NextResponse.json({ error: rights.error }, { status: 400 });
    const additions = { images: { $each: images } };
    if (rights.declaration) additions.attachmentDeclarations = { ...rights.declaration, fileUrls: images };
    await Topic.updateOne({ _id: topicDoc._id }, { $push: additions });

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

    return NextResponse.json({ message: "Images added successfully", subjects: subjectsWithTopics });

  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export const PUT = protectAcademic(handlePut, { write: true });
