import { GetCommand } from "@aws-sdk/lib-dynamodb";
import { NextResponse } from "next/server";
import { verifyAdminOrSuperAdmin } from "@/lib/adminAuth";
import { docClient, PAGE_VISITS_TABLE } from "@/lib/dynamodb";
import { getLearnixDateId, isValidDateId } from "@/lib/pageVisits";

export const dynamic = "force-dynamic";

function shiftDateId(dateId, amount) {
  const date = new Date(`${dateId}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

async function getRangeData(startDate, endDate) {
  const dayIds = [];
  for (let date = startDate; date <= endDate; date = shiftDateId(date, 1)) dayIds.push(date);

  const records = [];
  for (let index = 0; index < dayIds.length; index += 10) {
    const batch = dayIds.slice(index, index + 10);
    const results = await Promise.all(batch.map((date) => docClient.send(new GetCommand({
      TableName: PAGE_VISITS_TABLE,
      Key: { id: date },
      ConsistentRead: true,
    }))));
    records.push(...results);
  }

  const routes = new Set();
  const days = dayIds.map((date, index) => {
    const visits = Array.isArray(records[index]?.Item?.visits) ? records[index].Item.visits : [];
    visits.forEach((visit) => routes.add(visit.pageurl));
    return { date, visits };
  });

  return {
    success: true,
    startDate,
    endDate,
    routes: [...routes].sort((a, b) => a.localeCompare(b)),
    days,
    totalVisits: days.reduce((sum, day) => sum + day.visits.reduce((daySum, visit) => daySum + Math.max(0, Number(visit.count) || 0), 0), 0),
  };
}

export async function GET(req) {
  try {
    const authCheck = await verifyAdminOrSuperAdmin(req);
    if (!authCheck.authorized) return authCheck.response;

    const { searchParams } = new URL(req.url);
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    if (startDate || endDate) {
      if (!startDate || !endDate || !isValidDateId(startDate) || !isValidDateId(endDate) || endDate < startDate) {
        return NextResponse.json({ error: "A valid startDate and endDate are required." }, { status: 400 });
      }
      const rangeLength = (Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86400000 + 1;
      if (rangeLength > 365) {
        return NextResponse.json({ error: "Date ranges are limited to 365 days." }, { status: 400 });
      }
      return NextResponse.json(await getRangeData(startDate, endDate));
    }

    const requestedDate = searchParams.get("date") || getLearnixDateId();
    if (!isValidDateId(requestedDate)) {
      return NextResponse.json({ error: "Date must use YYYY-MM-DD format." }, { status: 400 });
    }

    const result = await docClient.send(new GetCommand({
      TableName: PAGE_VISITS_TABLE,
      Key: { id: requestedDate },
      ConsistentRead: true,
    }));
    const visits = Array.isArray(result.Item?.visits) ? result.Item.visits : [];

    return NextResponse.json({
      success: true,
      date: requestedDate,
      timestamp: result.Item?.timestamp || null,
      updatedAt: result.Item?.updatedAt || null,
      totalVisits: visits.reduce((total, visit) => total + Math.max(0, Number(visit.count) || 0), 0),
      pageCount: visits.length,
      visits: visits.slice().sort((a, b) => Number(b.count || 0) - Number(a.count || 0)),
    });
  } catch (error) {
    console.error("GET /api/admin/page-visits error:", error);
    if (error?.name === "ResourceNotFoundException") {
      return NextResponse.json(
        { error: "The Page Visits DynamoDB table is missing. Run npm run setup:page-visits." },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: "Failed to fetch page visits." }, { status: 500 });
  }
}
