import { uploadRightsSchema } from "./uploadRightsFields.js";
import mongoose from 'mongoose';

const FileSchema = new mongoose.Schema({
  url: { type: String, required: true },
  publicId: { type: String, required: true },
  name: { type: String },
  resourceType: { type: String, default: 'raw' },
}, { _id: false });

const UpdateSchema = new mongoose.Schema({
  rightsDeclaration: { type: uploadRightsSchema, select: false },
  attachmentDeclarations: { type: [uploadRightsSchema], default: undefined, select: false },
  title: { type: String, required: true },
  content: { type: String, default: "" },
  links: [{ type: String }],
  files: [FileSchema],
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  visibility: {
    type: String,
    enum: ["public", "private", "unlisted"],
    default: "public",
  },
}, {
  timestamps: true,
});

export default mongoose.models.Update || mongoose.model('Update', UpdateSchema);
