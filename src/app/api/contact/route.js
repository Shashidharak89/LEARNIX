import { connectDB } from "@/lib/db";
import { resolveAuthenticatedUser } from "@/lib/authUser";
import ContactMessage from "@/models/ContactMessage";

export async function POST(request) {
  try {
    const body = await request.json();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const phone = String(body.phone || "").trim();
    const message = String(body.message || "").trim();

    if (!name || name.length > 100) return Response.json({ error: "Enter your name (up to 100 characters)." }, { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return Response.json({ error: "Enter a valid email address." }, { status: 400 });
    if (phone.length > 30) return Response.json({ error: "Phone number must be 30 characters or fewer." }, { status: 400 });
    if (!message) return Response.json({ error: "Enter a message." }, { status: 400 });
    if (message.length > 3000) return Response.json({ error: "Message must be 3000 characters or fewer." }, { status: 400 });

    await connectDB();
    const auth = await resolveAuthenticatedUser(request);
    const saved = await ContactMessage.create({ name, email, phone, message, sender: auth?._id || null });
    return Response.json({ success: true, message: "Your message was sent to the Learnix team.", id: saved._id }, { status: 201 });
  } catch (error) {
    console.error("Contact message submission failed:", error);
    return Response.json({ error: "Could not send your message right now. Please try again." }, { status: 500 });
  }
}
