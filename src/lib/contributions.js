import { createHash, randomBytes, randomUUID } from "node:crypto";
import nodemailer from "nodemailer";
import { connectDB } from "@/lib/db";
import { resolveAuthenticatedUser } from "@/lib/authUser";
import Contribution from "@/models/Contribution";

const hashToken = (token) => createHash("sha256").update(token).digest("hex");
const json = (body, status = 200) => Response.json(body, {
  status, headers: { "Cache-Control": "no-store" },
});

export async function createContribution(req, amount, gateway) {
  await connectDB();
  const auth = await resolveAuthenticatedUser(req, { withMeta: true });
  if (auth.tokenInvalid) return json({ error: "Please refresh your session and try again." }, 401);
  const user = auth.user;
  const token = randomBytes(32).toString("hex");
  const receipt = `lx_${randomUUID()}`;

  let order;
  try {
    order = await gateway.orders.create({
      amount, currency: "INR", receipt, notes: { purpose: "learnix_contribution" },
    });
  } catch (error) {
    if (Number(error?.statusCode) === 400) {
      return json({ error: "Razorpay could not accept this amount. Please try another amount." }, 400);
    }
    throw error;
  }

  await Contribution.create({
    orderId: order.id, receipt, checkoutTokenHash: hashToken(token),
    userId: user?._id || null, name: user?.name || "Anonymous", email: user?.email || null,
    amount: order.amount, currency: order.currency, status: "created", checkoutStatus: "open",
    emailStatus: user?.email ? "pending" : "not_applicable",
  });
  return json({
    order_id: order.id, amount: order.amount, currency: order.currency,
    checkoutToken: token, keyId: process.env.RAZORPAY_KEY_ID,
  });
}

async function sendThankYou(record) {
  if (!record?.email) return;
  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user: process.env.EMAIL_ID, pass: process.env.EMAIL_KEY },
    });
    await transporter.sendMail({
      from: process.env.EMAIL_ID,
      to: record.email,
      subject: "Thank you for supporting Learnix",
      text: `Hi ${record.name},\n\nThank you for contributing ₹${(record.amount / 100).toFixed(2)} to Learnix. Every contribution matters. Thank you for being part of Learnix.\n\nPayment reference: ${record.paymentId}\n\nLearnix`,
    });
    await Contribution.updateOne({ _id: record._id }, { emailStatus: "sent" });
  } catch {
    await Contribution.updateOne({ _id: record._id }, { emailStatus: "failed" });
  }
}

export async function verifyContribution(body, gateway) {
  if (typeof body.razorpay_order_id !== "string" || !/^order_[a-zA-Z0-9]+$/.test(body.razorpay_order_id)) {
    return json({ error: "Invalid contribution order." }, 400);
  }
  if (typeof body.checkoutToken !== "string" || !/^[a-f0-9]{64}$/.test(body.checkoutToken)) {
    return json({ error: "Invalid contribution session." }, 400);
  }
  await connectDB();
  const record = await Contribution.findOne({
    orderId: body.razorpay_order_id, checkoutTokenHash: hashToken(body.checkoutToken),
  }).lean();
  if (!record) return json({ error: "Contribution order not found." }, 404);

  if (["cancelled", "failed"].includes(body.checkoutEvent)) {
    await Contribution.updateOne(
      { _id: record._id, status: "created" },
      { checkoutStatus: body.checkoutEvent },
    );
    return json({ success: true });
  }

  let payment = await gateway.payments.fetch(body.razorpay_payment_id);
  if (payment.order_id !== record.orderId || payment.amount !== record.amount || payment.currency !== record.currency) {
    return json({ error: "Payment does not match the contribution order." }, 400);
  }
  if (payment.status === "authorized") {
    try {
      payment = await gateway.payments.capture(payment.id, record.amount, record.currency);
    } catch {
      payment = await gateway.payments.fetch(payment.id);
    }
  }
  if (payment.status !== "captured") {
    await Contribution.updateOne({ _id: record._id, status: { $ne: "captured" } }, {
      status: payment.status, paymentId: payment.id,
    });
    return json({ error: "Payment is not confirmed yet. You can retry verification." }, 409);
  }

  const completed = await Contribution.findOneAndUpdate(
    { _id: record._id, status: { $ne: "captured" } },
    {
      status: "captured", checkoutStatus: "completed", paymentId: payment.id,
      paymentMethod: payment.method, paymentCreatedAt: new Date(payment.created_at * 1000),
      verifiedAt: new Date(),
    },
    { new: true },
  );
  await sendThankYou(completed).catch((error) => {
    console.error("Could not store contribution email status:", error.message);
  });
  return json({ success: true, amount: record.amount, payment_id: payment.id });
}
