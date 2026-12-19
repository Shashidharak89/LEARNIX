// GET /api/admin/users?page=1&limit=10
// Bearer token required — caller must be admin or superadmin
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { authenticateRequestToken } from "@/lib/authSessions";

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

export const GET = async (req) => {
  try {
    await connectDB();

    const caller = await getCallerFromBearer(req);
    if (!caller || (caller.role !== "admin" && caller.role !== "superadmin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const activityIds = searchParams.get("activityIds");
    if (activityIds !== null) {
      const ids = activityIds.split(",").slice(0, 100)
        .filter((id) => mongoose.Types.ObjectId.isValid(id))
        .map((id) => new mongoose.Types.ObjectId(id));
      const activeCutoff = new Date(Date.now() - 5 * 60 * 1000);
      const [activityUsers, activeNow] = await Promise.all([
        ids.length
          ? User.find({ _id: { $in: ids } }).select("_id lastLoginAt").lean()
          : Promise.resolve([]),
        User.countDocuments({ lastLoginAt: { $gte: activeCutoff } }),
      ]);
      return NextResponse.json({
        activity: activityUsers.map((user) => ({ id: String(user._id), lastLoginAt: user.lastLoginAt })),
        activeNow,
        serverNow: new Date().toISOString(),
      });
    }

    const page  = Math.max(1, parseInt(searchParams.get("page")  || "1",  10));
    const limit = Math.max(1, parseInt(searchParams.get("limit") || "12", 10));
    const sort  = searchParams.get("sort") || "createdAt";
    const search = (searchParams.get("search") || "").trim();
    const skip  = (page - 1) * limit;

    const isActivitySort = sort === "activity";
    
    let baseFilter = {};
    if (isActivitySort) {
      baseFilter = { lastLoginAt: { $exists: true, $ne: null, $type: "date" } };
    }

    const searchCondition = search
      ? {
          $or: [
            { name: { $regex: search, $options: "i" } },
            { usn: { $regex: search, $options: "i" } },
            { email: { $regex: search, $options: "i" } },
          ],
        }
      : null;

    const finalFilter = searchCondition
      ? (Object.keys(baseFilter).length > 0 ? { $and: [baseFilter, searchCondition] } : searchCondition)
      : baseFilter;

    const total = await User.countDocuments(finalFilter);

    // Active users in the past 24 hours
    const past24Hours = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const activeUsers24h = await User.countDocuments({
      lastLoginAt: { $gte: past24Hours },
    });
    const joinedStartParam = searchParams.get("joinedStart");
    const joinedEndParam = searchParams.get("joinedEnd");
    const isValidDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || "") && !Number.isNaN(new Date(`${value}T00:00:00.000Z`).getTime());
    const joinedStart = isValidDate(joinedStartParam)
      ? new Date(`${joinedStartParam}T00:00:00.000Z`)
      : new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    const joinedEnd = isValidDate(joinedEndParam)
      ? new Date(`${joinedEndParam}T00:00:00.000Z`)
      : new Date();
    const joinedEndExclusive = new Date(joinedEnd);
    joinedEndExclusive.setUTCDate(joinedEndExclusive.getUTCDate() + 1);
    const joinedCountFilter = { createdAt: { $gte: joinedStart, $lt: joinedEndExclusive } };
    const joinedLast30Days = joinedStart <= joinedEnd
      ? await User.countDocuments(joinedCountFilter)
      : 0;
    const activeNow = await User.countDocuments({
      lastLoginAt: { $gte: new Date(Date.now() - 5 * 60 * 1000) },
    });

    const sortObj = isActivitySort
      ? { lastLoginAt: -1, createdAt: -1 }
      : { createdAt: -1 };

    const users = await User.find(finalFilter)
      .sort(sortObj)
      .skip(skip)
      .limit(limit)
      .select("name usn email profileimg role createdAt lastLoginAt")
      .lean();

    // Normalise: if role field is missing, treat as "user"
    const normalized = users.map(u => ({
      ...u,
      role: u.role || "user",
    }));

    return NextResponse.json({
      users: normalized,
      total,
      activeUsers24h,
      joinedLast30Days,
      activeNow,
      page,
      limit,
      sort,
      search,
      totalPages: Math.ceil(total / limit) || 1,
      hasMore: page < Math.ceil(total / limit),
    });
  } catch (err) {
    console.error("Admin users fetch error:", err);
    return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 });
  }
};
