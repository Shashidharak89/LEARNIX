import { fromOwnedUpdateFolder } from "@/lib/academic-access.mjs";
import { protectAcademic } from "@/lib/academic-access";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import cloudinary from "@/lib/cloudinary";

const handlePost = async (req, _context, caller) => {
  try {
    await connectDB();

    const formData = await req.formData();
    const file = formData.get("file");
    const userId = caller._id;

    if (!file) return NextResponse.json({ error: "File is required" }, { status: 400 });

    const filename = file.name || `upload-${Date.now()}`;
    const sanitizedName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const folder = userId ? `updates/${userId}` : `updates`;

    const uploadResult = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: "auto",  // handles images, videos, PDFs, raw files — everything
          public_id: `${Date.now()}_${sanitizedName}`,
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );
      stream.end(buffer);
    });

    return NextResponse.json({
      file: {
        url: uploadResult.secure_url,
        publicId: uploadResult.public_id,
        name: file.name || sanitizedName,
        resourceType: uploadResult.resource_type,
      }
    }, { status: 201 });

  } catch (err) {
    console.error('POST /api/updates/upload error:', err);
    return NextResponse.json({ error: 'Upload failed: ' + (err.message || err) }, { status: 500 });
  }
};

const handleDelete = async (req, _context, caller) => {
  try {
    let publicId = "";
    let resourceType = "";

    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const body = await req.json().catch(() => ({}));
      publicId = body?.publicId;
      resourceType = body?.resourceType;
    }

    if (!publicId) {
      const { searchParams } = new URL(req.url);
      publicId = searchParams.get("publicId");
      resourceType = searchParams.get("resourceType");
    }

    if (!publicId) {
      return NextResponse.json({ error: "publicId is required" }, { status: 400 });
    }

    const { destroyCloudinaryFile } = await import("@/lib/cloudinaryDelete");
    if (!fromOwnedUpdateFolder(publicId, caller._id)) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }
    const result = await destroyCloudinaryFile(publicId, resourceType);

    return NextResponse.json({
      message: "File deleted from Cloudinary successfully",
      publicId,
      result: result.result || "ok"
    }, { status: 200 });
  } catch (err) {
    console.error("DELETE /api/updates/upload error:", err);
    return NextResponse.json({ error: "Failed to delete file from Cloudinary: " + (err.message || err) }, { status: 500 });
  }
};

export const POST = protectAcademic(handlePost, { write: true });
export const DELETE = protectAcademic(handleDelete, { write: true });
