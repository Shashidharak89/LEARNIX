import mongoose from "mongoose";

export const uploadRightsSchema = new mongoose.Schema({
  confirmed: Boolean,
  source: String,
  basis: String,
  declaredAt: Date,
  fileUrls: [String],
}, { _id: false });
