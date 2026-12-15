// Requires the AWS DynamoDB Local jar and its adjacent DynamoDBLocal_lib directory.
import assert from "node:assert/strict";
import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { URLSearchParams } from "node:url";
import {
  DynamoDBClient,
  ListTablesCommand,
  DescribeTimeToLiveCommand,
} from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import {
  reportPage,
  reportQuery,
  summarize,
} from "../../src/lib/activity/report.mjs";
import {
  storeActivity,
  eraseHistory,
  TableName,
} from "../../src/lib/activity/storage.mjs";

async function verify() {
  const jar = process.env.DYNAMODB_LOCAL_JAR;
  if (!jar) throw Error("Set DYNAMODB_LOCAL_JAR to the local test server jar");
  const port = process.env.ACTIVITY_TEST_PORT || "18457";
  const endpoint = "http://127.0.0.1:" + port;
  const credentials = { accessKeyId: "local", secretAccessKey: "local" };
  const client = new DynamoDBClient({
    endpoint,
    region: "us-east-1",
    credentials,
    maxAttempts: 1,
  });
  // Only use a server started by this test. Fail if another process owns the port.
  const net = await import("node:net");
  const probe = net.createServer();
  probe.listen(Number(port), "127.0.0.1");
  await once(probe, "listening");
  await new Promise((resolve) => probe.close(resolve));
  const temporaryDirectory = await mkdtemp(join(tmpdir(), "learnix-ddb-"));
  const server = spawn(
    process.env.JAVA_BIN || "java",
    [
      "-XX:ActiveProcessorCount=2",
      "-Djava.net.preferIPv4Stack=true",
      "-Djava.library.path=" + join(dirname(resolve(jar)), "DynamoDBLocal_lib"),
      "-jar",
      resolve(jar),
      "-inMemory",
      "-sharedDb",
      "-disableTelemetry",
      "-port",
      port,
    ],
    {
      stdio: "inherit",
      cwd: temporaryDirectory,
      env: {
        ...process.env,
        AWS_EC2_METADATA_DISABLED: "true",
        AWS_REGION: "us-east-1",
      },
    },
  );
  const closed = once(server, "exit");
  try {
    for (let attempt = 0; ; attempt++) {
      try {
        await client.send(new ListTablesCommand({}));
        break;
      } catch (err) {
        if (server.exitCode !== null || attempt >= 450) throw err;
        await delay(200);
      }
    }
    await promisify(execFile)(
      process.execPath,
      ["scripts/setup-user-activities.mjs"],
      {
        env: {
          ...process.env,
          AWS_ENDPOINT_URL_DYNAMODB: endpoint,
          AWS_ACCESS_KEY_ID: "local",
          AWS_SECRET_ACCESS_KEY: "local",
          AWS_REGION: "us-east-1",
        },
      },
    );
    const ttl = await client.send(new DescribeTimeToLiveCommand({ TableName }));
    assert.equal(ttl.TimeToLiveDescription.AttributeName, "expiresAt");
    const db = DynamoDBDocumentClient.from(client, {
      marshallOptions: { removeUndefinedValues: true },
    });
    const userId = "a".repeat(24),
      timestamp = new Date().toISOString();
    const row = {
      userId,
      activityId: "fixture",
      sortKey: timestamp + "#fixture",
      timestamp,
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
      feed: "recent",
      activityType: "open",
      userRole: "user",
      userName: "Ada",
      resourceId: "b".repeat(24),
      resourceType: "Resources",
      searchText: "ada " + userId,
      pagePath: "/resources/test",
    };
    const time = Date.now();
    await Promise.all([
      storeActivity(db, row, time),
      storeActivity(db, row, time),
    ]);
    const globalReport = reportQuery(
      new URLSearchParams({
        search: "Ada",
        activityType: "open",
        resourceType: "Resources",
        userRole: "user",
      }),
    );
    const profile = reportQuery(new URLSearchParams({ user: userId }));
    assert.equal((await reportPage(db, globalReport)).items.length, 1);
    assert.equal((await summarize(db, profile, timestamp)).unique, 1);
    await eraseHistory(db, userId);
    await storeActivity(db, row, time);
    assert.equal((await reportPage(db, profile)).items.length, 0);
    console.log(
      "DynamoDB Local table, TTL, filtered index query, idempotency and erasure passed.",
    );
  } finally {
    client.destroy();
    server.kill();
    await closed;
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
}
verify().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
