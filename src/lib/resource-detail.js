import { cache } from "react";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Topic from "@/models/Topic";
import Subject from "@/models/Subject";
import User from "@/models/User";
import { getVisibility } from "@/lib/visibility";
import { getResourceViews, recordSingleResourceView } from "@/lib/interactions";
import { isPublishedResource, resourceIdPattern, resourceRevision, publicVisibility } from "./resource-policy.mjs";

import { approvalCollectionName, publicApprovalFields } from "./resource-approval.mjs";

const queryTimeout = 3000;
const topicFields = "userId subjectId topic content images visibility downloadlink timestamp";
const approvalCollection = () => mongoose.connection.collection(approvalCollectionName);

export async function connectResourceDB() {
  await connectDB();
  if (mongoose.connection.readyState !== 1) throw new Error("Resource database unavailable");
}

export const loadResource = cache(async (id) => {
  if (!resourceIdPattern.test(id)) return null;
  await connectResourceDB();
  const topic = await Topic.findById(id).select(topicFields).maxTimeMS(queryTimeout).lean();
  if (!topic) return null;
  const subject = await Subject.findById(topic.subjectId).select("subject userId visibility").maxTimeMS(queryTimeout).lean();
  return subject ? { topic, subject } : null;
});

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
  const approval = await approvalCollection().findOne(
    { _id: resource.topic._id, revision: resourceRevision(resource.topic, resource.subject), published: true },
    { maxTimeMS: queryTimeout, projection: publicApprovalFields },
  );
  if (!approval) return null;
  return { title: resource.topic.topic, subject: resource.subject.subject, published: resource.topic.timestamp, ...approval };
});

export async function loadApprovedText(id, crawler) {
  const preview = await loadApprovedPreview(id);
  if (!preview) return null;
  const { topic, subject } = await loadResource(id);
  const approval = await approvalCollection().findOne(
    { _id: topic._id, revision: resourceRevision(topic, subject), published: true, crawlers: crawler },
    { maxTimeMS: queryTimeout, projection: { text: 1 } },
  );
  return typeof approval?.text === "string" ? approval.text : null;
}

export async function listApprovedResources() {
  await connectResourceDB();
  // Bound sitemap work and validate current visibility and revisions in batches.
  const approvals = await approvalCollection().find(
    { published: true }, { projection: { revision: 1, modified: 1 }, maxTimeMS: 5000 },
  ).sort({ _id: -1 }).limit(10000).toArray();
  const result = [];
  for (let offset = 0; offset < approvals.length; offset += 200) {
    const batch = approvals.slice(offset, offset + 200);
    const topics = await Topic.find({ _id: { $in: batch.map(({ _id }) => _id) }, ...publicVisibility })
      .select(topicFields).maxTimeMS(queryTimeout).lean();
    const subjects = await Subject.find({ _id: { $in: topics.map(({ subjectId }) => subjectId) }, ...publicVisibility })
      .select("subject userId").maxTimeMS(queryTimeout).lean();
    const subjectsById = new Map(subjects.map((subject) => [String(subject._id), subject]));
    const approvalsById = new Map(batch.map((approval) => [String(approval._id), approval]));
    for (const topic of topics) {
      const subject = subjectsById.get(String(topic.subjectId));
      const approval = approvalsById.get(String(topic._id));
      if (subject && resourceRevision(topic, subject) === approval.revision) {
        result.push({ id: String(topic._id), lastModified: approval.modified });
      }
    }
  }
  return result;
}
