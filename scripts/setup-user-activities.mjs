import nextEnv from "@next/env";
import {
  CreateTableCommand,
  DescribeTimeToLiveCommand,
  UpdateTimeToLiveCommand,
  waitUntilTableExists,
} from "@aws-sdk/client-dynamodb";
async function main() {
  nextEnv.loadEnvConfig(process.cwd());
  const { rawDynamoClient: client } = await import("../src/lib/dynamodb.js");
  const { TableName } = await import("../src/lib/activity/storage.mjs");
  const schema = (partition) => [
    { AttributeName: partition, KeyType: "HASH" },
    { AttributeName: "sortKey", KeyType: "RANGE" },
  ];
  try {
    await client.send(
      new CreateTableCommand({
        TableName,
        BillingMode: "PAY_PER_REQUEST",
        AttributeDefinitions: ["userId", "sortKey", "feed"].map(
          (AttributeName) => ({ AttributeName, AttributeType: "S" }),
        ),
        KeySchema: schema("userId"),
        GlobalSecondaryIndexes: [
          {
            IndexName: "recent",
            KeySchema: schema("feed"),
            Projection: { ProjectionType: "ALL" },
          },
        ],
      }),
    );
  } catch (err) {
    if (err.name !== "ResourceInUseException") throw err;
  }
  await waitUntilTableExists({ client, maxWaitTime: 180 }, { TableName });
  const ttl = await client.send(new DescribeTimeToLiveCommand({ TableName }));
  if (ttl.TimeToLiveDescription.TimeToLiveStatus === "DISABLED")
    await client.send(
      new UpdateTimeToLiveCommand({
        TableName,
        TimeToLiveSpecification: { Enabled: true, AttributeName: "expiresAt" },
      }),
    );
}

main().catch((error) => {
  console.error(error.name, error.message);
  process.exit(1);
});
