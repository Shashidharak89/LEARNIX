import { protectAcademic } from "@/lib/academic-access";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import User from "@/models/User";

const handlePut = async (req, _context, caller) => {
  try {
    await connectDB();
    const { usn, newName } = await req.json();

    if (!usn || !newName) {
      return NextResponse.json(
        { error: "USN and new name are required" },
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

    user.name = newName;
    await user.save();

    return NextResponse.json({
      message: "Name updated successfully",
      user: { usn: user.usn, name: user.name },
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Failed to update name", details: err.message },
      { status: 500 }
    );
  }
};

export const PUT = protectAcademic(handlePut, { write: true });
