import mongoose from "mongoose";

const UserLoginInfoSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  sessionId: { type: String, required: true, unique: true },
  accessTokenHash: { type: String, select: false },
  refreshTokenHash: { type: String, required: true, unique: true, select: false },
  deviceId: { type: String, required: true },
  clientType: { type: String, enum: ["web", "native"] },
  deviceType: { type: String, default: "web" },
  browser: { type: String, default: "unknown" },
  os: { type: String, default: "unknown" },
  ipAddress: { type: String, default: "unknown" },
  loginAt: { type: Date, required: true, default: Date.now },
  tokenGeneratedAt: { type: Date, required: true, default: Date.now },
  expiresAt: { type: Date, required: true },
  lastActiveAt: { type: Date, required: true, default: Date.now },
  status: { type: String, enum: ["active", "revoked", "expired"], default: "active", index: true },
  revokedAt: { type: Date, default: null },
  revokeReason: { type: String, default: null },
}, { timestamps: true });

UserLoginInfoSchema.index({ userId: 1, status: 1, loginAt: 1 });
UserLoginInfoSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.UserLoginInfo || mongoose.model("UserLoginInfo", UserLoginInfoSchema);
