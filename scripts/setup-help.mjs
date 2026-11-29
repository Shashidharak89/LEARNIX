import nextEnv from "@next/env";
import { DynamoDBClient, CreateTableCommand, waitUntilTableExists } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
nextEnv.loadEnvConfig(process.cwd());
const client = new DynamoDBClient({ region: process.env.AWS_REGION || "ap-south-1" });
const db = DynamoDBDocumentClient.from(client);
const categories = process.env.DYNAMODB_HELP_CATEGORIES_TABLE || "LearnixHelpCategories";
for (const TableName of [categories, process.env.DYNAMODB_HELP_TABLE || "LearnixHelp"]) {
  try {
    await client.send(new CreateTableCommand({ TableName, BillingMode:"PAY_PER_REQUEST", KeySchema:[{AttributeName:"id",KeyType:"HASH"}], AttributeDefinitions:[{AttributeName:"id",AttributeType:"S"}] }));
  } catch (error) { if (error.name !== "ResourceInUseException") throw error; }
  await waitUntilTableExists({client,maxWaitTime:120},{TableName});
}
const pages = `
/|Home
/updates|Updates|news,announcements
/updates/[id]|Update details
/upload/updates|Manage updates
/resources|Resources|rsrc,resource
/resources/[id]|Resource topic
/resources/subject/[subjectid]|Subject resources
/resources/upload|Upload resources
/upload/topic/edit/[topicId]|Edit topic
/qp|Question papers|qp,exam papers
/qp/[id]|Question paper details
/qp/subject/[id]|Subject question papers
/qp/query/[subject]|Question paper search
/qp/filter|Question paper filters
/qp/compiled|Compiled question papers
/materials|Study materials
/materials/share|Shared study materials
/learn-later|Learn later|bookmarks
/keep|Keep|notes
/workspace|My workspace
/profile|My profile
/settings|Settings
/settings/login-info|Signed-in devices
/settings/profile-picture|Profile picture
/settings/display-name|Display name
/settings/password|Change password
/login|Sign in
/login/otp|Email OTP
/login/otp/verify|Verify OTP
/login/reset-password|Reset password
/search|Search
/search/[usn]|User search result
/users|Users
/users/[usn]|Public profile
/chat|Messages
/chat/[userId]|Conversation
/articles|Articles
/articles/[id]|Article details
/learn|Learn
/learn/quiz|Quizzes
/learn/quiz/daily|Daily quiz
/learn/quiz/quizdeck|Quiz deck
/learn/quiz/[conceptId]|Concept quiz
/learnix-code|Learnix Code
/learnix-code/problems|Coding problems
/learnix-code/problems/[problemid]|Coding problem details
/learnix-code/compiler|Code compiler
/tools|Tools
/public-texts|Public texts
/reviews/[topicId]|Topic reviews
/feedback|Feedback
/report-content|Report content
/help|Help
`.trim().split("\n");
for (const line of pages) {
  const [route,name,aliases=""] = line.split("|");
  const now = new Date().toISOString();
  try {
    await db.send(new PutCommand({TableName:categories,Item:{id:route,name,route,keywords:[name.toLowerCase(),...aliases.split(",").filter(Boolean)],createdAt:now,updatedAt:now,recordCount:0},ConditionExpression:"attribute_not_exists(id)"}));
  } catch (error) { if (error.name !== "ConditionalCheckFailedException") throw error; }
}
console.log("Help tables and categories are ready.");
