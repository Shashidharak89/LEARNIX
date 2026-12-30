import { resolveAuthenticatedUser } from "@/lib/authUser";
import { publicVisibility } from "@/lib/resource-policy.mjs";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import Subject from "@/models/Subject";
import Topic from "@/models/Topic";
import { getResourceViews } from "@/lib/interactions";

export const GET = async (req) => {
  try {
    await connectDB();

    const caller = await resolveAuthenticatedUser(req);
    if (!caller) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

    // Get all users
    const users = await User.find({}).lean();
    
    // For each user, fetch their subjects and topics
    const usersWithData = await Promise.all(
      users.map(async (user) => {
        // Fetch subjects for this user
        const subjects = await Subject.find({ userId: user._id, ...(String(user._id) === String(caller._id) ? {} : publicVisibility) }).lean();
        
        // Fetch topics for each subject
        const subjectsWithTopics = await Promise.all(
          subjects.map(async (subject) => {
            const topics = await Topic.find({ subjectId: subject._id, ...(String(user._id) === String(caller._id) ? {} : publicVisibility) }).lean();
            const topicIds = topics.map(t => t._id);
            const viewsMap = await getResourceViews(topicIds);

            return {
              _id: subject._id,
              subject: subject.subject,
              visibility: subject.visibility || "public",
              topics: topics.map(t => ({
                _id: t._id,
                topic: t.topic,
                content: t.content,
                images: t.images,
                visibility: t.visibility || "public",
                timestamp: t.timestamp,
                views: viewsMap[t._id.toString()] ?? 0,
              }))
            };
          })
        );
        
        return {
          _id: user._id,
          name: user.name,
          usn: user.usn,
          profileimg: user.profileimg,
          subjects: subjectsWithTopics,
          // Active deprecated; return dummy value for compatibility
          active: user.active ?? 0,
          createdAt: user.createdAt
        };
      })
    );
    
    return NextResponse.json({ users: usersWithData });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to fetch users", details: err.message }, { status: 500 });
  }
};
