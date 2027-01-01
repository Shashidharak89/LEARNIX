import { protectAcademic } from "@/lib/academic-access";
import { parseUploadRights, readUploadRights } from "@/lib/upload-rights.mjs";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { resolveAuthenticatedUser } from "@/lib/authUser";
import Subject from "@/models/Subject";
import Topic from "@/models/Topic";
import cloudinary from "@/lib/cloudinary";

const handlePost = async (req) => {
  try {
    if (!req.headers.get("authorization")?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    await connectDB();
    const user = await resolveAuthenticatedUser(req);
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    const formData = await req.formData();
    const usn = formData.get("usn")?.toUpperCase();
    const subject = formData.get("subject")?.trim();
    const topic = formData.get("topic")?.trim();
    const file = formData.get("file");

    if (!usn || !subject || !topic || !file) {
      return NextResponse.json({ error: "USN, subject, topic, and file are required" }, { status: 400 });
    }

    if (String(user.usn).toUpperCase() !== String(usn).toUpperCase()) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const subj = await Subject.findOne({ userId: user._id, subject });
    if (!subj) return NextResponse.json({ error: "Subject not found" }, { status: 404 });

    const tp = await Topic.findOne({ userId: user._id, subjectId: subj._id, topic });
    if (!tp) return NextResponse.json({ error: "Topic not found" }, { status: 404 });

    const rights = parseUploadRights(readUploadRights(formData), tp.visibility);
    if (rights.error) return NextResponse.json({ error: rights.error }, { status: 400 });

    // Convert file to buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Upload to Cloudinary
    const uploadResult = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: `users/${usn}/${subject}/${topic}` },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );
      stream.end(buffer); // send the buffer to Cloudinary
    });

    // Save uploaded image URL
    const additions = { images: uploadResult.secure_url };
    if (rights.declaration) additions.attachmentDeclarations = { ...rights.declaration, fileUrls: [uploadResult.secure_url] };
    await Topic.updateOne({ _id: tp._id }, { $push: additions });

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
      message: "Image uploaded successfully",
      imageUrl: uploadResult.secure_url,
      subjects: subjectsWithTopics
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Upload failed: " + err.message }, { status: 500 });
  }
};

export const POST = protectAcademic(handlePost, { write: true });
