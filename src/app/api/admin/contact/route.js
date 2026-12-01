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
    const size = Math.min(50, Math.max(1, Number.parseInt(url.searchParams.get("size") || "20", 10) || 20));
    const search = String(url.searchParams.get("search") || "").trim().slice(0, 120);
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const filter = search ? { $or: ["name", "email", "phone", "message"].map((field) => ({ [field]: { $regex: escapedSearch, $options: "i" } })) } : {};
    const [messages, total, unread] = await Promise.all([
      ContactMessage.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * size).limit(size).lean(),
      ContactMessage.countDocuments(filter),
      ContactMessage.countDocuments({ ...filter, status: "new" }),
    ]);
    return Response.json({ success: true, messages, total, unread, page, size, search, totalPages: Math.max(1, Math.ceil(total / size)) });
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
