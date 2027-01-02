import mongoose from "mongoose";
import { provenanceSources, provenanceStatuses } from "@/lib/content-provenance.mjs";

const ContentProvenanceReviewSchema = new mongoose.Schema({
  source: { type: String, enum: provenanceSources, required: true },
  contentId: { type: String, required: true, maxlength: 300 },
  revision: { type: String, required: true, maxlength: 64 },
  status: { type: String, enum: provenanceStatuses, required: true, default: "pending-verification" },
  sourceReference: { type: String, default: "", maxlength: 1000 },
  attribution: { type: String, default: "", maxlength: 1000 },
  rightsBasis: { type: String, default: "", maxlength: 2000 },
  notes: { type: String, default: "", maxlength: 4000 },
  reviewer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  reviewedAt: { type: Date, required: true, default: Date.now },
}, { timestamps: true, collection: "content_provenance_reviews" });

ContentProvenanceReviewSchema.index({ source: 1, contentId: 1 }, { unique: true });
ContentProvenanceReviewSchema.index({ status: 1, reviewedAt: -1 });

export default mongoose.models.ContentProvenanceReview || mongoose.model("ContentProvenanceReview", ContentProvenanceReviewSchema);
