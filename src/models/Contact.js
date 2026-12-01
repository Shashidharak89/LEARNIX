import mongoose from "mongoose";

const ContactMessageSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  phone: { type: String, trim: true, maxlength: 30, default: "" },
  message: { type: String, required: true, trim: true, maxlength: 3000 },
  status: { type: String, enum: ["new", "read"], default: "new" },
  createdAt: { type: Date, default: Date.now },
});

const ContactSchema = new mongoose.Schema({
  key: { type: String, unique: true, default: "learnix-contact" },
  displayName: { type: String, trim: true, maxlength: 100, default: "Shashidhara K" },
  headline: { type: String, trim: true, maxlength: 160, default: "Get in touch with Learnix" },
  intro: { type: String, trim: true, maxlength: 1000, default: "Have a question, suggestion, or collaboration idea? Send a message and the Learnix team will get back to you." },
  email: { type: String, trim: true, lowercase: true, maxlength: 254, default: "learnixp@gmail.com" },
  phone: { type: String, trim: true, maxlength: 30, default: "+91 7760770725" },
  location: { type: String, trim: true, maxlength: 200, default: "Belthangady, Mangalore, Karnataka, India" },
  instagram: { type: String, trim: true, maxlength: 300, default: "https://www.instagram.com/learnix_89/" },
  github: { type: String, trim: true, maxlength: 300, default: "" },
  linkedin: { type: String, trim: true, maxlength: 300, default: "" },
  website: { type: String, trim: true, maxlength: 300, default: "https://learnix.dev" },
  messages: { type: [ContactMessageSchema], default: [] },
}, { timestamps: true });

export default mongoose.models.Contact || mongoose.model("Contact", ContactSchema);
