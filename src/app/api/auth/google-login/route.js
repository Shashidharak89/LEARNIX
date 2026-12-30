import { NextResponse } from "next/server";
import { OAuth2Client } from "google-auth-library";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { attachRefreshCookie, createLoginSession, isNativeAuthRequest, loginResponseBody } from "@/lib/authSessions";

const GOOGLE_CLIENT_ID = process.env.CLIENT_ID || process.env.GOOGLE_CLIENT_ID;
const googleClient = GOOGLE_CLIENT_ID ? new OAuth2Client(GOOGLE_CLIENT_ID) : null;

export async function POST(req) {
  try {
    if (!GOOGLE_CLIENT_ID || !googleClient) {
      return NextResponse.json({ error: "Google auth is not configured on server." }, { status: 500 });
    }

    const body = await req.json().catch(() => ({}));
    const credential = String(body?.credential || "").trim();
    if (!credential) {
      return NextResponse.json({ error: "Google credential is required." }, { status: 400 });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    const email = String(payload?.email || "").trim().toLowerCase();
    const emailVerified = Boolean(payload?.email_verified);

    if (!email || !emailVerified) {
      return NextResponse.json({ error: "Google account email is missing or not verified." }, { status: 400 });
    }

    await connectDB();

    let user = await User.findOne({ email });
    let created = false;

    if (!user) {
      const usn = String(body?.usn || "").trim().toUpperCase();
      if (!usn) {
        return NextResponse.json({
          signupRequired: true,
          message: "Enter your registered number or USN to create your Learnix account.",
          profile: {
            name: String(payload?.name || "Learnix User").trim() || "Learnix User",
            email,
            profileimg: String(payload?.picture || "").trim(),
          },
        });
      }

      if (usn.length > 40 || !/^[A-Z0-9/-]+$/.test(usn)) {
        return NextResponse.json(
          { error: "Enter a valid registered number or USN using letters, numbers, / or -." },
          { status: 400 }
        );
      }

      const existingUsn = await User.findOne({ usn }).lean();
      if (existingUsn) {
        return NextResponse.json(
          { error: "This registered number or USN is already in use. Please sign in to that account or check the number." },
          { status: 409 }
        );
      }

      const generatedPassword = await bcrypt.hash(randomBytes(32).toString("hex"), 10);
      user = new User({
        name: String(payload?.name || "Learnix User").trim() || "Learnix User",
        usn,
        email,
        password: generatedPassword,
        profileimg: String(payload?.picture || "").trim() || undefined,
        role: "user",
        plan: "basic",
        lastLoginAt: new Date(),
      });
      try {
        await user.save();
        created = true;
      } catch (error) {
        if (error?.code !== 11000) throw error;
        const emailOwner = await User.findOne({ email });
        if (emailOwner) user = emailOwner;
        else {
          return NextResponse.json(
            { error: "This registered number or USN is already in use. Please check the number and try again." },
            { status: 409 }
          );
        }
      }
    }

    if (!user) throw new Error("Could not create a Learnix account for this Google user.");

    if (!user.role) {
      user.role = "user";
    }
    if (!user.plan) {
      user.plan = "basic";
    }

    user.lastLoginAt = new Date();
    await user.save();

    const session = await createLoginSession(user._id, req, { ...body, __serverActivityType: created ? "signup" : "login" });

    const response = NextResponse.json(loginResponseBody(session, {
      message: created
        ? `Your Learnix account is ready. Your Learnix ID is ${user.usn}.`
        : "Logged in with Google successfully.",
      user: {
        name: user.name,
        usn: user.usn,
        profileimg: user.profileimg,
        role: user.role,
        plan: user.plan,
        balance: user.balance || 0,
        email: user.email,
      },
    }, isNativeAuthRequest(req, body)));
    return attachRefreshCookie(response, session.refreshToken, session.refreshExpiresAt, session.token);
  } catch (error) {
    console.error("POST /api/auth/google-login error:", error);
    return NextResponse.json({ error: "Google login failed." }, { status: 500 });
  }
}
