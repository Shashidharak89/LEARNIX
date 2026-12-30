// api/auth/route.js
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import bcrypt from "bcryptjs";
import { attachRefreshCookie, createLoginSession, isNativeAuthRequest, loginResponseBody } from "@/lib/authSessions";

const DEFAULT_PROFILE_IMG =
  "https://res.cloudinary.com/dihocserl/image/upload/v1758109403/profile-blue-icon_w3vbnt.webp";

const respondWithSession = async (req, user, fields, status = 200, body = {}, requestBody = {}, activityType = "login") => {
  const session = await createLoginSession(user._id, req, { ...requestBody, __serverActivityType: activityType });
  const response = NextResponse.json(loginResponseBody(session, { ...body, ...fields }, isNativeAuthRequest(req, requestBody)), { status });
  return attachRefreshCookie(response, session.refreshToken, session.refreshExpiresAt, session.token);
};

export async function POST(req) {
  try {
    await connectDB();
    const body = await req.json();
    const { name, usn: identifier, password } = body;

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "USN and password are required" },
        { status: 400 }
      );
    }

    const loginIdentifier = String(identifier).trim();
    const isEmail = loginIdentifier.includes("@");
    const usnUpper = loginIdentifier.toUpperCase();
    let user;
    if (isEmail) {
      user = await User.findOne({ email: loginIdentifier.toLowerCase() });
    } else {
      user = await User.findOne({ usn: usnUpper });
    }

    if (user) {
      if (!user.password) {
        // First time password setup
        const hashedPassword = await bcrypt.hash(password, 10);
        user.password = hashedPassword;
        if (!user.profileimg) {
          user.profileimg = DEFAULT_PROFILE_IMG; // ensure it exists
        }
        if (!user.role) user.role = "user";
        if (!user.plan) user.plan = "basic";

        await user.save();
        return await respondWithSession(req, user, { user: { _id: user._id, name: user.name, usn: user.usn, email: user.email, profileimg: user.profileimg, role: user.role, plan: user.plan, balance: user.balance || 0, createdAt: user.createdAt } }, 200, { message: "Password set successfully. You are now logged in." }, body, "signup");
      } else {
        // Login with existing password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
          return NextResponse.json({ error: "Invalid password" }, { status: 401 });
        }

        // Backfill role for old accounts that have none
        if (!user.role) user.role = "user";
        if (!user.plan) user.plan = "basic";

        await user.save();
        return await respondWithSession(req, user, { user: { _id: user._id, name: user.name, usn: user.usn, email: user.email, profileimg: user.profileimg, role: user.role, plan: user.plan, balance: user.balance || 0, createdAt: user.createdAt } }, 200, { message: "Logged in successfully" }, body);
      }
    } else {
      if (isEmail) {
        return NextResponse.json({ error: "Account not found for this email. Please use your USN to sign up." }, { status: 404 });
      }

      // Create new account with password
      const hashedPassword = await bcrypt.hash(password, 10);
      const newUser = new User({
        name,
        usn: usnUpper,
        password: hashedPassword,
        profileimg: DEFAULT_PROFILE_IMG, // explicitly set
        role: "user",
        plan: "basic",
      });

      await newUser.save();
      return await respondWithSession(req, newUser, { user: { _id: newUser._id, name: newUser.name, usn: newUser.usn, email: newUser.email, profileimg: newUser.profileimg, role: newUser.role, plan: newUser.plan, balance: newUser.balance || 0, createdAt: newUser.createdAt } }, 201, { message: "Account created" }, body, "signup");
    }
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
