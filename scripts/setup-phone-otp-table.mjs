import {
  CreateTableCommand,
  DescribeTableCommand,
  DynamoDBClient,
  UpdateTimeToLiveCommand,
  waitUntilTableExists,
} from "@aws-sdk/client-dynamodb";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());

const tableName = process.env.DYNAMODB_PHONE_OTP_DAILY_TABLE || "LearnixPhoneOtpDaily";
const client = new DynamoDBClient({
  region: process.env.AWS_REGION || "ap-south-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
  },
});

async function setupPhoneOtpTable() {
  try {
    await client.send(new DescribeTableCommand({ TableName: tableName }));
    console.log(`DynamoDB table ${tableName} already exists.`);
  } catch (error) {
    if (error?.name !== "ResourceNotFoundException") throw error;
    await client.send(new CreateTableCommand({
      TableName: tableName,
      KeySchema: [
        { AttributeName: "id", KeyType: "HASH" },
        { AttributeName: "reservationId", KeyType: "RANGE" },
      ],
      AttributeDefinitions: [
        { AttributeName: "id", AttributeType: "S" },
        { AttributeName: "reservationId", AttributeType: "S" },
      ],
      BillingMode: "PAY_PER_REQUEST",
    }));
    await waitUntilTableExists({ client, maxWaitTime: 60 }, { TableName: tableName });
    console.log(`DynamoDB table ${tableName} is ready.`);
  }

  await client.send(new UpdateTimeToLiveCommand({
    TableName: tableName,
    TimeToLiveSpecification: { AttributeName: "expiresAt", Enabled: true },
  }));
}

setupPhoneOtpTable().catch((error) => {
  console.error("Could not set up the Phone OTP table:", error);
  process.exit(1);
});
