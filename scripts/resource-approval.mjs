import { execFile } from "node:child_process";
import { open } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import mongoose from "mongoose";
import { isPublishedResource, resourceIdPattern, resourceRevision } from "../src/lib/resource-policy.mjs";

import { approvalCollectionName, maxResourceTextLength, reviewedApproval } from "../src/lib/resource-approval.mjs";

const [action, id, file, ...otherFiles] = process.argv.slice(2);
async function boundedFile(path, maxBytes) {
  if (!path) throw new Error("Provide a local input file");
  const file = await open(path, "r");
  try {
    const info = await file.stat();
    if (!info.isFile() || info.size > maxBytes) throw new Error("Input must be a regular file within the size limit");
    const buffer = Buffer.alloc(info.size);
    const { bytesRead } = await file.read(buffer, 0, buffer.length, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await file.close();
  }
}

function runExtractor(program, args, input, timeout) {
  return new Promise((resolve, reject) => {
    const child = execFile(program, args, {
      timeout, maxBuffer: 1024 * 1024, killSignal: "SIGKILL",
      env: { PATH: process.env.PATH, LEARNIX_OCR_LANGUAGE_DIR: process.env.LEARNIX_OCR_LANGUAGE_DIR },
    }, (error, output) => {
      if (error) reject(new Error(error.code === "ENOENT"
        ? `Install ${program} to extract text`
        : `${program} failed or exceeded its limits`));
      else resolve(output);
    });
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
}

function cleanText(text) {
  // Strip control bytes while preserving tabs, line breaks and page separators.
  // eslint-disable-next-line no-control-regex
  return text.replace(/[\u0000-\u0008\u000b\u000e-\u001f\u007f]/g, "").trim().slice(0, maxResourceTextLength);
}

export async function extractPdfText(file) {
  const input = await boundedFile(file, 20 * 1024 * 1024);
  if (!input.subarray(0, 5).equals(Buffer.from("%PDF-"))) throw new Error("Unsupported input; expected a PDF");
  return cleanText(await runExtractor(
    "pdftotext", ["-f", "1", "-l", "200", "-layout", "-enc", "UTF-8", "-", "-"], input, 15000,
  ));
}

export async function extractImageText(file) {
  const input = await boundedFile(file, 10 * 1024 * 1024);
  const png = input.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"));
  const jpeg = input.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"));
  const webp = input.toString("ascii", 0, 4) === "RIFF" && input.toString("ascii", 8, 12) === "WEBP";
  if (!png && !jpeg && !webp) throw new Error("Unsupported input; use a local PNG, JPEG or WebP");
  const ocrScript = fileURLToPath(new URL("./resource-ocr.mjs", import.meta.url));
  try {
    return cleanText(await runExtractor(process.execPath, [ocrScript], input, 20000));
  } catch {
    throw new Error("OCR failed or timed out. Check the local English language data and the source image.");
  }
}

async function extractImageDraft(files) {
  if (!files[0] || files.length > 20) throw new Error("Provide one to twenty local images in page order");
  const pages = [];
  let recognized = false;
  for (const [index, image] of files.entries()) {
    const text = await extractImageText(image);
    if (text) recognized = true;
    else console.warn(`No OCR text on image ${index + 1}. Review this page manually.`);
    pages.push(text || `[Page ${index + 1} requires manual transcription]`);
  }
  return recognized ? pages.join("\f").slice(0, maxResourceTextLength) : "";
}

async function run() {
  if (!resourceIdPattern.test(id ?? "") || !["inspect", "prepare", "prepare-images", "publish", "revoke"].includes(action)) {
    throw new Error("Use inspect <topic-id>, prepare <topic-id> [pdf], prepare-images <topic-id> <image...>, publish <topic-id> <reviewed-json>, or revoke <topic-id>");
  }

  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) throw new Error("Set MONGO_URI or MONGODB_URI");
  const oid = new mongoose.Types.ObjectId(id);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });

  const approvals = mongoose.connection.collection(approvalCollectionName);
  if (action === "revoke") {
    await approvals.updateOne({ _id: oid }, { $set: { aiAccessDisabled: true, modified: new Date() } }, { upsert: true });
    console.log("AI access disabled");
    return;
  }
  const topic = await mongoose.connection.collection("topics").findOne({ _id: oid });
  const subject = topic && await mongoose.connection.collection("subjects").findOne({ _id: topic.subjectId });
  if (action === "inspect") {
    const approval = await approvals.findOne({ _id: oid }, {
      projection: { revision: 1, crawlers: 1, published: 1, text: 1, semester: 1, examType: 1 },
    });
    const revision = topic && subject ? resourceRevision(topic, subject) : null;
    const eligible = Boolean(isPublishedResource(topic) && isPublishedResource(subject));
    console.log(JSON.stringify({
      id, exists: Boolean(topic), title: topic?.topic, subject: subject?.subject,
      topicVisibility: topic && (topic.visibility ?? "public"),
      subjectVisibility: subject && (subject.visibility ?? "public"),
      imageCount: Array.isArray(topic?.images) ? topic.images.length : 0,
      sourceRevision: revision, approvedRevision: approval?.revision ?? null,
      approvalCurrent: Boolean(revision && eligible && approval?.published && approval.revision === revision),
      approvedAgents: approval?.crawlers ?? [], reviewedTextLength: approval?.text?.trim().length ?? 0,
      semester: approval?.semester, examType: approval?.examType,
    }, null, 2));
    return;
  }
  if (!isPublishedResource(topic) || !isPublishedResource(subject)) throw new Error("Topic and subject must be public");
  const revision = resourceRevision(topic, subject);

  if (action === "prepare" || action === "prepare-images") {
    let text = "";
    if (action === "prepare-images") {
      text = await extractImageDraft([file, ...otherFiles]);
    } else if (file) {
      try {
        text = await extractPdfText(file);
        if (!text) console.warn("No embedded text found. Supply reviewed OCR text or keep the resource preview-only.");
      } catch {
        console.warn("PDF extraction failed. Supply reviewed text or keep the resource preview-only.");
      }
    }
    console.log(JSON.stringify({
      id, revision, description: "", course: "", semester: "", academicYear: "", category: "", examType: "", batch: "", paperCode: "", topics: [],
      text, crawlers: [], distributionApproved: false,
    }, null, 2));
    return;
  }
  const input = JSON.parse(await boundedFile(file, 1024 * 1024));
  const approval = reviewedApproval(input);
  if (typeof input?.id !== "string" || input.id.toLowerCase() !== id.toLowerCase() ||
      input.revision !== revision || !approval) {
    throw new Error("Review the current revision, distribution rights, public description, text and crawler allowlist");
  }
  const existing = await approvals.findOne({ _id: oid }, { projection: { aiAccessDisabled: 1 } });
  await approvals.replaceOne({ _id: oid }, {
    ...approval, _id: oid, revision, modified: new Date(),
    ...(existing?.aiAccessDisabled === true ? { aiAccessDisabled: true } : {}),
  }, { upsert: true });
  console.log("Approval published");
}

async function main() {
  try {
    await run();
  } catch (error) {
    console.error(error instanceof mongoose.Error ? "Resource approval database operation failed" : error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
