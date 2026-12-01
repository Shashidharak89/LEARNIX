import mongoose from "mongoose";

const schema = new mongoose.Schema({
  orderId: { type: String, required: true, unique: true },
  receipt: String,
  checkoutTokenHash: { type: String, required: true, select: false },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  name: String,
  email: String,
  amount: { type: Number, required: true },
  currency: String,
  status: String,
  checkoutStatus: String,
  paymentId: String,
  paymentMethod: String,
  paymentCreatedAt: Date,
  verifiedAt: Date,
  emailStatus: String,
}, { timestamps: true });

export default mongoose.models.Contribution || mongoose.model("Contribution", schema);
