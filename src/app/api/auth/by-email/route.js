import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import User from "@/models/User";

export async function POST(req) {
  try {
    const body = await req.json();
    const email = (body?.email || "").trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    await connectDB();
    const user = await User.findOne({ email });
    if (!user) {
      return NextResponse.json({ exists: false }, { status: 200 });
    }

    return NextResponse.json({
        exists: true,
        user: {
          _id: user._id,
          name: user.name,
          usn: user.usn,
          email: user.email,
          profileimg: user.profileimg,
          role: user.role,
          plan: user.plan || "basic",
          balance: user.balance || 0,
          createdAt: user.createdAt
        },
      }, { status: 200 });
  } catch (error) {
    console.error("POST /api/auth/by-email error:", error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
