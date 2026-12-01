import { connectDB } from "@/lib/db";
import { verifyAdminOrSuperAdmin } from "@/lib/adminAuth";
import Contact from "@/models/Contact";

const FIELDS = ["displayName", "headline", "intro", "email", "phone", "location", "instagram", "github", "linkedin", "website"];

export async function GET(request) {
  const auth = await verifyAdminOrSuperAdmin(request);
  if (!auth.authorized) return auth.response;
  try {
    await connectDB();
    const contact = await Contact.findOne({ key: "learnix-contact" }).lean();
    return Response.json({ success: true, contact });
  } catch (error) {
    console.error("Admin contact data could not be loaded:", error);
    return Response.json({ error: "Could not load contact management data." }, { status: 500 });
  }
}

export async function PATCH(request) {
  const auth = await verifyAdminOrSuperAdmin(request);
  if (!auth.authorized) return auth.response;
  try {
    const body = await request.json();
    await connectDB();

    if (body.action === "mark-read") {
      if (!body.messageId) return Response.json({ error: "Message ID is required." }, { status: 400 });
      const result = await Contact.updateOne(
        { key: "learnix-contact", "messages._id": body.messageId },
        { $set: { "messages.$.status": "read" } }
      );
      if (!result.matchedCount) return Response.json({ error: "Message not found." }, { status: 404 });
      return Response.json({ success: true });
    }

    const updates = {};
    for (const field of FIELDS) {
      if (field in body) updates[field] = String(body[field] ?? "").trim();
    }
    if (!updates.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updates.email)) {
      return Response.json({ error: "A valid contact email is required." }, { status: 400 });
    }
    if (updates.email) updates.email = updates.email.toLowerCase();
    for (const field of ["instagram", "github", "linkedin", "website"]) {
      if (!updates[field]) continue;
      let parsed;
      try { parsed = new URL(updates[field]); } catch { return Response.json({ error: `${field} must be a full web link.` }, { status: 400 }); }
      if (!["http:", "https:"].includes(parsed.protocol)) return Response.json({ error: `${field} must use HTTP or HTTPS.` }, { status: 400 });
    }
    const contact = await Contact.findOneAndUpdate(
      { key: "learnix-contact" },
      { $set: updates, $setOnInsert: { key: "learnix-contact" } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    ).lean();
    return Response.json({ success: true, contact });
  } catch (error) {
    console.error("Contact details could not be updated:", error);
    return Response.json({ error: "Could not save contact details." }, { status: 500 });
  }
}
