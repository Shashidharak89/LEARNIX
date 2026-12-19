import { randomUUID } from "node:crypto";
import { PutCommand } from "@aws-sdk/lib-dynamodb";
import { docClient } from "../dynamodb.js";
import { TableName } from "./storage.mjs";

const DEFAULT_PROFILE_IMAGE =
  "https://res.cloudinary.com/dihocserl/image/upload/v1758109403/profile-blue-icon_w3vbnt.webp";

function safeProfileImage(value) {
  if (typeof value !== "string" || !URL.canParse(value)) return DEFAULT_PROFILE_IMAGE;
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password
    ? `${url.origin}${url.pathname}`
    : DEFAULT_PROFILE_IMAGE;
}

export async function recordUserActivity(user, activity) {
  const userId = String(user?._id || user?.id || "");
  if (!userId) return;

  const now = new Date();
  const timestamp = now.toISOString();
  const activityId = randomUUID();
  const retentionDays = Number(process.env.ACTIVITY_RETENTION_DAYS || 90);
  const safeRetentionDays = Number.isSafeInteger(retentionDays) && retentionDays > 0
    ? retentionDays
    : 90;
  const userName = String(user.name || user.usn || "Learnix user").slice(0, 120);
  const pagePath = String(activity.pagePath || "").slice(0, 200);
  const item = {
    userId,
    sortKey: `${timestamp}#${activityId}`,
    feed: "recent",
    activityId,
    timestamp,
    expiresAt: Math.floor(now.getTime() / 1000) + safeRetentionDays * 86400,
    userName,
    userUsn: String(user.usn || "").slice(0, 80),
    userRole: ["admin", "superadmin"].includes(user.role) ? user.role : "user",
    profileImage: safeProfileImage(user.profileimg || user.profileImage),
    activityType: String(activity.activityType || "visit").slice(0, 40),
    resourceType: String(activity.resourceType || "Page").slice(0, 80),
    pageName: String(activity.pageName || pagePath || "Page").slice(0, 120),
    pagePath,
    searchText: `${userName} ${userId} ${pagePath} ${activity.pageName || ""}`.toLowerCase().slice(0, 500),
    ...(activity.resourceId ? { resourceId: String(activity.resourceId).slice(0, 100) } : {}),
    ...(activity.resourceTitle ? { resourceTitle: String(activity.resourceTitle).slice(0, 160) } : {}),
  };

  await docClient.send(new PutCommand({ TableName, Item: item }));
  return item;
}
