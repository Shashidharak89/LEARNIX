import Subject from "@/models/Subject";
import { publicVisibility } from "./resource-policy.mjs";

export async function publicSubjectFilter() {
  const ids = await Subject.find(publicVisibility).maxTimeMS(3000).distinct("_id");
  return { subjectId: { $in: ids } };
}

export function resourceListingFields(topic, authenticated) {
  if (authenticated) return { ...topic, images: topic.images?.slice(0, 2) ?? [] };
  const { _id, timestamp, subjectId, visibility } = topic;
  return { _id, topic: topic.topic, timestamp, subjectId, visibility, content: "", images: [], downloadlink: "" };
}
