import { connectDB } from "@/lib/db";
import { verifyAdminOrSuperAdmin } from "@/lib/adminAuth";
import { reportStatuses, reportTarget } from "@/lib/content-report.mjs";
import ContentReport from "@/models/ContentReport";
import Topic from "@/models/Topic";
import Update from "@/models/Update";

const reply = (body, status = 200) => Response.json(body, {
  status, headers: { "Cache-Control": "private, no-store" },
});

export async function GET(request) {
  try {
    await connectDB();
    const auth = await verifyAdminOrSuperAdmin(request);
    if (!auth.authorized) return auth.response;
    const params = new URL(request.url).searchParams;
    const page = Math.max(1, Math.min(10000, Number.parseInt(params.get("page"), 10) || 1));
    const status = params.get("status");
    const filter = reportStatuses.includes(status) ? { status } : {};
    const [reports, total] = await Promise.all([
      ContentReport.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * 20).limit(20).lean(),
      ContentReport.countDocuments(filter),
    ]);
    return reply({ reports, page, totalPages: Math.max(1, Math.ceil(total / 20)) });
  } catch {
    return reply({ error: "Could not load reports." }, 500);
  }
}

export async function PATCH(request) {
  try {
    await connectDB();
    const auth = await verifyAdminOrSuperAdmin(request);
    if (!auth.authorized) return auth.response;
    const { id, status, note, action = "record" } = await request.json().catch(() => ({}));
    if (typeof id !== "string" || !/^[a-f0-9]{24}$/i.test(id) || !reportStatuses.includes(status) ||
        typeof note !== "string" || !note.trim() || note.length > 2000 || !["record", "restrict"].includes(action)) {
      return reply({ error: "Select a valid status and enter a decision note." }, 400);
    }
    const report = await ContentReport.findById(id).select("contentUrl").lean();
    if (!report) return reply({ error: "Report not found." }, 404);
    if (action === "restrict") {
      const target = reportTarget(report.contentUrl);
      if (!target || status !== "Resolved") {
        return reply({ error: "Resolve a resource or update report to restrict its content." }, 400);
      }
      const model = target.section === "resources" ? Topic : Update;
      const result = await model.updateOne({ _id: target.id }, { $set: { visibility: "private" } });
      if (!result.matchedCount) return reply({ error: "The reported content was not found." }, 404);
    }
    const decision = { status, note: note.trim(), action, reviewer: auth.caller._id, decidedAt: new Date() };
    await ContentReport.updateOne({ _id: id }, { $set: { status }, $push: { decisions: decision } });
    return reply({ success: true });
  } catch {
    return reply({ error: "Could not save the decision. Review the target before retrying." }, 500);
  }
}
