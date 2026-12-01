import { connectDB } from "@/lib/db";
import { verifyAdminOrSuperAdmin } from "@/lib/adminAuth";
import Contribution from "@/models/Contribution";

export async function GET(request) {
  try {
    await connectDB();
    const auth = await verifyAdminOrSuperAdmin(request);
    if (!auth.authorized) return auth.response;

    const params = new URL(request.url).searchParams;
    const page = Math.min(100000, Math.max(1, Number.parseInt(params.get("page"), 10) || 1));
    const search = (params.get("search") || "").trim().slice(0, 120);
    const status = params.get("status");
    const filter = {};
    if (["cancelled", "failed"].includes(status)) {
      filter.checkoutStatus = status;
      filter.status = { $ne: "captured" };
    } else if (["created", "authorized", "captured", "refunded"].includes(status)) {
      filter.status = status;
      if (status === "created") filter.checkoutStatus = { $nin: ["cancelled", "failed"] };
    }
    if (search) {
      const pattern = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = ["name", "email", "orderId", "paymentId", "receipt"].map((field) => ({
        [field]: { $regex: pattern, $options: "i" },
      }));
    }

    const size = 20;
    const [records, total, [captured]] = await Promise.all([
      Contribution.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * size).limit(size)
        .select("userId name email amount currency status checkoutStatus orderId receipt paymentId paymentMethod createdAt updatedAt paymentCreatedAt verifiedAt emailStatus").lean(),
      Contribution.countDocuments(filter),
      Contribution.aggregate([
        { $match: { status: "captured", currency: "INR" } },
        { $group: { _id: null, amount: { $sum: "$amount" }, count: { $sum: 1 } } },
      ]),
    ]);
    return Response.json({ records, total, page, size, captured: captured || { amount: 0, count: 0 } }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Could not load contributions:", error);
    return Response.json({ error: "Could not load contributions." }, { status: 500 });
  }
}
