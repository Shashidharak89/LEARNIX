import { publicSubjectFilter, resourceListingFields } from "@/lib/resource-discovery";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import Subject from "@/models/Subject";
import Topic from "@/models/Topic";
import { resolveAuthenticatedUser } from "@/lib/authUser";
import { getResourceViews } from "@/lib/interactions";

// GET /api/work/oldest/paged?page=1&pageSize=8
// Returns topics sorted by oldest first (ascending timestamp) with pagination
export const GET = async (req) => {
  try {
    await connectDB();

    const auth = await resolveAuthenticatedUser(req, { withMeta: true });
    if (auth.tokenProvided && auth.tokenInvalid) {
      return NextResponse.json(
        { error: "Token expired or invalid. Please login again." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page")) || 1;
    const pageSize = parseInt(searchParams.get("pageSize")) || 8;
    const skip = (page - 1) * pageSize;

    // Find all publicly listed topics, sorted by timestamp ascending (oldest first), then by _id for consistent order
    const listingScope = await publicSubjectFilter();
    const topics = await Topic.find({ ...listingScope, $or: [{ visibility: "public" }, { visibility: { $exists: false } }] })
      .sort({ timestamp: 1, _id: 1 })
      .skip(skip)
      .limit(pageSize)
      .lean();

    // Get total count for pagination
    const total = await Topic.countDocuments({ ...listingScope, $or: [{ visibility: "public" }, { visibility: { $exists: false } }] });

    const topicIds = topics.map((t) => t._id);
    const viewsMap = await getResourceViews(topicIds);

    // For each topic, get subject and user
    const topicsWithDetails = await Promise.all(
      topics.map(async (topic) => {
        const subject = await Subject.findById(topic.subjectId).lean();
        const user = subject ? await User.findById(subject.userId).lean() : null;
        return {
          ...resourceListingFields(topic, Boolean(auth.user)),
          subject: subject ? subject.subject : null,
          subjectId: subject ? subject._id : null,
          userName: user ? user.name : null,
          usn: user ? user.usn : null,
          profileimg: user ? user.profileimg : null,
          userId: user ? user._id : null,
          views: viewsMap[topic._id.toString()] ?? 0,
        };
      })
    );

    return NextResponse.json({
      topics: topicsWithDetails,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to fetch topics", details: err.message }, { status: 500 });
  }
};
