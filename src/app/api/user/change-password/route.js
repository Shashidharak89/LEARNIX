import { protectAcademic } from "@/lib/academic-access";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import bcrypt from "bcryptjs";
import { revokeAllUserSessions } from "@/lib/authSessions";

const handlePut = async (req, _context, caller) => {
  try {
    await connectDB();
    const { usn, oldPassword, newPassword } = await req.json();

    if (!usn || !oldPassword || !newPassword) {
      return NextResponse.json(
        { error: "USN, old password, and new password are required" },
        { status: 400 }
      );
    }

    if (String(usn).toUpperCase() !== String(caller.usn).toUpperCase()) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
    const user = await User.findById(caller._id);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // If user has no password set yet
    if (!user.password) {
      return NextResponse.json(
        { error: "Password not set yet for this user" },
        { status: 400 }
      );
    }

    // Verify old password with bcrypt
    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) {
      return NextResponse.json(
        { error: "Incorrect old password" },
        { status: 401 }
      );
    }

    // Hash the new password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    // Update password
    await revokeAllUserSessions(user._id, "password-changed");
    user.password = hashedPassword;
    await user.save();

    return NextResponse.json({
      message: "Password updated successfully",
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Failed to update password", details: err.message },
      { status: 500 }
    );
  }
};

export const PUT = protectAcademic(handlePut, { write: true });
