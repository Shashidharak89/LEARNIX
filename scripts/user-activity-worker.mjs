import nextEnv from "@next/env";
import Redis from "ioredis";
import mongoose from "mongoose";
import { setTimeout as delay } from "node:timers/promises";
import { shardCount, queueKey } from "../src/lib/activity/queue.mjs";
import materials from "../src/app/materials/materialsData.js";
function profileImageUrl(value) {
  if (typeof value !== "string" || !URL.canParse(value)) return;
  const url = new URL(value);
  if (url.protocol === "https:" && !url.username && !url.password) {
    return url.origin + url.pathname;
  }
}

async function main() {
  nextEnv.loadEnvConfig(process.cwd());
  const { docClient } = await import("../src/lib/dynamodb.js");
  const { storeActivity } = await import("../src/lib/activity/storage.mjs");
  if (!process.env.REDIS_URL) throw Error("REDIS_URL required");
  const redis = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 1 });
  await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI);
  const retention = Number(process.env.ACTIVITY_RETENTION_DAYS || 90);
  const concurrency = Number(process.env.ACTIVITY_WORKER_CONCURRENCY || 4);
  if (
    !Number.isSafeInteger(retention) ||
    retention < 1 ||
    !Number.isInteger(concurrency) ||
    concurrency < 1 ||
    concurrency > shardCount
  )
    throw Error("Invalid activity worker settings");
  let stopping = false;
  for (const signal of ["SIGTERM", "SIGINT"])
    process.on(signal, () => {
      stopping = true;
    });

  async function resourceTitle(event) {
    if (!event.resourceId) return;
    if (
      event.resourceType === "Study materials" &&
      event.resourceId.includes("-")
    ) {
      const [sem, sub, source, i] = event.resourceId.split("-");
      const file =
        materials[sem]?.subjects[sub]?.[
          source === "external" ? "externalfiles" : "files"
        ]?.[i];
      return file?.name || file?.url?.split("/").pop()?.split("?")[0];
    }
    const lookup = event.pagePath.startsWith("/qp/subject/")
      ? ["qpsubjects", "name"]
      : event.pagePath.startsWith("/resources/subject/")
        ? ["subjects", "subject"]
        : {
            "Study materials": ["smfiles", "name"],
            Updates: ["updates", "title"],
            Resources: ["topics", "topic"],
          }[event.resourceType];
    if (
      event.resourceType === "Question papers" &&
      !event.pagePath.includes("/subject/")
    ) {
      const paper = await mongoose.connection
        .collection("qpimages")
        .findOne(
          { _id: new mongoose.Types.ObjectId(event.resourceId) },
          { projection: { subject: 1 } },
        );
      if (paper?.subject) {
        const subject = await mongoose.connection
          .collection("qpsubjects")
          .findOne({ _id: paper.subject }, { projection: { name: 1 } });
        return subject?.name;
      }
    }
    if (!lookup) return;
    const [collection, field] = lookup;
    const row = await mongoose.connection
      .collection(collection)
      .findOne(
        { _id: new mongoose.Types.ObjectId(event.resourceId) },
        { projection: { [field]: 1 } },
      );
    return row?.[field];
  }

  async function persist(event) {
    const expiresAt = Math.floor(event.timestamp / 1000) + retention * 86400;
    if (expiresAt <= Date.now() / 1000) return;
    const user = await mongoose.connection
      .collection("users")
      .findOne(
        { _id: new mongoose.Types.ObjectId(event.userId) },
        { projection: { name: 1, role: 1, profileimg: 1 } },
      );
    if (!user) return;
    const timestamp = new Date(event.timestamp).toISOString();
    const item = {
      ...event,
      timestamp,
      expiresAt,
      sortKey:
        timestamp +
        "#" +
        String(event.sequence).padStart(16, "0") +
        "#" +
        event.activityId,
      feed: "recent",
      searchText: (user.name + " " + event.userId).toLowerCase(),
      userName: user.name,
      profileImage: profileImageUrl(user.profileimg),
      resourceTitle: await resourceTitle(event),
    };
    await storeActivity(docClient, item, event.receivedAt ?? event.timestamp);
  }
  const finish = `
  if redis.call('LINDEX',KEYS[1],0) ~= ARGV[1] then return end
  if ARGV[2]=='failed' then
   redis.call('LPUSH',KEYS[2],ARGV[3])
   redis.call('LTRIM',KEYS[2],0,255)
  end
  redis.call('LPOP',KEYS[1])`;

  async function consume(shard) {
    const key = queueKey(shard);
    const raw = await redis.lindex(key, 0);
    if (!raw) return;
    const event = JSON.parse(raw);
    for (let attempt = 0; attempt < 6 && !stopping; attempt++) {
      try {
        await persist(event);
        await redis.eval(finish, 2, key, key + ":failed", raw, "ok", "");
        if (Date.now() - event.timestamp > 60000)
          console.warn(
            "Activity queue lag",
            shard,
            Date.now() - event.timestamp,
          );
        return;
      } catch (err) {
        console.error(
          "Activity processing failure",
          shard,
          err.name,
          attempt + 1,
        );
        if (attempt === 5)
          await redis.eval(
            finish,
            2,
            key,
            key + ":failed",
            raw,
            "failed",
            event.activityId,
          );
        else await delay(250 * 2 ** attempt);
      }
    }
  }
  async function run(lane) {
    while (!stopping) {
      if (process.env.ACTIVITY_TRACKING_ENABLED === "true") {
        for (
          let shard = lane;
          shard < shardCount && !stopping;
          shard += concurrency
        ) {
          try {
            await consume(shard);
          } catch (err) {
            console.error("Activity queue unavailable", err.name);
            break;
          }
        }
      }
      await delay(100);
    }
  }
  try {
    await Promise.all(Array.from({ length: concurrency }, (_, i) => run(i)));
  } finally {
    redis.disconnect();
    await mongoose.disconnect();
    docClient.destroy();
  }
}

main().catch((error) => {
  console.error(error.name, error.message);
  process.exit(1);
});
