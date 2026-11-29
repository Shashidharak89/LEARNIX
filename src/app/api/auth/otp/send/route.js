import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import Verification from "@/models/Verification";
import User from "@/models/User";
import nodemailer from "nodemailer";
import bcrypt from "bcryptjs";

export async function POST(req) {
  try {
    const body = await req.json();
    const email = body?.email;
    
    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    const emailTrimmed = email.trim().toLowerCase();

    await connectDB();

    // Limit OTP resend requests: Delete old OTPs for the same email
    await Verification.deleteMany({ email: emailTrimmed });

    // Find if user exists to attach userId (optional, but good for tracking)
    const user = await User.findOne({ email: emailTrimmed });
    if (!user) {
      return NextResponse.json({ error: "No account found with this email. Please sign up." }, { status: 404 });
    }
    const userId = user._id;

    // Generate 6-digit numeric OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    
    // Hash OTP before storing
    const hashedOtp = await bcrypt.hash(otp, 10);

    // Save to DB
    await Verification.create({
      email: emailTrimmed,
      userId,
      otp: hashedOtp,
      createdAt: new Date()
    });

    // Send email using Nodemailer
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_ID,
        pass: process.env.EMAIL_KEY,
      },
    });

    const mailOptions = {
      from: process.env.EMAIL_ID,
      to: emailTrimmed,
      subject: "Your Learnix sign-in code",
      text: [
        "LEARNIX · SIGN-IN CODE",
        "",
        "Your one-time code",
        otp,
        "",
        "Select and copy this 6-digit code, then paste it on the Learnix verification screen.",
        "This code expires in 30 minutes. Never share it with anyone.",
        "",
        "Learnix brings your study materials, shared resources, and learning tools together in one place.",
        "If you did not request this code, you can safely ignore this email.",
        "",
        "The Learnix Team",
      ].join("\n"),
      html: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Your Learnix sign-in code</title>
  </head>
  <body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;color:#0f172a;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">Your Learnix sign-in code is ready. It expires in 30 minutes.</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f1f5f9;padding:32px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
          <tr><td align="center" style="padding:4px 0 20px;">
            <span style="display:inline-block;width:34px;height:34px;line-height:34px;margin-right:8px;border-radius:11px;background:#0284c7;color:#fff;font-size:18px;font-weight:800;text-align:center;vertical-align:middle;">L</span>
            <span style="color:#0f172a;font-size:20px;font-weight:750;letter-spacing:-.4px;vertical-align:middle;">Learnix</span>
          </td></tr>
          <tr><td style="padding:32px 34px 28px;border:1px solid #e2e8f0;border-radius:22px;background:#ffffff;box-shadow:0 12px 36px rgba(15,23,42,.07);">
            <p style="margin:0 0 9px;color:#0369a1;font-size:11px;font-weight:750;letter-spacing:1.1px;text-align:center;">SECURE EMAIL SIGN-IN</p>
            <h1 style="margin:0;color:#0f172a;font-size:25px;line-height:1.3;font-weight:750;letter-spacing:-.5px;text-align:center;">Your sign-in code</h1>
            <p style="margin:10px 0 23px;color:#475569;font-size:14px;line-height:1.6;text-align:center;">Use this one-time code to securely sign in to your Learnix account.</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr><td align="center" style="padding:19px 12px 17px;border:1px solid #bae6fd;border-radius:16px;background:#f0f9ff;">
                <p style="margin:0 0 7px;color:#0369a1;font-size:10px;font-weight:750;letter-spacing:1.2px;">COPY THIS CODE</p>
                <div style="color:#0f172a;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:34px;font-weight:750;letter-spacing:8px;line-height:1.35;-webkit-user-select:all;user-select:all;">${otp}</div>
                <p style="margin:8px 0 0;color:#475569;font-size:11px;">Tap and hold the code to select and copy it.</p>
              </td></tr>
            </table>
            <p style="margin:18px 0 0;color:#475569;font-size:13px;line-height:1.6;text-align:center;">Paste the code on the Learnix verification screen. It expires in <strong style="color:#0f172a;">30 minutes</strong>.</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;">
              <tr><td style="padding:13px 14px;border:1px solid #fef08a;border-radius:13px;background:#fefce8;color:#713f12;font-size:12px;line-height:1.55;">
                <strong style="color:#713f12;">Keep your account safe.</strong> Learnix will never ask you to share this code. If you did not request it, ignore this email.
              </td></tr>
            </table>
            <p style="margin:21px 0 0;color:#64748b;font-size:12px;line-height:1.6;text-align:center;">Learnix keeps your study materials, shared resources, and learning tools together in one place.</p>
          </td></tr>
          <tr><td align="center" style="padding:17px 12px 0;color:#94a3b8;font-size:11px;line-height:1.5;">A secure sign-in message from the Learnix team.</td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`,
    };

    await transporter.sendMail(mailOptions);

    return NextResponse.json({ message: "OTP sent successfully" }, { status: 200 });
  } catch (error) {
    console.error("Send OTP error:", error);
    return NextResponse.json({ error: "Failed to send OTP" }, { status: 500 });
  }
}
