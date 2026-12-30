/* global AbortSignal, Headers */
import { NextResponse } from "next/server";
import { crawlerContext } from "@/lib/resource-crawlers.mjs";
import { loadCrawlerMedia } from "@/lib/resource-detail";
import { noResourceCache, resourceIdPattern } from "@/lib/resource-policy.mjs";

export const dynamic = "force-dynamic";
const maximumBytes = 20 * 1024 * 1024;
const allowedHosts = new Set(["res.cloudinary.com", "raw.github.com", "raw.githubusercontent.com"]);

function response(status, body = "") {
  return new NextResponse(body, {
    status,
    headers: {
      "Cache-Control": noResourceCache,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}

async function readBoundedBody(source) {
  const reader = source?.getReader();
  if (!reader) throw new Error("No media body");
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maximumBytes) {
        await reader.cancel();
        throw new Error("Media exceeds the size limit");
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, length);
}

async function fetchAuthorized(source) {
  if (typeof source === "string" && source.startsWith("data:application/pdf;base64,")) {
    const data = Buffer.from(source.slice("data:application/pdf;base64,".length), "base64");
    return data.length <= maximumBytes ? { upstream: { headers: new Headers({ "content-type": "application/pdf" }) }, data } : null;
  }
  let url = source;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password || !allowedHosts.has(parsed.hostname)) return null;
    const upstream = await fetch(parsed, { signal: AbortSignal.timeout(15000), redirect: "manual" });
    if ([301, 302, 303, 307, 308].includes(upstream.status)) {
      const location = upstream.headers.get("location");
      if (!location) return null;
      url = new URL(location, parsed).href;
      continue;
    }
    if (!upstream.ok) return null;
    const declared = Number(upstream.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > maximumBytes) return null;
    return { upstream, data: await readBoundedBody(upstream.body) };
  }
  return null;
}

function imageType(data) {
  if (data.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) return "image/png";
  if (data.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"))) return "image/jpeg";
  if (data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (data.toString("ascii", 0, 3) === "GIF") return "image/gif";
  return null;
}

function documentType(contentType, data) {
  const type = (contentType || "").split(";", 1)[0].trim().toLowerCase();
  if (data.subarray(0, 5).equals(Buffer.from("%PDF-"))) return { type: "application/pdf", extension: "pdf" };
  const documents = {
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
    "application/msword": "doc",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
    "application/vnd.ms-powerpoint": "ppt",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
    "application/vnd.ms-excel": "xls",
    "text/plain": "txt",
    "application/octet-stream": "bin",
    "binary/octet-stream": "bin",
  };
  return documents[type] ? { type, extension: documents[type] } : null;
}

export async function GET(_request, { params }) {
  const { id, asset } = await params;
  if (!resourceIdPattern.test(id)) return response(404);
  const crawler = crawlerContext.getStore();
  const media = await loadCrawlerMedia(id, crawler, asset);
  if (!media) return response(404);
  try {
    const fetched = await fetchAuthorized(media.source);
    if (!fetched) return response(404);
    const headers = new Headers({
      "Cache-Control": noResourceCache,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Content-Length": String(fetched.data.length),
    });
    if (media.kind === "image") {
      const type = imageType(fetched.data);
      if (!type) return response(415);
      headers.set("Content-Type", type);
      headers.set("Content-Disposition", "inline");
    } else {
      const document = documentType(fetched.upstream.headers.get("content-type"), fetched.data);
      if (!document) return response(415);
      headers.set("Content-Type", document.type);
      headers.set("Content-Disposition", `attachment; filename="learnix-resource-${id}.${document.extension}"`);
    }
    return new NextResponse(fetched.data, { status: 200, headers });
  } catch {
    return response(502);
  }
}
