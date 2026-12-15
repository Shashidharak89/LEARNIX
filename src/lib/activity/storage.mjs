import {
  TransactWriteCommand,
  DeleteCommand,
  PutCommand,
  QueryCommand,
} from "@aws-sdk/lib-dynamodb";

export const TableName =
  process.env.DYNAMODB_USER_ACTIVITIES_TABLE || "LearnixUserActivities";
export async function eraseHistory(client, userId) {
  // Fence in-flight writes before querying the strongly consistent user partition.
  await client.send(
    new PutCommand({
      TableName,
      Item: { userId, sortKey: "!deleted", deletedAt: Date.now() },
    }),
  );
  let cursor;
  do {
    const page = await client.send(
      new QueryCommand({
        TableName,
        ConsistentRead: true,
        KeyConditionExpression: "userId = :u AND begins_with(sortKey, :prefix)",
        ExpressionAttributeValues: { ":u": userId, ":prefix": "2" },
        ProjectionExpression: "sortKey",
        ExclusiveStartKey: cursor,
        Limit: 50,
      }),
    );
    await Promise.all(
      page.Items.map(({ sortKey }) =>
        client.send(new DeleteCommand({ TableName, Key: { userId, sortKey } })),
      ),
    );
    cursor = page.LastEvaluatedKey;
  } while (cursor);
}

export async function storeActivity(client, item, receivedAt) {
  try {
    await client.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            ConditionCheck: {
              TableName,
              Key: { userId: item.userId, sortKey: "!deleted" },
              ConditionExpression:
                "attribute_not_exists(userId) OR deletedAt < :t",
              ExpressionAttributeValues: { ":t": receivedAt },
            },
          },
          {
            Put: {
              TableName,
              Item: item,
              ConditionExpression: "attribute_not_exists(userId)",
            },
          },
        ],
      }),
    );
  } catch (err) {
    if (
      err.name !== "TransactionCanceledException" ||
      !err.CancellationReasons?.some((r) => r.Code === "ConditionalCheckFailed")
    )
      throw err;
  }
}
