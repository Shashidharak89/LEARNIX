import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Topic from "@/models/Topic";
import Subject from "@/models/Subject";
import Update from "@/models/Update";
import SMFiles from "@/models/SMFiles";
import SMSubject from "@/models/SMSubject";
import SMCourse from "@/models/SMCourse";
import SMSemester from "@/models/SMSemester";
import QPImages from "@/models/QPImages";
import QPSubjects from "@/models/QPSubjects";
import QPCourse from "@/models/QPCourse";
import QPSemesters from "@/models/QPSemesters";
import QPExamType from "@/models/QPExamType";
import articles from "@/app/articles/articlesData.json";
import { isPublishedResource, resourceRevision } from "./resource-policy.mjs";
import { approvalCollectionName, extractionCollectionName, aiResourceEnabled } from "./resource-approval.mjs";
import { siteUrl } from "./site-url.mjs";
import { normalize, rankSearch } from "./global-search-query.mjs";

const maxCandidates = 1200;
const timeout = 3000;
const recent = (model, fields) => model.find().select(fields).sort({ _id: -1 }).limit(maxCandidates).maxTimeMS(timeout).lean();
const byId = (model, ids, fields) => model.find({ _id: { $in: ids } }).select(fields).maxTimeMS(timeout).lean();
const publicCatalogEntry = (row) => row && isPublishedResource(row) && row.published !== false &&
  row.isPublic !== false && row.published !== "draft" && row.status !== "draft";
const date = (value) => value instanceof Date ? value.toISOString() : value;
const description = (value) => String(value ?? "").replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim().slice(0, 260);

async function resources() {
  const topics = (await recent(Topic, "topic subjectId userId timestamp visibility")).filter(isPublishedResource);
  const ids = topics.map(({ _id }) => _id);
  const [subjects, settings] = await Promise.all([
    byId(Subject, topics.map(({ subjectId }) => subjectId), "subject userId visibility"),
    mongoose.connection.collection(approvalCollectionName).find({ _id: { $in: ids } }, {
      projection: { published: 1, revision: 1, aiAccessDisabled: 1, description: 1, course: 1, semester: 1, examType: 1, category: 1, topics: 1 }, maxTimeMS: timeout,
    }).toArray(),
  ]);
  const subjectMap = new Map(subjects.map((subject) => [String(subject._id), subject]));
  const settingMap = new Map(settings.map((setting) => [String(setting._id), setting]));
  return topics.flatMap((topic) => {
    const subject = subjectMap.get(String(topic.subjectId));
    const setting = settingMap.get(String(topic._id));
    if (!isPublishedResource(subject)) return [];
    const label = `${topic.topic} — ${subject.subject}`;
    const paper = /\b(?:question papers?|qp|pyq|mse|see|final exam)\b/i.test(label);
    const semester = normalize(label).match(/\b(\d+) sem(?:ester)?\b|\bsem(?:ester)? (\d+)\b/);
    return [{
      id: String(topic._id), title: topic.topic, subject: subject.subject,
      type: paper ? "question-paper" : "resource", sourceType: "resource",
      description: label, semester: semester?.[1] || semester?.[2],
      published: date(topic.timestamp), url: siteUrl(`/resources/${topic._id}`),
      aiEnabled: aiResourceEnabled(setting), setting,
    }];
  });
}

async function addResourceText(rows, query) {
  const collection = mongoose.connection.collection(extractionCollectionName);
  const regex = query.terms.map((term) => new RegExp(term, "i"));
  const ids = rows.filter(({ aiEnabled, setting }) => aiEnabled && setting?.published === true).map(({ id }) => new mongoose.Types.ObjectId(id));
  // Limit transcript candidates before reading their text from MongoDB.
  const extracted = ids.length && regex.length ? await collection.find({ _id: { $in: ids }, status: "complete", text: { $in: regex } },
    { projection: { revision: 1, text: 1 }, maxTimeMS: timeout }).limit(80).toArray() : [];
  const candidates = new Map(extracted.map((item) => [String(item._id), item]));
  const selected = rows.filter((row) => candidates.has(row.id) || row.setting?.published === true);
  if (!selected.length) return;
  const topics = await byId(Topic, selected.map(({ id }) => id), "topic subjectId userId timestamp visibility content images downloadlink");
  const subjects = await byId(Subject, topics.map(({ subjectId }) => subjectId), "subject userId visibility");
  const subjectMap = new Map(subjects.map((subject) => [String(subject._id), subject]));
  const topicMap = new Map(topics.map((topic) => [String(topic._id), topic]));
  for (const row of selected) {
    const topic = topicMap.get(row.id);
    const subject = topic && subjectMap.get(String(topic.subjectId));
    if (!isPublishedResource(topic) || !isPublishedResource(subject)) continue;
    const revision = resourceRevision(topic, subject);
    const record = candidates.get(row.id);
    if (row.aiEnabled && record?.revision === revision) row.searchText = record.text;
    if (row.setting?.published === true && row.setting.revision === revision) {
      const { course, semester, examType, category, topics: keywords } = row.setting;
      Object.assign(row, { description: description(row.setting.description) || row.description,
        course, semester: semester || row.semester, exam: examType, keywords });
      if (/question paper/i.test(category ?? "")) row.type = "question-paper";
    }
  }
}

async function materials() {
  const files = await recent(SMFiles, "name sub keywords createdAt visibility status isPublic published");
  const subjects = await byId(SMSubject, files.map(({ sub }) => sub).filter(Boolean), "name course sem keywords visibility status isPublic published")
    .populate({ path: "course", model: SMCourse, select: "name" }).populate({ path: "sem", model: SMSemester, select: "sem" });
  const map = new Map(subjects.map((subject) => [String(subject._id), subject]));
  return files.flatMap((file) => {
    const subject = map.get(String(file.sub));
    if (!publicCatalogEntry(file) || !publicCatalogEntry(subject)) return [];
    return [{ id: String(file._id), title: file.name || subject.name, type: "study-material", subject: subject.name,
      description: `Study material for ${subject.name}`, course: subject.course?.name, semester: subject.sem?.sem,
      keywords: [...(file.keywords ?? []), ...(subject.keywords ?? [])], published: date(file.createdAt),
      url: siteUrl(`/materials/share?file=${file._id}`) }];
  });
}

async function papers() {
  const files = await recent(QPImages, "subject examtype keywords createdAt visibility status isPublic published")
    .populate({ path: "examtype", model: QPExamType, select: "name keywords" });
  const subjects = await byId(QPSubjects, files.map(({ subject }) => subject).filter(Boolean), "name course semester keywords visibility status isPublic published")
    .populate({ path: "course", model: QPCourse, select: "name" }).populate({ path: "semester", model: QPSemesters, select: "semesterNumber" });
  const map = new Map(subjects.map((subject) => [String(subject._id), subject]));
  // The existing route represents a subject collection, so merge exam names into that result.
  const groups = new Map();
  for (const file of files) {
    const subject = map.get(String(file.subject));
    if (!publicCatalogEntry(file) || !publicCatalogEntry(subject)) continue;
    const id = String(subject._id);
    if (!groups.has(id)) groups.set(id, { id, title: `${subject.name} question papers`, type: "question-paper", subject: subject.name,
      course: subject.course?.name, semester: subject.semester?.semesterNumber, published: date(file.createdAt),
      keywords: [...(subject.keywords ?? [])], exams: new Set(), url: siteUrl(`/qp/subject/${id}`) });
    const group = groups.get(id);
    if (file.examtype?.name) group.exams.add(file.examtype.name);
    group.keywords.push(...(file.keywords ?? []), ...(file.examtype?.keywords ?? []));
  }
  return [...groups.values()].map(({ exams, ...row }) => ({ ...row, keywords: [...new Set(row.keywords)],
    exam: [...exams].join(", "), description: description([...exams].join(", ")) || `Question papers for ${row.subject}` }));
}

async function updates() {
  return (await recent(Update, "title content visibility createdAt updatedAt")).filter(isPublishedResource).map((item) => ({
    id: String(item._id), title: item.title, type: "update", description: description(item.content),
    searchText: item.content, published: date(item.createdAt), modified: date(item.updatedAt), url: siteUrl(`/updates/${item._id}`),
  }));
}

export async function searchPublicContent(query, { excludeAiOptOut = false } = {}) {
  const sources = [];
  if (!query.type || ["resource", "question-paper"].includes(query.type)) sources.push(async () => {
    const rows = await resources();
    await addResourceText(rows, query).catch(() => console.warn("Search resource metadata unavailable"));
    return rows.filter((row) => !excludeAiOptOut || row.aiEnabled).map((row) => {
      const publicRow = { ...row };
      delete publicRow.setting;
      delete publicRow.aiEnabled;
      return publicRow;
    });
  });
  if (!query.type || query.type === "study-material") sources.push(materials);
  if (!query.type || query.type === "question-paper") sources.push(papers);
  if (!query.type || query.type === "update") sources.push(updates);
  const local = !query.type || query.type === "article" ? articles.map((item) => ({
    id: item.id, title: item.title, type: "article", description: item.description, searchText: item.content,
    published: item.date, url: siteUrl(`/articles/${encodeURIComponent(item.id)}`),
  })) : [];
  if (sources.length) await connectDB();
  const results = mongoose.connection.readyState === 1 ? await Promise.allSettled(sources.map((source) => source())) : [];
  const candidates = [...local, ...results.flatMap((result) => result.status === "fulfilled" ? result.value : [])];
  const ranked = rankSearch(candidates, query);
  const limit = 20;
  const offset = (query.page - 1) * limit;
  return { rows: ranked.slice(offset, offset + limit), total: ranked.length,
    incomplete: Boolean(sources.length && (results.length !== sources.length || results.some(({ status }) => status === "rejected"))) };
}

export async function listPublicUpdateUrls() {
  await connectDB();
  if (mongoose.connection.readyState !== 1) return [];
  return (await Update.find({ $or: [{ visibility: "public" }, { visibility: { $exists: false } }] })
    .select("updatedAt").sort({ _id: -1 }).limit(10000).maxTimeMS(timeout).lean())
    .map((row) => ({ url: siteUrl(`/updates/${row._id}`), lastModified: row.updatedAt }));
}
