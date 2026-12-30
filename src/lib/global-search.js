import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Update from "@/models/Update";
import articles from "@/app/articles/articlesData.json";
import { publicVisibility, resourceRevision } from "./resource-policy.mjs";
import { approvalCollectionName, extractionCollectionName, aiResourceEnabled } from "./resource-approval.mjs";
import { siteUrl } from "./site-url.mjs";
import { normalize, rankSearch } from "./global-search-query.mjs";
import { candidatePipeline, inverse, join, optionalJoin, publicCatalog, rankCandidates, textFilter } from "./global-search-pipeline.mjs";

const timeout = 5000;
const collection = (name) => mongoose.connection.collection(name);
const read = (name, filter, projection) =>
  collection(name).find(filter, { projection, maxTimeMS: timeout }).toArray();
const aggregate = (name, pipeline) =>
  collection(name).aggregate(pipeline, { maxTimeMS: timeout, allowDiskUse: true }).toArray();
const date = (value) => value instanceof Date ? value.toISOString() : value;
const description = (value) => String(value ?? "").replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim().slice(0, 260);

async function currentApprovals(ids) {
  if (!ids.length) return [];
  const approvals = await read(approvalCollectionName, { _id: { $in: ids }, published: true },
    { revision: 1, aiAccessDisabled: 1, description: 1, course: 1, semester: 1, examType: 1, category: 1, topics: 1 });
  if (!approvals.length) return [];
  const topics = await read("topics", { _id: { $in: approvals.map(({ _id }) => _id) }, ...publicVisibility },
    { topic: 1, subjectId: 1, userId: 1, timestamp: 1, content: 1, images: 1, downloadlink: 1 });
  const subjects = await read("subjects", { _id: { $in: topics.map(({ subjectId }) => subjectId) }, ...publicVisibility },
    { subject: 1, userId: 1 });
  const topicMap = new Map(topics.map((topic) => [String(topic._id), topic]));
  const subjectMap = new Map(subjects.map((subject) => [String(subject._id), subject]));
  return approvals.filter((approval) => {
    const topic = topicMap.get(String(approval._id));
    const subject = topic && subjectMap.get(String(topic.subjectId));
    return subject && approval.revision === resourceRevision(topic, subject);
  });
}

async function resourceStages(query, excludeAiOptOut) {
  const { terms } = query;
  const [metadataHits, textHits, paperApprovals] = await Promise.all([
    terms.length ? read(approvalCollectionName, { ...textFilter(terms), published: true }, { _id: 1 }) : [],
    terms.length ? aggregate(extractionCollectionName, [
      { $match: { ...textFilter(terms), status: "complete" } },
      ...join(approvalCollectionName, "_id", "approval"),
      { $match: { "approval.published": true, "approval.aiAccessDisabled": { $ne: true },
        $expr: { $eq: ["$revision", "$approval.revision"] } } },
      { $project: { revision: 1 } },
    ]) : [],
    query.type === "question-paper" ? read(approvalCollectionName,
      { published: true, category: /question papers?/i }, { _id: 1 }) : [],
  ]);
  const hitIds = [...metadataHits, ...textHits, ...paperApprovals].map(({ _id }) => _id);
  const approved = await currentApprovals(hitIds);
  const textRevisions = new Map(textHits.map((row) => [String(row._id), row.revision]));
  const ocrIds = approved.filter((row) => aiResourceEnabled(row) && row.revision === textRevisions.get(String(row._id))).map(({ _id }) => _id);
  const approvalIds = approved.map(({ _id }) => _id);
  return [
    ...candidatePipeline("topics", terms, [
      inverse("subjects", "topics", "subjectId", [{ $match: publicVisibility }]),
      { from: approvalCollectionName, match: { _id: { $in: approvalIds } }, stages: [{ $project: { _id: 1 } }] },
    ]),
    { $match: publicVisibility },
    ...join("subjects", "subjectId", "parent"),
    { $match: { $or: [{ "parent.visibility": "public" }, { "parent.visibility": { $exists: false } }] } },
    ...optionalJoin(approvalCollectionName, "_id", "settings"),
    ...(excludeAiOptOut ? [{ $match: { "settings.aiAccessDisabled": { $ne: true } } }] : []),
    { $set: { approved: { $cond: [{ $in: ["$_id", approvalIds] }, "$settings", null] } } },
    { $set: { transcriptId: { $cond: [{ $and: [
      { $in: ["$_id", ocrIds] }, { $ne: ["$settings.aiAccessDisabled", true] },
      { $eq: ["$settings.published", true] },
    ] }, "$_id", null] } } },
    ...optionalJoin(extractionCollectionName, "transcriptId", "extraction"),
    { $set: {
      title: "$topic", subject: "$parent.subject", published: "$timestamp",
      description: { $concat: ["$topic", " — ", "$parent.subject"] },
      course: "$approved.course", semester: "$approved.semester", exam: "$approved.examType",
      searchText: { $cond: [{ $and: [
        { $eq: ["$extraction.revision", "$approved.revision"] }, { $eq: ["$extraction.status", "complete"] },
      ] }, "$extraction.text", ""] },
    } },
    { $set: { type: { $cond: [
      { $regexMatch: { input: { $concat: ["$description", " ", { $ifNull: ["$approved.category", ""] }] },
        regex: "\\b(?:question papers?|qp|pyq|mse|see|final exam)\\b", options: "i" } },
      "question-paper", "resource",
    ] } } },
    ...(query.type === "question-paper" ? [{ $match: { type: "question-paper" } }] : []),
    ...rankCandidates(query, ["$title", "$subject", "$approved.description", "$course", "$semester", "$exam", "$approved.topics", "$searchText"]),
  ];
}

function courseBranch(courseCollection, subjectCollection, fileCollection, field) {
  return inverse(courseCollection, fileCollection, field, [
    ...join(subjectCollection, "_id", "subjectRow", "course"),
    { $project: { _id: "$subjectRow._id" } },
  ]);
}

function semesterBranch(terms, semesterCollection, semesterField, subjectCollection, subjectField, fileCollection, fileField) {
  const numbers = terms.filter((term) => /^\d+$/.test(term)).map(Number);
  return {
    ...inverse(semesterCollection, fileCollection, fileField, [
      ...join(subjectCollection, "_id", "subjectRow", subjectField), { $project: { _id: "$subjectRow._id" } },
    ]),
    match: { [semesterField]: { $in: numbers } },
  };
}

function catalogStages(query, paper) {
  const { terms } = query;
  const file = paper ? "qpimages" : "smfiles";
  const subject = paper ? "qpsubjects" : "smsubjects";
  const course = paper ? "qpcourses" : "smcourses";
  const semester = paper ? "qpsemesters" : "smsemesters";
  const field = paper ? "subject" : "sub";
  const semesterRef = paper ? "semester" : "sem";
  const semesterValue = paper ? "semesterNumber" : "sem";
  const branches = [inverse(subject, file, field), courseBranch(course, subject, file, field),
    semesterBranch(terms, semester, semesterValue, subject, semesterRef, file, field)];
  if (paper) branches.push(inverse("qpexamtypes", file, "examtype"));
  return [
    ...candidatePipeline(file, terms, branches),
    { $match: publicCatalog },
    ...join(subject, field, "parent"),
    { $match: {
      $or: [{ "parent.visibility": "public" }, { "parent.visibility": { $exists: false } }],
      "parent.published": { $nin: [false, "draft"] },
      "parent.status": { $ne: "draft" }, "parent.isPublic": { $ne: false },
    } },
    ...optionalJoin(course, "parent.course", "courseRow"),
    ...optionalJoin(semester, `parent.${semesterRef}`, "semesterRow"),
    ...(paper ? [
      ...optionalJoin("qpexamtypes", "examtype", "examRow"),
      { $group: { _id: "$parent._id", parent: { $first: "$parent" }, courseRow: { $first: "$courseRow" },
        semesterRow: { $first: "$semesterRow" }, createdAt: { $max: "$createdAt" },
        exams: { $addToSet: "$examRow.name" }, keywordSets: { $addToSet: { $concatArrays: [
          { $ifNull: ["$keywords", []] }, { $ifNull: ["$examRow.keywords", []] },
        ] } } } },
      { $set: { keywords: { $reduce: { input: "$keywordSets", initialValue: [], in: { $setUnion: ["$$value", "$$this"] } } },
        exam: { $reduce: { input: "$exams", initialValue: "", in: { $concat: [
          "$$value", { $cond: [{ $eq: ["$$value", ""] }, "", ", "] }, "$$this",
        ] } } } } },
    ] : []),
    { $set: { title: paper ? { $concat: ["$parent.name", " question papers"] } : { $ifNull: ["$name", "$parent.name"] },
      type: paper ? "question-paper" : "study-material", subject: "$parent.name", course: "$courseRow.name",
      semester: `$semesterRow.${semesterValue}`, published: "$createdAt",
      description: { $concat: [paper ? "Question papers for " : "Study material for ", "$parent.name"] },
    } },
    ...rankCandidates(query, ["$title", "$subject", "$course", "$semester", "$exam", "$keywords", "$parent.keywords", "$courseRow.keywords"]),
  ];
}

function updateStages(query) {
  return [
    ...candidatePipeline("updates", query.terms),
    { $match: publicVisibility },
    { $set: { type: "update", published: "$createdAt", description: { $substrCP: [{ $ifNull: ["$content", ""] }, 0, 350] } } },
    ...rankCandidates(query, ["$title", "$content"]),
  ];
}

const canonical = {
  topics: (id) => `/resources/${id}`,
  smfiles: (id) => `/materials/share?file=${id}`,
  qpimages: (id) => `/qp/subject/${id}`,
  updates: (id) => `/updates/${id}`,
};

async function databasePage(sources, local, offset) {
  const [first, ...others] = await Promise.all(sources.map(async ([name, stages]) => ({
    name,
    pipeline: [...await stages(), { $set: { source: name, id: { $toString: "$_id" },
      sortDate: { $convert: { input: "$published", to: "date", onError: new Date(0), onNull: new Date(0) } },
    } }],
  })));
  const sort = { score: -1, sortDate: -1, source: 1, id: 1 };
  const [result] = await aggregate(first.name, [
    ...first.pipeline,
    ...others.map(({ name, pipeline }) => ({ $unionWith: { coll: name, pipeline } })),
    { $facet: {
      rows: local.length ? [{ $sort: sort }, { $limit: offset + 20 }] :
        [{ $sort: sort }, { $skip: offset }, { $limit: 20 }],
      count: [{ $count: "total" }],
    } },
    ...(local.length ? [{ $set: { rows: { $slice: [
      { $sortArray: { input: { $concatArrays: ["$rows", { $literal: local.map((row) => ({
        ...row, source: "articles", sortDate: new Date(Date.parse(row.published) || 0),
      })) }] }, sortBy: sort } }, offset, 20,
    ] } } }] : []),
  ]);
  return {
    rows: result.rows.map(({ source, id, title, type, subject, course, semester, exam, published, description: snippet, url }) => ({
      id, title, type, subject, course, semester, exam, published: date(published), description: description(snippet),
      url: url || siteUrl(canonical[source](id)),
    })),
    total: (result.count[0]?.total ?? 0) + local.length,
  };
}

export async function searchPublicContent(query, { excludeAiOptOut = false } = {}) {
  const sources = [];
  if (!query.type || ["resource", "question-paper"].includes(query.type)) sources.push(["topics", () => resourceStages(query, excludeAiOptOut)]);
  if (!query.type || query.type === "study-material") sources.push(["smfiles", () => catalogStages(query, false)]);
  if (!query.type || query.type === "question-paper") sources.push(["qpimages", () => catalogStages(query, true)]);
  if (!query.type || query.type === "update") sources.push(["updates", () => updateStages(query)]);

  const local = rankSearch(!query.type || query.type === "article" ? articles.map((item) => ({
    id: item.id, title: item.title, type: "article", description: item.description, searchText: item.content,
    published: item.date, url: siteUrl(`/articles/${encodeURIComponent(item.id)}`),
  })) : [], query);
  const offset = (query.page - 1) * 20;
  let result = { rows: local.slice(offset, offset + 20), total: local.length };
  let incomplete = Boolean(sources.length);
  if (sources.length) {
    await connectDB();
    if (mongoose.connection.readyState === 1) {
      try {
        result = await databasePage(sources, local, offset);
        incomplete = false;
      } catch (error) {
        console.warn("Indexed search unavailable", error.codeName || error.name);
      }
    }
  }
  const { rows, total } = result;
  const resourceRows = rows.filter(({ url }) => new URL(url).pathname.startsWith("/resources/"));
  const approvals = await currentApprovals(resourceRows.map(({ id }) => new mongoose.Types.ObjectId(id))).catch(() => []);
  const approvalMap = new Map(approvals.map((row) => [String(row._id), row]));
  for (const row of rows) {
    const approval = approvalMap.get(row.id);
    if (resourceRows.includes(row)) {
      const semester = normalize(row.description).match(/\b(\d+) sem(?:ester)?\b|\bsem(?:ester)? (\d+)\b/);
      row.semester = approval?.semester || row.semester || semester?.[1] || semester?.[2];
      row.course = approval?.course || row.course;
      row.exam = approval?.examType || row.exam;
      if (approval?.description) row.description = description(approval.description);
      if (/question papers?/i.test(approval?.category ?? "")) row.type = "question-paper";
    }
    row.matchedKeywords = query.terms;
  }
  return { rows, total, incomplete };
}

export async function listPublicUpdateUrls() {
  await connectDB();
  if (mongoose.connection.readyState !== 1) return [];
  return (await Update.find({ $or: [{ visibility: "public" }, { visibility: { $exists: false } }] })
    .select("updatedAt").sort({ _id: -1 }).limit(10000).maxTimeMS(timeout).lean())
    .map((row) => ({ url: siteUrl(`/updates/${row._id}`), lastModified: row.updatedAt }));
}
