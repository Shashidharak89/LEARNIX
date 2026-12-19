import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { resolveAuthenticatedUser } from "@/lib/authUser";
import { createKeepItem, listKeepItems } from "@/lib/keep";

import { keepContentError, keepWebUrl } from "@/lib/keepFields";
import { normalizeKeepFile } from "@/lib/keepFile";

export const dynamic = "force-dynamic";

async function getUser(req) {
  await connectDB();
  const auth = await resolveAuthenticatedUser(req, { withMeta: true });
  return auth?.user || null;
}

export async function GET(req) {
  try {
    const user = await getUser(req);
    if (!user) return NextResponse.json({ error: "Please sign in to access Keep." }, { status: 401 });
    const params = new URL(req.url).searchParams;
    const result = await listKeepItems(String(user._id || user.id || user.usn), {
      page: params.get("page"), size: params.get("size"), search: params.get("search") || "",
    });
    return NextResponse.json({ success: true, ...result }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("GET /api/keep error:", error);
    return NextResponse.json({ error: "Could not load your Keep items." }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const user = await getUser(req);
    if (!user) return NextResponse.json({ error: "Please sign in to access Keep." }, { status: 401 });
    const body = await req.json().catch(() => null);
    const userId = String(user._id || user.id || user.usn);
    const links = Array.isArray(body?.links) ? body.links.map((link) => keepWebUrl(typeof link === "string" ? link : link?.url)?.href).filter(Boolean) : [];
    if (Array.isArray(body?.links) && links.length !== body.links.length) {
      return NextResponse.json({ error: "Enter a valid HTTP or HTTPS link for each link." }, { status: 400 });
    }
    const files = Array.isArray(body?.files) ? body.files.map((file) => normalizeKeepFile(userId, file)) : [];
    if (Array.isArray(body?.files) && files.some((file) => !file)) {
      return NextResponse.json({ error: "Choose a valid file to upload." }, { status: 400 });
    }
    const legacyUrl = body?.type === "link" ? keepWebUrl(body.url)?.href : "";
    const legacyFile = body?.type === "file" ? normalizeKeepFile(userId, body.file) : null;
    const error = keepContentError({ ...body, links, files, url: legacyUrl, file: legacyFile });
    if (error) return NextResponse.json({ error }, { status: 400 });
    const item = await createKeepItem(userId, {
      ...body,
      content: body?.type === "text" || body?.type === "link" || body?.type === "file" ? body.content : body?.content,
      links: [...(legacyUrl ? [legacyUrl] : []), ...links],
      files: [...(legacyFile ? [legacyFile] : []), ...files],
    });
    return NextResponse.json({ success: true, item }, { status: 201 });
  } catch (error) {
    console.error("POST /api/keep error:", error);
    return NextResponse.json({ error: "Could not save this item." }, { status: 500 });
  }
}
