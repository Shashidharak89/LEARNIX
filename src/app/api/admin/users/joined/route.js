import { connectDB } from "@/lib/db";
import { verifyAdminOrSuperAdmin } from "@/lib/adminAuth";
import User from "@/models/User";

export async function GET(request) {
  await connectDB();
  const auth = await verifyAdminOrSuperAdmin(request);
  if (!auth.authorized) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
    const size = Math.min(100, Math.max(1, Number.parseInt(searchParams.get("size") || "20", 10) || 20));
    const end = new Date();
    const start = new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
    const [daily, total] = await Promise.all([
      User.aggregate([
        { $match: { createdAt: { $gte: start, $lte: end } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Kolkata" } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      User.countDocuments({ createdAt: { $gte: start, $lte: end } }),
    ]);
    const users = await User.find({ createdAt: { $gte: start, $lte: end } })
      .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * size).limit(size)
      .select("name usn email profileimg role createdAt").lean();
    return Response.json({ success: true, startDate: start, endDate: end, total, daily, users, page, size, hasMore: page * size < total });
  } catch (error) {
    console.error("Admin joined users report failed:", error);
    return Response.json({ error: "Could not load users joined in the last 30 days." }, { status: 500 });
  }
}
