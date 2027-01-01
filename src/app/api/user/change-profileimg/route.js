import { protectAcademic } from "@/lib/academic-access";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import cloudinary from "@/lib/cloudinary";

const handlePut = async (req, _context, caller) => {
  try {
    await connectDB();

    const formData = await req.formData();
    const usn = formData.get("usn");
    const file = formData.get("file"); // file uploaded from frontend

    if (!usn) {
      return NextResponse.json({ error: "USN is required" }, { status: 400 });
    }

    if (String(usn).toUpperCase() !== String(caller.usn).toUpperCase()) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
    const user = await User.findById(caller._id);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    let uploadedUrl = user.profileimg; // keep old/default if no new file

    if (file && file.name) {
      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);

      // upload to cloudinary using stream
      const uploadRes = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: "learnix-profiles", resource_type: "image" },
          (err, result) => {
            if (err) reject(err);
            else resolve(result);
          }
        );
        stream.end(buffer);
      });

      uploadedUrl = uploadRes.secure_url;
    }

    // save the updated profile image
    user.profileimg = uploadedUrl;
    await user.save();

    return NextResponse.json({
      message: "Profile image updated successfully",
      user: {
        usn: user.usn,
        profileimg: user.profileimg,
      },
    });
  } catch (err) {
    console.error("Profile image update failed:", err);
    return NextResponse.json(
      { error: "Failed to update profile image", details: err.message },
      { status: 500 }
    );
  }
};

export const PUT = protectAcademic(handlePut, { write: true });
