import { createHash, randomUUID } from "node:crypto";
import { GetCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { NextResponse } from "next/server";
import { verifyAdminOrSuperAdmin } from "@/lib/adminAuth";
import { docClient, PHONE_OTP_DAILY_TABLE } from "@/lib/dynamodb";
import { isValidDateId } from "@/lib/pageVisits";

export const dynamic = "force-dynamic";

const DAILY_LIMIT = 9;
const SUMMARY_ROW = "SUMMARY";

function learnixDayBounds(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const date = `${values.year}-${values.month}-${values.day}`;
  const localMidnight = new Date(`${date}T00:00:00+05:30`);
  const nextMidnight = new Date(localMidnight.getTime() + 86400000);
  return { date, expiresAt: Math.floor((nextMidnight.getTime() + 30 * 86400000) / 1000) };
}

async function readSummary(date) {
  const result = await docClient.send(new GetCommand({
    TableName: PHONE_OTP_DAILY_TABLE,
    Key: { id: date, reservationId: SUMMARY_ROW },
    ConsistentRead: true,
  }));
  const item = result.Item || {};
  return {
    date,
    limit: DAILY_LIMIT,
    sent: Math.max(0, Number(item.successCount) || 0),
    reserved: Math.max(0, (Number(item.usedCount) || 0) - (Number(item.successCount) || 0)),
    history: Array.isArray(item.sendHistory)
      ? item.sendHistory.slice().sort((a, b) => String(b.sentAt || "").localeCompare(String(a.sentAt || "")))
      : [],
  };
}

function tableUnavailable(error) {
  return error?.name === "ResourceNotFoundException";
}

export async function GET(req) {
  try {
    const authCheck = await verifyAdminOrSuperAdmin(req);
    if (!authCheck.authorized) return authCheck.response;
    const { searchParams } = new URL(req.url);
    const requestedDate = searchParams.get("date") || learnixDayBounds().date;
    if (!isValidDateId(requestedDate)) {
      return NextResponse.json({ error: "Date must use YYYY-MM-DD format." }, { status: 400 });
    }
    return NextResponse.json({ success: true, ...(await readSummary(requestedDate)) });
  } catch (error) {
    console.error("GET /api/admin/phone-otp error:", error);
    if (tableUnavailable(error)) {
      return NextResponse.json({ error: "Phone OTP usage storage is not set up. Run npm run setup:phone-otp." }, { status: 503 });
    }
    return NextResponse.json({ error: "Could not load today's OTP usage." }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const authCheck = await verifyAdminOrSuperAdmin(req);
    if (!authCheck.authorized) return authCheck.response;

    const body = await req.json();
    const action = body?.action;
    const today = learnixDayBounds();

    if (action === "reserve") {
      const { date, expiresAt } = today;
      const phoneNumber = String(body?.phoneNumber || "").replace(/[\s()-]/g, "");
      if (!/^\+91[6-9]\d{9}$/.test(phoneNumber)) {
        return NextResponse.json({ error: "Enter a valid Indian mobile number before requesting an OTP." }, { status: 400 });
      }
      const reservationId = randomUUID();
      try {
        await docClient.send(new TransactWriteCommand({
          TransactItems: [
            {
              Update: {
                TableName: PHONE_OTP_DAILY_TABLE,
                Key: { id: date, reservationId: SUMMARY_ROW },
                UpdateExpression: "SET #used = if_not_exists(#used, :zero) + :one, #success = if_not_exists(#success, :zero)",
                ConditionExpression: "attribute_not_exists(#used) OR #used < :limit",
                ExpressionAttributeNames: { "#used": "usedCount", "#success": "successCount" },
                ExpressionAttributeValues: { ":zero": 0, ":one": 1, ":limit": DAILY_LIMIT },
              },
            },
            {
              Put: {
                TableName: PHONE_OTP_DAILY_TABLE,
                Item: {
                  id: date,
                  reservationId,
                  status: "pending",
                  ownerId: String(authCheck.caller?._id || authCheck.caller?.id || ""),
                  phoneHash: createHash("sha256").update(phoneNumber).digest("hex"),
                  expiresAt,
                },
                ConditionExpression: "attribute_not_exists(id) AND attribute_not_exists(reservationId)",
              },
            },
          ],
        }));
        return NextResponse.json({ success: true, date, reservationId, ...(await readSummary(date)) });
      } catch (error) {
        if (error?.name === "TransactionCanceledException") {
          const summary = await readSummary(date);
          if (summary.sent + summary.reserved >= DAILY_LIMIT) {
            return NextResponse.json({ error: "The daily limit of 9 successfully sent OTPs has been reached.", ...summary }, { status: 429 });
          }
        }
        throw error;
      }
    }

    const date = typeof body?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : today.date;
    const expiresAt = today.expiresAt;
    const reservationId = typeof body?.reservationId === "string" ? body.reservationId : "";
    if (!/^[0-9a-f-]{36}$/i.test(reservationId)) {
      return NextResponse.json({ error: "A valid OTP reservation is required." }, { status: 400 });
    }

    const existing = await docClient.send(new GetCommand({
      TableName: PHONE_OTP_DAILY_TABLE,
      Key: { id: date, reservationId },
      ConsistentRead: true,
    }));
    const reservation = existing.Item;
    if (!reservation) return NextResponse.json({ error: "OTP reservation expired or was not found." }, { status: 409 });
    const ownerId = String(authCheck.caller?._id || authCheck.caller?.id || "");
    if (!ownerId || reservation.ownerId !== ownerId) {
      return NextResponse.json({ error: "This OTP reservation belongs to another admin session." }, { status: 403 });
    }
    const phoneNumber = String(body?.phoneNumber || "").replace(/[\s()-]/g, "");
    if (action === "commit" && (!/^\+91[6-9]\d{9}$/.test(phoneNumber)
      || createHash("sha256").update(phoneNumber).digest("hex") !== reservation.phoneHash)) {
      return NextResponse.json({ error: "The sent phone number does not match its OTP reservation." }, { status: 400 });
    }

    if (action === "commit" && reservation.status === "committed") {
      return NextResponse.json({ success: true, ...(await readSummary(date)) });
    }
    if (action === "release" && reservation.status === "released") {
      return NextResponse.json({ success: true, ...(await readSummary(date)) });
    }
    if (reservation.status !== "pending" || !["commit", "release"].includes(action)) {
      return NextResponse.json({ error: "This OTP reservation cannot be updated." }, { status: 409 });
    }

    const isCommit = action === "commit";
    await docClient.send(new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: PHONE_OTP_DAILY_TABLE,
            Key: { id: date, reservationId: SUMMARY_ROW },
            UpdateExpression: isCommit
              ? "SET #success = if_not_exists(#success, :zero) + :one, #history = list_append(if_not_exists(#history, :empty), :entry)"
              : "SET #used = #used - :one",
            ConditionExpression: isCommit ? "#used >= #success" : "#used > :zero",
            ExpressionAttributeNames: isCommit
              ? { "#used": "usedCount", "#success": "successCount", "#history": "sendHistory" }
              : { "#used": "usedCount" },
            ExpressionAttributeValues: isCommit
              ? {
                ":zero": 0,
                ":one": 1,
                ":empty": [],
                ":entry": [{
                  phoneNumber,
                  sentAt: new Date().toISOString(),
                  adminId: ownerId,
                  adminName: String(authCheck.caller?.name || authCheck.caller?.username || ""),
                  adminUsn: String(authCheck.caller?.usn || ""),
                  status: "sent",
                }],
              }
              : { ":zero": 0, ":one": 1 },
          },
        },
        {
          Update: {
            TableName: PHONE_OTP_DAILY_TABLE,
            Key: { id: date, reservationId },
            UpdateExpression: "SET #status = :next, expiresAt = :expires",
            ConditionExpression: "#status = :pending",
            ExpressionAttributeNames: { "#status": "status" },
            ExpressionAttributeValues: {
              ":next": isCommit ? "committed" : "released",
              ":pending": "pending",
              ":expires": expiresAt,
            },
          },
        },
      ],
    }));

    return NextResponse.json({ success: true, ...(await readSummary(date)) });
  } catch (error) {
    console.error("POST /api/admin/phone-otp error:", error);
    if (tableUnavailable(error)) {
      return NextResponse.json({ error: "Phone OTP usage storage is not set up. Run npm run setup:phone-otp." }, { status: 503 });
    }
    return NextResponse.json({ error: "Could not update today's OTP usage." }, { status: 500 });
  }
}
