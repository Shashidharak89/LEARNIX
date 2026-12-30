import { execFile } from "node:child_process";
import { open } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import mongoose from "mongoose";
import { isPublishedResource, resourceIdPattern, resourceRevision } from "../src/lib/resource-policy.mjs";

const [action, id, file] = process.argv.slice(2);
const allowedCrawlers = new Set([
  "ChatGPT-User", "OAI-SearchBot", "Claude-User", "Claude-SearchBot", "PerplexityBot", "Perplexity-User", "GPTBot",
]);
const maxTextLength = 240000;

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

export async function extractPdfText(file) {
  const input = await boundedFile(file, 20 * 1024 * 1024);
  if (!input.subarray(0, 5).equals(Buffer.from("%PDF-"))) throw new Error("Unsupported input; expected a PDF");
  const stdout = await new Promise((resolve, reject) => {
    const child = execFile("pdftotext", ["-f", "1", "-l", "200", "-layout", "-enc", "UTF-8", "-", "-"], {
      timeout: 15000, maxBuffer: 1024 * 1024, killSignal: "SIGKILL",
    }, (error, output) => {
      if (error) reject(new Error("PDF extraction failed or exceeded its limits"));
      else resolve(output);
    });
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
  // Strip control bytes while preserving tabs, line breaks and PDF page separators.
  // eslint-disable-next-line no-control-regex
  return stdout.replace(/[\u0000-\u0008\u000b\u000e-\u001f\u007f]/g, "").trim().slice(0, maxTextLength);
}

function reviewedString(value, maxLength) {
  return typeof value === "string" && value.trim().length <= maxLength ? value.trim() : "";
}

async function run() {
  if (!resourceIdPattern.test(id ?? "") || !["prepare", "publish", "revoke"].includes(action)) {
    throw new Error("Use prepare <topic-id> [pdf], publish <topic-id> <reviewed-json>, or revoke <topic-id>");
  }

  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) throw new Error("Set MONGO_URI or MONGODB_URI");
  const oid = new mongoose.Types.ObjectId(id);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });

  const approvals = mongoose.connection.collection("resource_crawl_approvals");
  if (action === "revoke") {
    await approvals.deleteOne({ _id: oid });
    console.log("Approval removed");
    return;
  }
  const topic = await mongoose.connection.collection("topics").findOne({ _id: oid });
  const subject = topic && await mongoose.connection.collection("subjects").findOne({ _id: topic.subjectId });
  if (!isPublishedResource(topic) || !isPublishedResource(subject)) throw new Error("Topic and subject must be public");
  const revision = resourceRevision(topic, subject);

  if (action === "prepare") {
    let text = "";
    if (file) {
      try {
        text = await extractPdfText(file);
        if (!text) console.warn("No embedded text found. Supply reviewed OCR text or keep the resource preview-only.");
      } catch {
        console.warn("PDF extraction failed. Supply reviewed text or keep the resource preview-only.");
      }
    }
    console.log(JSON.stringify({
      id, revision, description: "", course: "", semester: "", academicYear: "", category: "", topics: [],
      text, crawlers: [], distributionApproved: false,
    }, null, 2));
    return;
  }
  const input = JSON.parse(await boundedFile(file, 1024 * 1024));
  const description = reviewedString(input.description, 300);
  const text = reviewedString(input.text, maxTextLength);
  if (input.id?.toLowerCase() !== id.toLowerCase() || input.revision !== revision ||
      input.distributionApproved !== true || !description ||
      !Array.isArray(input.crawlers) || !input.crawlers.every((name) => allowedCrawlers.has(name)) ||
      (input.crawlers.length > 0 && !text)) {
    throw new Error("Review the current revision, distribution rights, public description, text and crawler allowlist");
  }
  await approvals.replaceOne({ _id: oid }, {
    _id: oid, revision, published: true, description, text, crawlers: [...new Set(input.crawlers)],
    course: reviewedString(input.course, 120), semester: reviewedString(input.semester, 60),
    academicYear: reviewedString(input.academicYear, 60), category: reviewedString(input.category, 100),
    topics: Array.isArray(input.topics) ? input.topics.slice(0, 20).map((value) => reviewedString(value, 100)).filter(Boolean) : [],
    modified: new Date(),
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
