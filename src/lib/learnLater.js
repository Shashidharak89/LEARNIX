import { docClient, LEARN_LATER_TABLE } from "./dynamodb.js";
import {
  PutCommand,
  DeleteCommand,
  GetCommand,
  QueryCommand,
} from "@aws-sdk/lib-dynamodb";

export function normalizeItemType(type) {
  const t = String(type || "").toLowerCase().trim();
  if (t === "work" || t === "works" || t === "topic" || t === "resource" || t === "resources") {
    return "resource";
  }
  if (t === "update" || t === "updates") {
    return "update";
  }
  if (t === "sm" || t === "study-material" || t === "studymaterial" || t === "materials" || t === "material") {
    return "study-material";
  }
  if (t === "qp" || t === "question-paper" || t === "questionpaper" || t === "questionpapers") {
    return "question-paper";
  }
  return t || "resource";
}

export function buildItemId(type, targetId) {
  const normType = normalizeItemType(type);
  const cleanId = String(targetId || "").trim();
  return `${normType}#${cleanId}`;
}

/**
 * Add an item to Learn Later
 */
export async function addToLearnLater(userId, payload) {
  if (!userId) throw new Error("User ID is required");
  const type = normalizeItemType(payload.type);
  const targetId = String(payload.targetId || payload.id || "").trim();
  if (!targetId) throw new Error("Target ID is required");

  const itemId = buildItemId(type, targetId);
  const now = new Date().toISOString();

  const item = {
    userId: String(userId),
    itemId,
    id: itemId,
    type,
    targetId,
    title: String(payload.title || "Untitled").trim(),
    subtitle: String(payload.subtitle || payload.subjectName || payload.subject || "").trim(),
    description: String(payload.description || payload.content || "").trim(),
    url: String(payload.url || payload.link || "").trim(),
    thumbnail: payload.thumbnail || (Array.isArray(payload.images) && payload.images[0]) || "",
    metadata: payload.metadata || {},
    createdAt: now,
    updatedAt: now,
  };

  await docClient.send(
    new PutCommand({
      TableName: LEARN_LATER_TABLE,
      Item: item,
    })
  );

  return item;
}

/**
 * Remove an item from Learn Later
 */
export async function removeFromLearnLater(userId, { itemId, type, targetId }) {
  if (!userId) throw new Error("User ID is required");
  const resolvedItemId = itemId || buildItemId(type, targetId);

  await docClient.send(
    new DeleteCommand({
      TableName: LEARN_LATER_TABLE,
      Key: {
        userId: String(userId),
        itemId: resolvedItemId,
      },
    })
  );

  return { itemId: resolvedItemId };
}

/**
 * Toggle Learn Later status for an item
 */
export async function toggleLearnLater(userId, payload) {
  if (!userId) throw new Error("User ID is required");
  const type = normalizeItemType(payload.type);
  const targetId = String(payload.targetId || payload.id || "").trim();
  if (!targetId) throw new Error("Target ID is required");

  const itemId = buildItemId(type, targetId);

  // Check if exists
  const existing = await docClient.send(
    new GetCommand({
      TableName: LEARN_LATER_TABLE,
      Key: {
        userId: String(userId),
        itemId,
      },
    })
  );

  if (existing.Item) {
    await removeFromLearnLater(userId, { itemId });
    return { isSaved: false, itemId };
  } else {
    const savedItem = await addToLearnLater(userId, payload);
    return { isSaved: true, item: savedItem, itemId };
  }
}

/**
 * Fetch all Learn Later items for a user with search and type filter
 */
function words(value) {
  return String(value || "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
}

function oneEdit(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i+1) === b.slice(i+1);
  return a.length > b.length ? a.slice(i+1) === b.slice(i) : a.slice(i) === b.slice(i+1);
}

export async function getLearnLaterItems(userId, { type, search, sort = "newest", limit, page = 1 } = {}) {
  if (!userId) return { items: [], total: 0, counts: {} };

  const allItems = [];
  let cursor;
  do {
    const batch = await docClient.send(new QueryCommand({
      TableName: LEARN_LATER_TABLE, KeyConditionExpression: "userId = :uid",
      ExpressionAttributeValues: { ":uid": String(userId) }, ExclusiveStartKey: cursor,
    }));
    allItems.push(...(batch.Items || []));
    cursor = batch.LastEvaluatedKey;
  } while (cursor);

  // Sort by createdAt
  allItems.sort((a, b) => {
    const timeA = new Date(a.createdAt || 0).getTime();
    const timeB = new Date(b.createdAt || 0).getTime();
    return sort === "oldest" ? timeA - timeB : timeB - timeA;
  });

  // Calculate category counts
  const counts = {
    all: allItems.length,
    resource: 0,
    update: 0,
    "study-material": 0,
    "question-paper": 0,
  };

  for (const it of allItems) {
    const t = normalizeItemType(it.type);
    if (counts[t] !== undefined) {
      counts[t] += 1;
    }
  }

  // Filter by type if requested
  let filtered = allItems;
  if (type && type !== "all") {
    const normType = normalizeItemType(type);
    filtered = filtered.filter((it) => normalizeItemType(it.type) === normType);
  }

  const terms = words(search);
  const ranks = new Map();
  if (terms.length) filtered = filtered.filter(item => {
    const title = words(item.title);
    const fields = [...title, ...words([item.subtitle, item.description, item.type,
      ...["subject","subjectName","keywords","course","courseName","semester","examName","fileType"].map(k => item.metadata?.[k])].join(" "))];
    let score = 0;
    for (const term of terms) {
      if (title.includes(term)) score += 4;
      else if (fields.some(w => w.includes(term))) score += 2;
      else if (term.length >= 3 && fields.some(w => oneEdit(term, w))) score++;
      else return false;
    }
    ranks.set(item.itemId, score);
    return true;
  });
  if (sort === "az" || sort === "za") filtered.sort((a,b) =>
    (sort === "az" ? 1 : -1) * String(a.title || "").localeCompare(String(b.title || "")));
  if (sort === "relevance" && terms.length) filtered.sort((a,b) => ranks.get(b.itemId)-ranks.get(a.itemId));
  const start = limit ? (page - 1) * limit : 0;
  return {
    items: limit ? filtered.slice(start,start + limit) : filtered,
    total: filtered.length,
    counts,
  };
}

/**
 * Bulk check which items are in Learn Later
 */
export async function checkItemsSaved(userId, itemKeys = []) {
  if (!userId || !Array.isArray(itemKeys) || itemKeys.length === 0) {
    return {};
  }

  const queryRes = await docClient.send(
    new QueryCommand({
      TableName: LEARN_LATER_TABLE,
      KeyConditionExpression: "userId = :uid",
      ExpressionAttributeValues: {
        ":uid": String(userId),
      },
      ProjectionExpression: "itemId",
    })
  );

  const savedSet = new Set((queryRes.Items || []).map((it) => it.itemId));
  const resultMap = {};

  for (const key of itemKeys) {
    const resolvedId = typeof key === "string" ? key : buildItemId(key.type, key.targetId);
    resultMap[resolvedId] = savedSet.has(resolvedId);
  }

  return resultMap;
}
