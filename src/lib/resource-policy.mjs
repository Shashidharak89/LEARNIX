import { createHash } from "node:crypto";

export const resourceIdPattern = /^[a-f\d]{24}$/i;
export const noResourceCache = "private, no-store, max-age=0, must-revalidate";
export const publicVisibility = { $or: [{ visibility: "public" }, { visibility: { $exists: false } }] };

export function isPublishedResource(record) {
  return record && (record.visibility === "public" || record.visibility === undefined);
}

export function resourceRevision(topic, subject) {
  return createHash("sha256").update(JSON.stringify([
    String(topic._id), String(topic.userId), String(subject._id), String(subject.userId),
    subject.subject, topic.topic, topic.content, topic.images, topic.downloadlink, topic.timestamp,
  ])).digest("hex");
}


export function publicResourceImages(images) {
  if (!Array.isArray(images)) return [];
  const previews = [];
  for (const value of images) {
    if (typeof value !== "string") continue;
    const image = value.trim();
    if (!URL.canParse(image)) continue;
    const url = new URL(image);
    if (url.protocol !== "https:" || url.username || url.password) continue;
    previews.push(image);
    if (previews.length === 2) break;
  }
  return previews;
}
