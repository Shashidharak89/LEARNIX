import { uploadRightsSchema } from "./uploadRightsFields.js";
import mongoose from "mongoose";

const TopicSchema = new mongoose.Schema({
  education: { type: Map, of: String, select: false },
  rightsDeclaration: { type: uploadRightsSchema, select: false },
  attachmentDeclarations: { type: [uploadRightsSchema], default: undefined, select: false },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  subjectId: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", required: true },
  topic: { type: String, required: true },
  content: { type: String, default: "" },
  images: { type: [String], default: [] },
  visibility: {
    type: String,
    enum: ["public", "private", "unlisted"],
    default: "public",
  },
  downloadlink: { type: String, default: "" },
  timestamp: { type: Date, default: Date.now }
});

// Index to ensure efficient queries
TopicSchema.index({ userId: 1, subjectId: 1 });
TopicSchema.index({ subjectId: 1 });

export default mongoose.models.Topic || mongoose.model("Topic", TopicSchema);
