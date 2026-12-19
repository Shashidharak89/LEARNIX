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

    const requestedPage = Number.parseInt(searchParams.get("page") || "1", 10);
    const page = Number.isFinite(requestedPage) ? Math.max(1, requestedPage) : 1;
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "12", 10)));
    const sort = searchParams.get("sort") === "activity" ? "activity" : "createdAt";
    const search = (searchParams.get("search") || "").trim().slice(0, 160);
    const cursorParam = searchParams.get("cursor");
    const isActivitySort = sort === "activity";

    let cursor = null;
    if (cursorParam) {
      try {
        const parsed = JSON.parse(Buffer.from(cursorParam, "base64url").toString("utf8"));
        const idIsValid = mongoose.Types.ObjectId.isValid(parsed.id);
        const createdAtIsValid = typeof parsed.createdAt === "string";
        const createdAt = new Date(parsed.createdAt);
        const lastLoginAt = parsed.lastLoginAt ? new Date(parsed.lastLoginAt) : null;
        if (!idIsValid || !createdAtIsValid || Number.isNaN(createdAt.getTime()) || (isActivitySort && (!lastLoginAt || Number.isNaN(lastLoginAt.getTime())))) {
          throw new Error("Invalid cursor");
        }
        cursor = { id: new mongoose.Types.ObjectId(parsed.id), createdAt, lastLoginAt };
      } catch {
        return NextResponse.json({ error: "Invalid user list cursor." }, { status: 400 });
      }
    }

    const baseFilter = isActivitySort
      ? { lastLoginAt: { $exists: true, $ne: null, $type: "date" } }
      : {};
    const searchCondition = search ? {
      $or: [
        { name: { $regex: search, $options: "i" } },
        { usn: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ],
    } : null;

    let cursorCondition = null;
    if (cursor && isActivitySort) {
      cursorCondition = { $or: [
        { lastLoginAt: { $lt: cursor.lastLoginAt } },
        { lastLoginAt: cursor.lastLoginAt, createdAt: { $lt: cursor.createdAt } },
        { lastLoginAt: cursor.lastLoginAt, createdAt: cursor.createdAt, _id: { $lt: cursor.id } },
      ] };
    } else if (cursor) {
      cursorCondition = { $or: [
        { createdAt: { $lt: cursor.createdAt } },
        { createdAt: cursor.createdAt, _id: { $lt: cursor.id } },
      ] };
    }

    const filterParts = [baseFilter, searchCondition, cursorCondition]
      .filter((condition) => condition && Object.keys(condition).length > 0);
    const finalFilter = filterParts.length > 1 ? { $and: filterParts } : (filterParts[0] || {});
    const sortObj = isActivitySort
      ? { lastLoginAt: -1, createdAt: -1, _id: -1 }
      : { createdAt: -1, _id: -1 };

    // Counts and KPI totals are needed for the first page only. Cursor pages
    // fetch just the next batch and avoid repeating collection-wide counts.
    const hasCursor = Boolean(cursor);
    let total = null;
    let activeUsers24h;
    let joinedLast30Days;
    let activeNow;
    if (!hasCursor) {
      const past24Hours = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const activeNowCutoff = new Date(Date.now() - 5 * 60 * 1000);
      const active24Filter = { lastLoginAt: { $gte: past24Hours } };
      const activeNowFilter = { lastLoginAt: { $gte: activeNowCutoff } };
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
      [total, activeUsers24h, joinedLast30Days, activeNow] = await Promise.all([
        User.countDocuments(finalFilter),
        User.countDocuments(active24Filter),
        joinedStart <= joinedEnd ? User.countDocuments(joinedCountFilter) : Promise.resolve(0),
        User.countDocuments(activeNowFilter),
      ]);
    }

    const docs = await User.find(finalFilter)
      .sort(sortObj)
      .limit(limit + 1)
      .select("name usn email profileimg role createdAt lastLoginAt")
      .lean();
    const hasMore = docs.length > limit;
    const users = hasMore ? docs.slice(0, limit) : docs;
    const lastUser = users.at(-1);
    const nextCursor = hasMore && lastUser
      ? Buffer.from(JSON.stringify({
          id: String(lastUser._id),
          createdAt: new Date(lastUser.createdAt).toISOString(),
          lastLoginAt: lastUser.lastLoginAt ? new Date(lastUser.lastLoginAt).toISOString() : null,
        })).toString("base64url")
      : null;

    // Normalise: if role field is missing, treat as "user"
    const normalized = users.map(u => ({
      ...u,
      role: u.role || "user",
    }));

    return NextResponse.json({
      users: normalized,
      ...(total !== null ? { total } : {}),
      activeUsers24h,
      joinedLast30Days,
      activeNow,
      page,
      limit,
      sort,
      search,
      ...(total !== null ? { totalPages: Math.ceil(total / limit) || 1 } : {}),
      hasMore: hasCursor ? hasMore : docs.length > limit,
      nextCursor,
    });
  } catch (err) {
    console.error("Admin users fetch error:", err);
    return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 });
  }
};
