import { connectDB } from "@/lib/db";
import { verifyAdminOrSuperAdmin } from "@/lib/adminAuth";
import ContactMessage from "@/models/ContactMessage";

export async function GET(request) {
  await connectDB();
  const auth = await verifyAdminOrSuperAdmin(request);
  if (!auth.authorized) return auth.response;
  try {
    const url = new URL(request.url);
    const page = Math.max(1, Number.parseInt(url.searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(url.searchParams.get("limit") || "20", 10) || 20));
    const [messages, total, unread] = await Promise.all([
      ContactMessage.find({}).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      ContactMessage.countDocuments({}),
      ContactMessage.countDocuments({ status: "new" }),
    ]);
    return Response.json({ success: true, messages, total, unread, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
  } catch (error) {
    console.error("Admin contact messages could not be loaded:", error);
    return Response.json({ error: "Could not load contact messages." }, { status: 500 });
  }
}

export async function PATCH(request) {
  await connectDB();
  const auth = await verifyAdminOrSuperAdmin(request);
  if (!auth.authorized) return auth.response;
  try {
    const { messageId } = await request.json();
    if (!messageId) return Response.json({ error: "Message ID is required." }, { status: 400 });
    const message = await ContactMessage.findByIdAndUpdate(messageId, { $set: { status: "read" } }, { new: true }).lean();
    if (!message) return Response.json({ error: "Contact message was not found." }, { status: 404 });
    return Response.json({ success: true, message });
  } catch (error) {
    console.error("Contact message status update failed:", error);
    return Response.json({ error: "Could not update this message." }, { status: 500 });
  }
}
