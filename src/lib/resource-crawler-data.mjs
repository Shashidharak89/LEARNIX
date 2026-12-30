import mongoose from "mongoose";
import { connectDB } from "./db.js";
import Topic from "../models/Topic.js";
import Subject from "../models/Subject.js";
import { isPublishedResource, resourceIdPattern, resourceRevision } from "./resource-policy.mjs";
import { approvalCollectionName, extractionCollectionName, publicApprovalFields, aiResourceEnabled } from "./resource-approval.mjs";
import { enqueueResourceExtraction } from "./resource-extraction.mjs";

const queryTimeout = 3000;
const topicFields = "userId subjectId topic content images visibility downloadlink timestamp";
const approvalCollection = () => mongoose.connection.collection(approvalCollectionName);
const extractionCollection = () => mongoose.connection.collection(extractionCollectionName);

export async function connectResourceDB() {
  await connectDB();
  if (mongoose.connection.readyState !== 1) throw new Error("Resource database unavailable");
}

export async function readResource(id) {
  if (!resourceIdPattern.test(id)) return null;
  await connectResourceDB();
  const topic = await Topic.findById(id).select(topicFields).maxTimeMS(queryTimeout).lean();
  if (!topic) return null;
  const subject = await Subject.findById(topic.subjectId).select("subject userId visibility").maxTimeMS(queryTimeout).lean();
  return subject ? { topic, subject } : null;
}

export async function loadCrawlerResource(resource, crawler) {
  if (!["ChatGPT-User", "OAI-SearchBot"].includes(crawler) || !resource ||
      !isPublishedResource(resource.topic) || !isPublishedResource(resource.subject)) return null;
  const { topic, subject } = resource;
  const revision = resourceRevision(topic, subject);
  const [settings, approval, extraction] = await Promise.all([
    approvalCollection().findOne({ _id: topic._id }, { maxTimeMS: queryTimeout, projection: { aiAccessDisabled: 1 } }),
    approvalCollection().findOne({ _id: topic._id, revision, published: true }, { maxTimeMS: queryTimeout, projection: publicApprovalFields }),
    extractionCollection().findOne({ _id: topic._id, revision, status: { $in: ["processing", "complete", "failed"] } },
      { maxTimeMS: queryTimeout, projection: { text: 1, modified: 1, progressUpdatedAt: 1 } }),
  ]);
  if (!aiResourceEnabled(settings)) return null;
  void enqueueResourceExtraction(topic, subject).catch(() => {});
  return {
    title: topic.topic,
    subject: subject.subject,
    description: approval?.description || `${topic.topic} — ${subject.subject}`,
    content: typeof topic.content === "string" && !topic.content.startsWith("data:application/pdf;base64,") ? topic.content : "",
    imageUrls: Array.isArray(topic.images)
      ? topic.images.filter(isPublicCloudinaryImage) : [],
    hasDocument: isAllowedDocumentSource(topic.downloadlink?.trim()) ||
      (typeof topic.content === "string" && topic.content.startsWith("data:application/pdf;base64,")),
    published: topic.timestamp,
    modified: extraction?.modified ?? extraction?.progressUpdatedAt ?? approval?.modified ?? topic.timestamp,
    metadata: approval ?? {},
    extractedText: typeof extraction?.text === "string" ? extraction.text : "",
    revision,
  };
}

function isPublicCloudinaryImage(value) {
  if (!isAllowedResourceUrl(value)) return false;
  const url = new URL(value);
  return url.origin === "https://res.cloudinary.com" && !url.search && !url.hash &&
    /^\/[\w-]+\/image\/upload\/(?!s--)[^/]/.test(url.pathname);
}

export function isAllowedResourceUrl(value) {
  if (typeof value !== "string" || !URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password && url.hostname === "res.cloudinary.com";
}

function isAllowedDocumentUrl(value) {
  if (typeof value !== "string" || !URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password &&
    ["res.cloudinary.com", "raw.github.com", "raw.githubusercontent.com"].includes(url.hostname);
}

export function isAllowedDocumentSource(value) {
  return (typeof value === "string" && value.startsWith("data:application/pdf;base64,")) || isAllowedDocumentUrl(value);
}

