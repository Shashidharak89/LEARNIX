import { connectDB } from "@/lib/db";
import Contact from "@/models/Contact";

const DEFAULT_CONTACT = {
  displayName: "Shashidhara K",
  headline: "Get in touch with Learnix",
  intro: "Have a question, suggestion, or collaboration idea? Send a message and the Learnix team will get back to you.",
  email: "learnixp@gmail.com",
  phone: "+91 7760770725",
  location: "Belthangady, Mangalore, Karnataka, India",
  instagram: "https://www.instagram.com/learnix_89/",
  github: "",
  linkedin: "",
  website: "https://learnix.dev",
};

export async function GET() {
  try {
    await connectDB();
    const contact = await Contact.findOne({ key: "learnix-contact" }).select("-messages -_id -__v").lean();
    return Response.json({ success: true, contact: contact || DEFAULT_CONTACT });
  } catch (error) {
    console.error("Contact details could not be loaded:", error);
    return Response.json({ success: true, contact: DEFAULT_CONTACT });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    if (body.website) return Response.json({ success: true }); // Honeypot for basic spam bots.

    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const phone = String(body.phone || "").trim();
    const message = String(body.message || "").trim();
    if (!name || name.length > 100) return Response.json({ error: "Enter your name (up to 100 characters)." }, { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return Response.json({ error: "Enter a valid email address." }, { status: 400 });
    if (phone.length > 30) return Response.json({ error: "Phone number must be 30 characters or fewer." }, { status: 400 });
    if (!message || message.length > 3000) return Response.json({ error: "Enter a message (up to 3000 characters)." }, { status: 400 });

    await connectDB();
    await Contact.findOneAndUpdate(
      { key: "learnix-contact" },
      { $setOnInsert: { ...DEFAULT_CONTACT, key: "learnix-contact" }, $push: { messages: { $each: [{ name, email, phone, message }], $slice: -500 } } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );
    return Response.json({ success: true, message: "Thanks for reaching out. Your message has been sent." }, { status: 201 });
  } catch (error) {
    console.error("Contact message could not be saved:", error);
    return Response.json({ error: "We could not send your message right now. Please try again." }, { status: 500 });
  }
}
