import mongoose from "mongoose";
import { reportReasons, reportStatuses } from "@/lib/content-report.mjs";

const schema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true },
  contentUrl: { type: String, required: true },
  referenceUrl: String,
  reason: { type: String, enum: reportReasons, required: true },
  description: { type: String, required: true },
  confirmed: { type: Boolean, required: true },
  status: { type: String, enum: reportStatuses, default: "Pending" },
  decisions: [{
    status: { type: String, enum: reportStatuses },
    note: String,
    action: String,
    reviewer: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    decidedAt: Date,
  }],
}, { timestamps: true });
schema.index({ status: 1, createdAt: -1 });

export default mongoose.models.ContentReport || mongoose.model("ContentReport", schema);
