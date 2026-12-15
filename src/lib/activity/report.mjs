import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import { TableName } from "./storage.mjs";

export function reportQuery(params) {
  const term = params.get("search")?.trim().toLowerCase();
  const user = params.get("user") || (/^[a-f0-9]{24}$/.test(term || "") ? term : null);
  if (user && !/^[a-f0-9]{24}$/.test(user)) throw Error("Invalid user");
  const date = (key, fallback) => {
    if (!params.get(key)) return fallback;
    return new Date(params.get(key)).toISOString();
  };
  const start = date("from", "2000"),
    end = date("to", "9999") + "~";
  if (start > end) throw Error("Invalid date range");
  const values = {
    ":pk": user || "recent",
    ":start": start,
    ":end": end,
    ":now": Math.floor(Date.now() / 1000),
  };
  const filters = ["expiresAt > :now"];
  for (const key of ["resourceType", "userRole", "activityType"]) {
    if (!params.get(key)) continue;
    filters.push(key + " = :" + key);
    values[":" + key] = params.get(key).slice(0, 80);
  }
  if (term && !user) {
    values[":term"] = term.slice(0, 100);
    filters.push("contains(searchText, :term)");
  }
  return {
    TableName,
    IndexName: user ? undefined : "recent",
    KeyConditionExpression:
      (user ? "userId" : "feed") + " = :pk AND sortKey BETWEEN :start AND :end",
    FilterExpression:
      filters.length > 1 ? filters.join(" AND ") : undefined,
    ExpressionAttributeValues: values,
    ScanIndexForward: false,
  };
}

export async function reportPage(client, query, cursor) {
  const { Items, LastEvaluatedKey } = await client.send(
    new QueryCommand({ ...query, Limit: 50, ExclusiveStartKey: cursor }),
  );
  return {
    items: Items,
    cursor:
      LastEvaluatedKey &&
      Buffer.from(JSON.stringify(LastEvaluatedKey)).toString("base64url"),
  };
}

export async function summarize(client, query, today) {
  const users = new Map(),
    resources = new Map(),
    types = new Map();
  let total = 0,
    todayCount = 0,
    latest,
    cursor;
  const count = (map, id, label) =>
    map.set(id, { label, count: (map.get(id)?.count || 0) + 1 });
  do {
    const page = await client.send(
      new QueryCommand({ ...query, ExclusiveStartKey: cursor }),
    );
    for (const row of page.Items) {
      total++;
      if (!latest) latest = row;
      if (row.timestamp >= today) todayCount++;
      count(users, row.userId, row.userName);
      if (row.resourceId)
        count(resources, row.pagePath, row.resourceTitle || row.pagePath);
      count(types, row.resourceType, row.resourceType);
    }
    cursor = page.LastEvaluatedKey;
  } while (cursor);
  const ranked = (map) =>
    [...map.values()].sort((a, b) => b.count - a.count).slice(0, 10);
  return {
    total,
    unique: users.size,
    today: todayCount,
    latest,
    users: ranked(users),
    resources: ranked(resources),
    types: ranked(types),
  };
}
