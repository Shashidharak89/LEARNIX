import { uploadRightsSchema } from "./uploadRightsFields.js";
import mongoose from "mongoose";

const SMFilesSchema = new mongoose.Schema({
  rightsDeclaration: { type: uploadRightsSchema, select: false },
    name: { type: String, required: false },
    fileurl: { type: String, required: true },
    sub: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "SMSubject",
        required: true
    },
    type: {
        type: String,
        enum: ["default", "external"],
        default: "default"
    },
    keywords: { type: [String], default: [] }
}, { timestamps: true, strictPopulate: false });

export default mongoose.models.SMFiles || mongoose.model("SMFiles", SMFilesSchema);
