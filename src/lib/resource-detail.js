import { cache } from "react";
import mongoose from "mongoose";
import { connectResourceDB, readResource, isAllowedDocumentSource, isAllowedResourceUrl } from "./resource-crawler-data.mjs";
import Topic from "@/models/Topic";
import Subject from "@/models/Subject";
import User from "@/models/User";
import { getVisibility } from "@/lib/visibility";
import { getResourceViews, recordSingleResourceView } from "@/lib/interactions";
import { isPublishedResource, resourceRevision, publicVisibility } from "./resource-policy.mjs";

import { approvalCollectionName, extractionCollectionName, publicApprovalFields, aiResourceEnabled } from "./resource-approval.mjs";
import { enqueueResourceExtraction } from "./resource-extraction.mjs";

const queryTimeout = 3000;
const topicFields = "userId subjectId topic content images visibility downloadlink timestamp";
const approvalCollection = () => mongoose.connection.collection(approvalCollectionName);
const extractionCollection = () => mongoose.connection.collection(extractionCollectionName);
export { connectResourceDB };
export const loadResource = cache(readResource);

export async function presentMemberResource(resource, caller, { countView = false } = {}) {
  const { topic, subject } = resource;
  const owner = String(topic.userId) === String(caller._id);
  if (!owner && (getVisibility(topic) !== "public" || getVisibility(subject) !== "public")) {
    return { status: 403 };
  }
  const user = await User.findById(topic.userId).select("name usn profileimg").maxTimeMS(queryTimeout).lean();
  if (!user) return { status: 404 };
  const views = countView ? await recordSingleResourceView(topic._id) : (await getResourceViews([topic._id]))[String(topic._id)];

  return {
    status: 200,
    data: {
      viewer: { _id: String(caller._id), usn: caller.usn, role: caller.role || "user", plan: caller.plan || "basic" },
      user: { _id: String(user._id), name: user.name, usn: user.usn, profileimg: user.profileimg },
      subject: { _id: String(subject._id), subject: subject.subject, visibility: getVisibility(subject) },
      topic: {
        _id: String(topic._id), topic: topic.topic, content: topic.content, images: topic.images,
        visibility: getVisibility(topic), downloadlink: topic.downloadlink || "",
        timestamp: topic.timestamp, views: views ?? 1,
      },
    },
  };
}

export const loadApprovedPreview = cache(async (id) => {
  const resource = await loadResource(id);
  if (!resource || !isPublishedResource(resource.topic) || !isPublishedResource(resource.subject)) return null;
  const revision = resourceRevision(resource.topic, resource.subject);
  const [approval, settings, extraction] = await Promise.all([
    approvalCollection().findOne(
      { _id: resource.topic._id, revision, published: true },
      { maxTimeMS: queryTimeout, projection: publicApprovalFields },
    ),
    approvalCollection().findOne({ _id: resource.topic._id }, { maxTimeMS: queryTimeout, projection: { aiAccessDisabled: 1 } }),
    extractionCollection().findOne({ _id: resource.topic._id, revision, status: "complete" }, { maxTimeMS: queryTimeout, projection: { text: 1, modified: 1 } }),
  ]);
  const enabled = aiResourceEnabled(settings);
  if (enabled && enabledResource(resource.topic, resource.subject)) {
    void enqueueResourceExtraction(resource.topic, resource.subject).catch(() => {});
  }
  if (!enabled) return null;
  return {
    title: resource.topic.topic, subject: resource.subject.subject, published: resource.topic.timestamp,
    ...(approval ?? {}),
    description: approval?.description || `${resource.topic.topic} — ${resource.subject.subject}`,
    course: approval?.course || resource.subject.subject,
    ...(enabled && extraction?.text ? { textAvailable: true } : {}),
  };
});

function enabledResource(topic, subject) {
  return isPublishedResource(topic) && isPublishedResource(subject);
}

export async function loadCrawlerMedia(id, crawler, asset) {
  if (!["ChatGPT-User", "OAI-SearchBot"].includes(crawler)) return null;
  const resource = await loadResource(id);
  if (!resource || !isPublishedResource(resource.topic) || !isPublishedResource(resource.subject)) return null;
  const settings = await approvalCollection().findOne({ _id: resource.topic._id }, {
    maxTimeMS: queryTimeout, projection: { aiAccessDisabled: 1 },
  });
  if (!aiResourceEnabled(settings)) return null;

  if (asset === "document") {
    const embeddedPdf = typeof resource.topic.content === "string" && resource.topic.content.startsWith("data:application/pdf;base64,");
    const source = embeddedPdf ? resource.topic.content : resource.topic.downloadlink?.trim();
    if (!isAllowedDocumentSource(source)) return null;
    return { source, kind: "document" };
  }
  const match = /^image-(\d{1,3})$/.exec(asset);
  if (!match) return null;
  const index = Number(match[1]);
  const source = resource.topic.images?.[index];
  if (!isAllowedResourceUrl(source)) return null;
  return { source, kind: "image", index };
}

export async function listApprovedResources() {
  await connectResourceDB();
  // Bound sitemap work and validate current visibility and revisions in batches.
  const [topics, disabled] = await Promise.all([
    Topic.find(publicVisibility).select(topicFields).sort({ timestamp: -1 }).limit(10000).maxTimeMS(5000).lean(),
    approvalCollection().find({ aiAccessDisabled: true }, { projection: { _id: 1 }, maxTimeMS: 5000 }).toArray(),
  ]);
  const disabledIds = new Set(disabled.map(({ _id }) => String(_id)));
  const result = [];
  for (let offset = 0; offset < topics.length; offset += 200) {
    const batch = topics.slice(offset, offset + 200);
    const subjects = await Subject.find({ _id: { $in: batch.map(({ subjectId }) => subjectId) }, ...publicVisibility })
      .select("subject userId").maxTimeMS(queryTimeout).lean();
    const subjectsById = new Map(subjects.map((subject) => [String(subject._id), subject]));
    for (const topic of batch) {
      const subject = subjectsById.get(String(topic.subjectId));
      if (subject && !disabledIds.has(String(topic._id))) {
        result.push({ id: String(topic._id), lastModified: topic.timestamp });
        void enqueueResourceExtraction(topic, subject).catch(() => {});
      }
    }
  }
  return result;
}
