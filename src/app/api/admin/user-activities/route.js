import { verifyAdminOrSuperAdmin } from "@/lib/adminAuth";
import { connectDB } from "@/lib/db";
import { docClient } from "@/lib/dynamodb";
import { reportQuery, reportPage } from "@/lib/activity/report.mjs";

export async function GET(req) {
  const access = await verifyAdminOrSuperAdmin(req);
  if (!access.authorized) return access.response;
  const params = new URL(req.url).searchParams;
  let query, cursor;
  try {
    query = reportQuery(params);
    if (params.has("cursor")) {
      if (params.get("cursor").length > 1024) throw Error();
      cursor = JSON.parse(Buffer.from(params.get("cursor"), "base64url"));
      if (
        typeof cursor?.sortKey !== "string" ||
        typeof cursor?.userId !== "string"
      )
        throw Error();
    }
  } catch {
    return Response.json(
      { error: "Invalid activity filters" },
      { status: 400 },
    );
  }
  try {
    await connectDB();
    const result = await reportPage(docClient, query, cursor, 20);
    return Response.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("User activity query failed", {
      name: error?.name,
      message: error?.message,
      table: query.TableName,
      index: query.IndexName,
    });
    return Response.json(
      { error: "Unable to load activities" },
      { status: 503 },
    );
  }
}
