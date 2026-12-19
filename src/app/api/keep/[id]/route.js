import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { resolveAuthenticatedUser } from "@/lib/authUser";
import { deleteKeepItem, getKeepItem, updateKeepItem } from "@/lib/keep";
import { keepContentError, keepWebUrl } from "@/lib/keepFields";
import { normalizeKeepFile, ownsKeepFile, removeKeepFile } from "@/lib/keepFile";
import cloudinary from "@/lib/cloudinary";

export const dynamic = "force-dynamic";

const errorResponse = (error, status) => NextResponse.json({ error }, { status });
const notFound = () => errorResponse("Keep item not found.", 404);

async function context(req, params) {
  await connectDB();
  const auth = await resolveAuthenticatedUser(req, { withMeta: true });
  if (!auth?.user) return { error: errorResponse("Please sign in to access Keep.", 401) };
  const { id: itemId } = await params;
  if (!/^keep#[a-f0-9-]{36}$/i.test(itemId)) return { error: notFound() };
  return { userId: String(auth.user._id || auth.user.id || auth.user.usn), itemId };
}

export async function PATCH(req, { params }) {
  try {
    const { error, userId, itemId } = await context(req, params);
    if (error) return error;
    const body = await req.json().catch(() => null);
    let changes;
    if (typeof body?.content === "string" && Array.isArray(body?.links) && Array.isArray(body?.files)) {
      const links = body.links.map((link) => keepWebUrl(typeof link === "string" ? link : link?.url)?.href).filter(Boolean);
      if (links.length !== body.links.length) return errorResponse("Enter a valid HTTP or HTTPS link for each link.", 400);
      const files = body.files.map((file) => normalizeKeepFile(userId, file)).filter(Boolean);
      if (files.length !== body.files.length) return errorResponse("Choose a valid file to upload.", 400);
      const validation = keepContentError({ ...body, links, files });
      if (validation) return errorResponse(validation, 400);
      changes = { title: body.title, content: body.content, links, files };
    } else if (body?.type && "content" in body) {
      const url = body.type === "link" ? keepWebUrl(body.url)?.href : "";
      const file = body.type === "file" && body.file ? normalizeKeepFile(userId, body.file) : null;
      if (body.type === "link" && !url) return errorResponse("Enter a valid HTTP or HTTPS link.", 400);
      if (body.type === "file" && body.file && !file) return errorResponse("Choose a valid file to upload.", 400);
      changes = {
        title: body.title, content: body.content,
        links: url ? [url] : [], files: file ? [file] : [],
      };
      const validation = keepContentError({ ...body, links: changes.links, files: changes.files });
      if (validation) return errorResponse(validation, 400);
    } else if (typeof body?.pinned === "boolean") {
      changes = { pinned: body.pinned };
    } else {
      return errorResponse("No valid changes were provided.", 400);
    }

    const { previous, item } = await updateKeepItem(userId, itemId, changes);
    if (Array.isArray(changes.files)) {
      const retained = new Set(item.files.map((file) => file.publicId));
      await Promise.all((previous.files || (previous.file ? [previous.file] : []))
        .filter((file) => !retained.has(file.publicId)).map((file) => removeKeepFile(userId, file)));
    }
    return NextResponse.json({ success: true, item });
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") return notFound();
    console.error("Could not update Keep item:", error.message);
    return errorResponse("Could not update this item.", 500);
  }
}

export async function DELETE(req, { params }) {
  try {
    const { error, userId, itemId } = await context(req, params);
    if (error) return error;
    const item = await deleteKeepItem(userId, itemId);
    await Promise.all((item.files || (item.file ? [item.file] : [])).map((file) => removeKeepFile(userId, file)));
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") return notFound();
    console.error("Could not delete Keep item:", error.message);
    return errorResponse("Could not delete this item.", 500);
  }
}

export async function GET(req, { params }) {
  try {
    const { error, userId, itemId } = await context(req, params);
    if (error) return error;
    const item = await getKeepItem(userId, itemId);
    if (!item) return notFound();
    if (new URL(req.url).searchParams.get("view") === "1") {
      return NextResponse.json({ item }, { headers: { "Cache-Control": "private, no-store" } });
    }
    const files = item.files || (item.file ? [item.file] : []);
    const params = new URL(req.url).searchParams;
    const index = Number(params.get("file") || 0);
    const file = Number.isSafeInteger(index) && index >= 0 ? files[index] : null;
    if (!ownsKeepFile(userId, file)) return errorResponse("File not found.", 404);
    if (params.get("signed") === "1") {
      const url = cloudinary.utils.private_download_url(file.publicId, "", {
        resource_type: "raw", type: "authenticated", attachment: false,
        expires_at: Math.floor(Date.now() / 1000) + 900,
      });
      return NextResponse.json({ url }, { headers: { "Cache-Control": "private, no-store" } });
    }
    const preview = params.get("preview") === "1";
    const safePreviewType = /^(image\/(jpeg|png|gif|webp|svg\+xml|bmp|avif|tiff?)|application\/pdf|text\/(plain|markdown|csv))$/i;
    const mimeType = preview && safePreviewType.test(file.mimeType || "") ? file.mimeType : "application/octet-stream";

    // Raw Cloudinary public IDs already include the original extension.
    const signedUrl = cloudinary.utils.private_download_url(file.publicId, "", {
      resource_type: "raw", type: "authenticated", attachment: !preview,
      expires_at: Math.floor(Date.now() / 1000) + 60,
    });
    const upstream = await fetch(signedUrl, { cache: "no-store" });
    if (!upstream.ok || !upstream.body) return errorResponse("Could not retrieve this file.", 502);
    const originalName = typeof file.name === "string" && file.name ? file.name : "saved-file";
    const filename = encodeURIComponent(originalName.toWellFormed())
      .replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16)}`);
    return new Response(upstream.body, {
      headers: {
        "Content-Type": mimeType,
        "Content-Disposition": `${preview ? "inline" : "attachment"}; filename*=UTF-8''${filename}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Could not read Keep item:", error.message);
    return errorResponse("Could not open this item.", 500);
  }
}
