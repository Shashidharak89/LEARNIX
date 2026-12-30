import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { publicSubjectFilter } from "@/lib/resource-discovery";
import { publicVisibility } from "@/lib/resource-policy.mjs";
import { siteUrl } from "@/lib/site-url.mjs";
import Topic from "@/models/Topic";
import Update from "@/models/Update";
import SMSubject from "@/models/SMSubject";
import SMSemester from "@/models/SMSemester";
import SMCourse from "@/models/SMCourse";
import SMCollege from "@/models/SMCollege";
import QPSubjects from "@/models/QPSubjects";
import articlesData from "@/app/articles/articlesData.json";

const fail = (status, error) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
export async function GET(request) {
  const url = new URL(request.url);
  const id = (url.searchParams.get("id") || "").trim();
  const resourceType = (url.searchParams.get("resourceType") || "").trim();
  if (!id || id.length > 128 || !["resource", "update", "material", "question_paper", "article"].includes(resourceType)) return fail(400, "Provide a result ID and supported resourceType.");
  try {
    if (resourceType === "article") {
      const item = articlesData.find((article) => String(article.id) === id);
      if (!item) return fail(404, "Public record not found.");
      return NextResponse.json({ id, title: item.title, resourceType, canonicalUrl: siteUrl(`/articles/${encodeURIComponent(id)}`), description: item.description || "", publicationDate: item.date || null }, { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=3600" } });
    }
    if (!mongoose.isValidObjectId(id)) return fail(404, "Public record not found.");
    await connectDB();
    let record;
    let output;
    if (resourceType === "resource") {
      record = await Topic.findOne({ _id: id, $and: [publicVisibility, await publicSubjectFilter()] }).select("topic subjectName description content timestamp").lean();
      if (!record) return fail(404, "Public record not found.");
      output = { id, title: record.topic || "Untitled", resourceType, canonicalUrl: siteUrl(`/resources/${id}`), description: String(record.description || record.content || "").slice(0, 1000), subject: record.subjectName || "", publicationDate: record.timestamp || null };
    } else if (resourceType === "update") {
      record = await Update.findOne({ _id: id, ...publicVisibility }).select("title content createdAt").lean();
      if (!record) return fail(404, "Public record not found.");
      output = { id, title: record.title || "Untitled", resourceType, canonicalUrl: siteUrl(`/updates/${id}`), description: String(record.content || "").slice(0, 1000), publicationDate: record.createdAt || null };
    } else if (resourceType === "material") {
      record = await SMSubject.findById(id).populate({ path: "course", model: SMCourse }).populate({ path: "college", model: SMCollege }).populate({ path: "sem", model: SMSemester }).populate({ path: "batch" }).lean();
      if (!record) return fail(404, "Public record not found.");
      const title = record.name || "Untitled subject";
      output = { id, title, resourceType, canonicalUrl: siteUrl(`/materials?q=${encodeURIComponent(title)}`), subject: title, metadata: { semester: record.sem?.sem ? `Semester ${record.sem.sem}` : "", course: record.course?.name || "", college: record.college?.name || "" }, publicationDate: record.createdAt || null };
    } else {
      record = await QPSubjects.findById(id).select("name keywords createdAt").lean();
      if (!record) return fail(404, "Public record not found.");
      const title = record.name || "Untitled question paper subject";
      output = { id, title, resourceType, canonicalUrl: siteUrl(`/qp/${id}`), subject: title, metadata: { keywords: record.keywords || [] }, publicationDate: record.createdAt || null };
    }
    return NextResponse.json(output, { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } });
  } catch {
    return fail(503, "Public record lookup is temporarily unavailable.");
  }
}
