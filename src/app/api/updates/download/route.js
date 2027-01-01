/* global AbortSignal */
import { protectAcademic } from "@/lib/academic-access";
import Update from "@/models/Update";
import { NextResponse } from "next/server";

async function handleGet(req, _context, caller) {
  try {
    const url = new URL(req.url);
    const fileUrl = url.searchParams.get("url");
    const nameParam = url.searchParams.get("name");
    const titleParam = url.searchParams.get("title");

    if (!fileUrl) {
      return NextResponse.json({ error: "Missing url parameter" }, { status: 400 });
    }

    if (!URL.canParse(fileUrl) || new URL(fileUrl).origin !== "https://res.cloudinary.com") {
      return NextResponse.json({ error: "Unsupported attachment host." }, { status: 403 });
    }
    const updateId = url.searchParams.get("updateId");
    const matches = { "files.url": fileUrl };
    if (updateId) matches._id = updateId;
    const allowed = await Update.exists({
      ...matches,
      $or: [
        { visibility: "public" }, { visibility: "unlisted" },
        { visibility: { $exists: false } }, { userId: caller._id },
        ...(["admin", "superadmin"].includes(caller.role) ? [{ visibility: "private" }] : []),
      ],
    });
    if (!allowed) return NextResponse.json({ error: "Access denied." }, { status: 403 });

    // Strip fl_attachment if present so remote server delivers clean raw file
    const cleanFetchUrl = fileUrl
      .replace("/upload/fl_attachment/", "/upload/")
      .replace(/\/upload\/fl_attachment:[^/]+\//, "/upload/");

    const resp = await fetch(cleanFetchUrl, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10000) });
    if (!resp.ok) {
      return NextResponse.json(
        { error: `Failed to fetch file from remote source: HTTP ${resp.status}` },
        { status: 502 }
      );
    }

    const contentType = resp.headers.get("content-type") || "application/pdf";

    // Derive filename
    let filename = (nameParam || "").trim();
    const isGeneric =
      !filename ||
      /^blob(\.pdf)?$/i.test(filename) ||
      /^\d+[-_]blob(\.pdf)?$/i.test(filename);

    if (isGeneric) {
      if (titleParam && titleParam.trim()) {
        filename = titleParam.trim();
      } else {
        const fromUrl = cleanFetchUrl.split("?")[0].split("#")[0].split("/").pop();
        if (fromUrl && !/^blob(\.pdf)?$/i.test(fromUrl) && !/^\d+[-_]blob(\.pdf)?$/i.test(fromUrl)) {
          filename = fromUrl;
        } else {
          filename = "document";
        }
      }
    }

    // Ensure PDF extension
    if (!filename.toLowerCase().endsWith(".pdf")) {
      filename += ".pdf";
    }

    // Sanitize for HTTP headers
    const cleanName = filename.replace(/["\r\n]/g, "").trim();
    const safeAsciiFilename = cleanName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const encodedFilename = encodeURIComponent(cleanName);

    const headers = {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${safeAsciiFilename}"; filename*=UTF-8''${encodedFilename}`,
    };

    const contentLength = resp.headers.get("content-length");
    if (contentLength) {
      headers["Content-Length"] = contentLength;
    }

    return new NextResponse(resp.body, {
      status: 200,
      headers,
    });
  } catch (err) {
    console.error("GET /api/updates/download error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

export const GET = protectAcademic(handleGet);
