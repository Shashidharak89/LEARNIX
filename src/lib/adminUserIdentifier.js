import mongoose from "mongoose";

export function adminUserIdentifierFilter(identifier) {
  const value = String(identifier || "").trim();
  if (mongoose.Types.ObjectId.isValid(value)) {
    return { $or: [{ _id: new mongoose.Types.ObjectId(value) }, { usn: value.toUpperCase() }] };
  }
  return { usn: value.toUpperCase() };
}
