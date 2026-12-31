import { createHash } from "node:crypto";
import { connectDB } from "@/lib/db";
import { SITE_URL } from "@/lib/site-url.mjs";
import { parseContentReport } from "@/lib/content-report.mjs";
import ContentReport from "@/models/ContentReport";
import ContentReportLimit from "@/models/ContentReportLimit";

const hour = 60 * 60 * 1000;

async function exceedsLimit(kind, value, max) {
  const bucket = Math.floor(Date.now() / hour);
  const key = createHash("sha256").update(`${kind}:${bucket}:${value}`).digest("hex");
  const query = { _id: key };
  const update = { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((bucket + 1) * hour) } };
  let record;
  try {
    record = await ContentReportLimit.findOneAndUpdate(query, update, { upsert: true, new: true });
  } catch (error) {
    if (error.code !== 11000) throw error;
    record = await ContentReportLimit.findOneAndUpdate(query, update, { new: true });
  }
  return !record || record.count > max;
}

export async function POST(request) {
  const origin = new URL(request.url).origin;
  const origins = [SITE_URL, origin];
  if (request.headers.has("origin") && !origins.includes(request.headers.get("origin"))) {
    return Response.json({ error: "Submit reports from the Learnix website." }, { status: 403 });
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ error: "Expected a JSON report." }, { status: 415 });
  }

  const reader = request.body?.getReader();
  let input = "";
  if (reader) {
    let bytes = 0;
    const decoder = new globalThis.TextDecoder();
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > 24000) {
          await reader.cancel();
          return Response.json({ error: "The report is too large." }, { status: 413 });
        }
        input += decoder.decode(value, { stream: true });
      }
      input += decoder.decode();
    } catch {
      return Response.json({ error: "Unable to read the report." }, { status: 400 });
    }
  }
  let payload;
  try { payload = JSON.parse(input); }
  catch { return Response.json({ error: "Invalid report data." }, { status: 400 }); }

  const { error, data } = parseContentReport(payload, origins);
  if (error) return Response.json({ error }, { status: 400 });
  try {
    await connectDB();
    const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-real-ip") ||
      request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
    if (await exceedsLimit("ip", ip, 15) || await exceedsLimit("email", data.email, 5) ||
        await exceedsLimit("site", "content-reports", 150)) {
      return Response.json({ error: "Too many reports. Please try again later." }, { status: 429, headers: { "Retry-After": "3600" } });
    }
    await ContentReport.create(data);
    return Response.json({ success: true }, { status: 201 });
  } catch {
    return Response.json({ error: "We could not submit your report. Please try again." }, { status: 503 });
  }
}
