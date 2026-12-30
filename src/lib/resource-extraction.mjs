/* global AbortSignal, setImmediate */
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join } from "node:path";
import mongoose from "mongoose";
import { extractionCollectionName, maxResourceTextLength } from "./resource-approval.mjs";
import { isPublishedResource, resourceRevision } from "./resource-policy.mjs";

const maximumSourceBytes = 20 * 1024 * 1024;
const maximumImages = 20;
const run = (program, args, timeout = 20000) => new Promise((resolve, reject) => {
  execFile(program, args, {
    timeout, maxBuffer: maxResourceTextLength * 4,
    env: { PATH: process.env.PATH, LEARNIX_OCR_LANGUAGE_DIR: process.env.LEARNIX_OCR_LANGUAGE_DIR },
  }, (error, stdout) => error ? reject(error) : resolve(stdout));
});

function sourceUrl(value) {
  if (typeof value !== "string" || !URL.canParse(value)) return null;
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.hostname !== "res.cloudinary.com") return null;
  return url;
}

async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000), redirect: "error" });
  if (!response.ok) throw new Error("Resource source unavailable");
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maximumSourceBytes) throw new Error("Resource source exceeds extraction limits");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Resource source unavailable");
  const chunks = [];
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maximumSourceBytes) {
        await reader.cancel();
        throw new Error("Resource source exceeds extraction limits");
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, bytes);
}

function clean(text) {
  // eslint-disable-next-line no-control-regex
  return text.replace(/[\u0000-\u0008\u000b\u000e-\u001f\u007f]/g, "").trim().slice(0, maxResourceTextLength);
}

async function extractPdf(file) {
  const data = typeof file === "string" && file.startsWith("data:application/pdf;base64,")
    ? Buffer.from(file.slice("data:application/pdf;base64,".length), "base64")
    : await download(file);
  if (data.length > maximumSourceBytes) throw new Error("Resource source exceeds extraction limits");
  if (!data.subarray(0, 5).equals(Buffer.from("%PDF-"))) return "";
  const directory = await mkdtemp(join(tmpdir(), "learnix-resource-pdf-"));
  try {
    const path = join(directory, "resource.pdf");
    await writeFile(path, data, { mode: 0o600, flag: "wx" });
    return clean(await run("pdftotext", ["-f", "1", "-l", "200", "-layout", "-enc", "UTF-8", path, "-"], 20000).catch(() => ""));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function extractImages(images, onPage) {
  const directory = await mkdtemp(join(tmpdir(), "learnix-resource-ocr-"));
  const pages = [];
  try {
    for (const [index, image] of images.slice(0, maximumImages).entries()) {
      const url = sourceUrl(image);
      if (!url) continue;
      const data = await download(url);
      const isPng = data.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"));
      const isJpeg = data.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"));
      const isWebp = data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP";
      if (!isPng && !isJpeg && !isWebp) continue;
      const file = join(directory, `page-${String(index + 1).padStart(2, "0")}.${isPng ? "png" : isJpeg ? "jpg" : "webp"}`);
      await writeFile(file, data, { mode: 0o600, flag: "wx" });
      const ocrScript = fileURLToPath(new URL("../../scripts/resource-ocr.mjs", import.meta.url));
      const text = clean(await new Promise((resolve) => {
        const child = execFile(process.execPath, [ocrScript], {
          timeout: 30000, maxBuffer: maxResourceTextLength * 4,
          env: { PATH: process.env.PATH, LEARNIX_OCR_LANGUAGE_DIR: process.env.LEARNIX_OCR_LANGUAGE_DIR },
        }, (error, stdout) => resolve(error ? "" : stdout));
        child.stdin.end(data);
      }));
      pages.push(text);
      await onPage(pages.map((page) => page || "").join("\f").slice(0, maxResourceTextLength));
    }
    return pages.some(Boolean) ? pages.map((page) => page || "").join("\f").slice(0, maxResourceTextLength) : "";
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

export async function enqueueResourceExtraction(topic, subject) {
  if (!topic || !subject || !isPublishedResource(topic) || !isPublishedResource(subject)) return false;
  const revision = resourceRevision(topic, subject);
  const jobs = mongoose.connection.collection(extractionCollectionName);
  const existing = await jobs.findOne({ _id: topic._id, revision }, { projection: { status: 1 }, maxTimeMS: 2000 });
  if (existing?.status === "complete" || existing?.status === "processing") return false;
  const claim = await jobs.findOneAndUpdate(
    { _id: topic._id, $or: [{ revision: { $ne: revision } }, { status: { $nin: ["complete", "processing"] } }] },
    { $set: { revision, status: "processing", startedAt: new Date() }, $unset: { text: "", error: "" } },
    { upsert: true, returnDocument: "after", maxTimeMS: 2000 },
  ).catch((error) => {
    if (error?.code === 11000) return null;
    throw error;
  });
  if (!claim) return false;
  setImmediate(() => {
    void processResourceExtraction(topic, subject, revision).catch(() => {});
  });
  return true;
}

async function processResourceExtraction(topic, subject, revision) {
  const jobs = mongoose.connection.collection(extractionCollectionName);
  try {
    const pdfSource = [topic.content, topic.downloadlink, ...(topic.images ?? [])]
      .find((value) => typeof value === "string" && (value.startsWith("data:application/pdf;base64,") || /\.pdf(?:$|[?#])/i.test(value)));
    const allowedPdf = pdfSource?.startsWith("data:application/pdf;base64,") ? pdfSource : sourceUrl(pdfSource);
    const text = allowedPdf ? await extractPdf(allowedPdf).catch(() => "") : "";
    const extracted = text || await extractImages(topic.images, async (partialText) => {
      await jobs.updateOne({ _id: topic._id, revision, status: "processing" }, {
        $set: { text: partialText, progressUpdatedAt: new Date() },
      }, { maxTimeMS: 5000 });
    });
    await jobs.updateOne({ _id: topic._id, revision, status: "processing" }, {
      $set: { status: "complete", text: extracted, modified: new Date() }, $unset: { error: "" },
    }, { maxTimeMS: 5000 });
  } catch {
    await jobs.updateOne({ _id: topic._id, revision, status: "processing" }, {
      $set: { status: "failed", modified: new Date(), error: "extraction_failed" },
    }, { maxTimeMS: 5000 }).catch(() => {});
  }
}
