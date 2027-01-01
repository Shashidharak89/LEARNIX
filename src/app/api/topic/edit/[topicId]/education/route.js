import { protectAcademic } from "@/lib/academic-access";
import { NextResponse } from "next/server";
import { connectResourceDB } from "@/lib/resource-crawler-data.mjs";
import { resolveAuthenticatedUser } from "@/lib/authUser";
import { resourceIdPattern } from "@/lib/resource-policy.mjs";
import { parseResourceEducation } from "@/lib/resource-education.mjs";
import Topic from "@/models/Topic";
import articles from "@/app/articles/articlesData.json";

const publishedIds = new Set(articles.map(({ id }) => id));
const reply = (body, status = 200) => NextResponse.json(body, {
  status, headers: { "Cache-Control": "private, no-store" },
});

async function handle(req, { params }, update) {
  try {
    if (!req.headers.get("authorization")?.startsWith("Bearer ")) return reply({ error: "Sign in to continue." }, 401);
    await connectResourceDB();
    const caller = await resolveAuthenticatedUser(req);
    if (!caller) return reply({ error: "Sign in to continue." }, 401);
    const { topicId } = await params;
    if (!resourceIdPattern.test(topicId)) return reply({ error: "Resource not found." }, 404);
    const filter = { _id: topicId };
    if (!["admin", "superadmin"].includes(caller.role)) filter.userId = caller._id;
    if (!update) {
      const resource = await Topic.findOne(filter).select("_id education").lean();
      return resource ? reply({ education: resource.education || {} }) : reply({ error: "Resource not found." }, 404);
    }
    let education;
    try {
      education = parseResourceEducation(await req.json(), publishedIds);
    } catch (error) {
      return reply({ error: error instanceof SyntaxError ? "Invalid request body." : error.message }, 400);
    }
    const operation = Object.keys(education).length ? { $set: { education } } : { $unset: { education: 1 } };
    const result = await Topic.updateOne(filter, operation);
    return result.matchedCount ? reply({ education }) : reply({ error: "Resource not found." }, 404);
  } catch {
    return reply({ error: "Could not load or save educational information." }, 500);
  }
}

export const GET = (req, context) => handle(req, context, false);
const handlePut = (req, context) => handle(req, context, true);

export const PUT = protectAcademic(handlePut, { write: true });
