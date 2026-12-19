import mongoose from "mongoose";

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  usn: { type: String, required: true, unique: true },
  email: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
  firebaseUid: { type: String, unique: true, sparse: true },
  password: { type: String },
  role: { type: String, enum: ["user", "admin", "superadmin"], default: "user" },
  plan: { type: String, default: "basic" },
  profileimg: {
    type: String,
    default: "https://res.cloudinary.com/dihocserl/image/upload/v1758109403/profile-blue-icon_w3vbnt.webp"
  },
  lastLoginAt: { type: Date, default: null, index: true },
  lastStreakAt: { type: Date, default: null },
  streaks: { type: Number, default: 0 },
  highestStreak: { type: Number, default: 0 },
  balance: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

// Stable, index-backed keyset ordering for the admin user directory.
UserSchema.index({ createdAt: -1, _id: -1 });
UserSchema.index({ lastLoginAt: -1, createdAt: -1, _id: -1 });

export default mongoose.models.User || mongoose.model("User", UserSchema);
