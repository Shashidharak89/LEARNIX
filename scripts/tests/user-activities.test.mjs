import { URLSearchParams } from "node:url";
import { test } from "node:test";
import assert from "node:assert/strict";
import { access, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import Redis from "ioredis";
import { enqueue, enqueueScript } from "../../src/lib/activity/queue.mjs";
import { describeVisit } from "../../src/lib/activity/routes.mjs";
import {
  reportQuery,
  reportPage,
  summarize,
} from "../../src/lib/activity/report.mjs";

test("only recognized routes and resource identifiers enter the queue", () => {
  for (const path of [
    "/api/auth/refresh",
    "/resources?token=abc",
    "/admin/users/secret",
    "/materials/file.pdf",
    "/login",
  ])
    assert.equal(describeVisit(path), null);
  for (const path of [
    "/",
    "/admin",
    "/admin/users",
    "/qp",
    "/updates",
    "/resources",
    "/materials/2-0-official-1",
  ])
    assert.ok(describeVisit(path));
});
test("timeline uses indexed date bounds and pagination", async () => {
  const id = "a".repeat(24);
  const query = reportQuery(
    new URLSearchParams({
      user: id,
      search: "Ada",
      userRole: "admin",
      from: "2026-04-01",
    }),
  );
  assert.equal(query.ExpressionAttributeValues[":term"], "ada");
  assert.equal(query.ExpressionAttributeValues[":pk"], id);
  assert.equal(query.IndexName, undefined);
  const cursor = { userId: id, sortKey: "example" };
  const page = await reportPage(
    {
      send: async ({ input }) => {
        assert.equal(input.ScanIndexForward, false);
        return { Items: [], LastEvaluatedKey: cursor };
      },
    },
    query,
  );
  assert.deepEqual(JSON.parse(Buffer.from(page.cursor, "base64url")), cursor);
  await assert.rejects(
    reportPage(
      {
        send: async () => {
          throw Error("DynamoDB unavailable");
        },
      },
      query,
    ),
  );
  const row = {
    userId: id,
    userName: "Ada",
    timestamp: "2026-04-01T12:00:00.000Z",
    resourceType: "Updates",
    resourceId: id,
    pagePath: "/updates/" + id,
  };
  const summary = await summarize(
    { send: async () => ({ Items: [row, row] }) },
    query,
    "2026-04-01",
  );
  assert.equal(summary.total, 2);
  assert.equal(summary.unique, 1);
  assert.equal(summary.resources[0].count, 2);
});
test("Redis serializes concurrent requests and maintains a fixed deduplication window", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "learnix-activity-"));
  const path = join(dir, "redis.sock");
  const server = spawn(
    "redis-server",
    [
      "--port",
      "0",
      "--unixsocket",
      path,
      "--dir",
      dir,
      "--save",
      "",
      "--appendonly",
      "no",
    ],
    { stdio: "ignore" },
  );
  const closed = once(server, "exit");
  const db = new Redis({
    path,
    lazyConnect: true,
    retryStrategy: (n) => (n < 30 ? 20 : null),
  });
  db.on("error", () => {});
  t.after(async () => {
    db.disconnect();
    server.kill();
    await closed;
    await rm(dir, { recursive: true, force: true });
  });
  for (let i = 0; i < 100; i++) {
    try {
      await access(path);
      break;
    } catch {
      await delay(10);
    }
  }
  await db.connect();
  const push = (path, userId = "A") => enqueue(db, { pagePath: path, userId });
  const results = await Promise.all(
    Array.from({ length: 12 }, () => push("/qp")),
  );
  assert.equal(
    results.reduce((a, b) => a + b),
    1,
  );
  assert.equal(await push("/qp", "B"), 1);
  const [key] = await db.keys("*:last:A");
  await db.pexpire(key, 100);
  assert.equal(await push("/qp"), 0);
  assert.ok((await db.pttl(key)) <= 100);
  await delay(110);
  assert.equal(await push("/qp"), 1);
  assert.equal(await push("/materials"), 1);
  assert.equal(await push("/qp"), 1);
  assert.equal(await push("/qp"), 0);
  const queue = key.split(":last:")[0];
  assert.equal(
    await db.eval(
      enqueueScript,
      3,
      queue,
      key,
      queue + ":sequence",
      "/updates",
      "{}",
      1,
    ),
    -1,
  );
  assert.equal(await db.get(key), "/qp");
  const rows = (await db.lrange(queue, 0, -1))
    .map(JSON.parse)
    .filter((v) => v.userId === "A");
  assert.deepEqual(
    rows.map((v) => v.pagePath),
    ["/qp", "/qp", "/materials", "/qp"],
  );
  assert.equal(new Set(rows.map((v) => v.activityId)).size, 4);
});

test("retrying a successful write is idempotent and deletion fences late workers", async () => {
  const { storeActivity, eraseHistory } =
    await import("../../src/lib/activity/storage.mjs");
  const item = { userId: "A", sortKey: "2026-01-01#event" };
  const stored = new Map();
  let deletedAt = 0;
  const db = {
    send: async (command) => {
      const input = command.input;
      if (input.TransactItems) {
        const [{ ConditionCheck: check }, { Put: put }] = input.TransactItems;
        assert.equal(check.Key.sortKey, "!deleted");
        assert.equal(put.ConditionExpression, "attribute_not_exists(userId)");
        if (
          stored.has(put.Item.sortKey) ||
          deletedAt >= check.ExpressionAttributeValues[":t"]
        ) {
          throw Object.assign(Error(), {
            name: "TransactionCanceledException",
            CancellationReasons: [{ Code: "ConditionalCheckFailed" }],
          });
        }
        stored.set(put.Item.sortKey, put.Item);
      } else if (input.Item) deletedAt = input.Item.deletedAt;
      else if (input.Key) stored.delete(input.Key.sortKey);
      else return { Items: [...stored.values()] };
    },
  };
  await storeActivity(db, item, 1);
  await storeActivity(db, item, 1);
  assert.equal(stored.size, 1);
  await eraseHistory(db, item.userId);
  await storeActivity(db, item, 1);
  assert.equal(stored.size, 0);
  await assert.rejects(
    storeActivity(
      {
        send: () => {
          throw Error("timeout");
        },
      },
      item,
      1,
    ),
  );
});
