import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { createHash } from "node:crypto";
import { ScanCommand } from "@aws-sdk/lib-dynamodb";
import { connectDB } from "@/lib/db";
import { verifyAdminOrSuperAdmin } from "@/lib/adminAuth";
import { docClient, PROBLEMS_TABLE } from "@/lib/dynamodb";
import { normalizeContentReview, provenanceSources, provenanceStatuses, storageAsset } from "@/lib/content-provenance.mjs";
import ContentProvenanceReview from "@/models/ContentProvenanceReview";
import Topic from "@/models/Topic";
import Subject from "@/models/Subject";
import User from "@/models/User";
import SMFiles from "@/models/SMFiles";
import SMSubject from "@/models/SMSubject";
import SMCollege from "@/models/SMCollege";
import SMUniversity from "@/models/SMUniversity";
import SMCourse from "@/models/SMCourse";
import SMSemester from "@/models/SMSemester";
import SMBatch from "@/models/SMBatch";
import QPImages from "@/models/QPImages";
import QPSubjects from "@/models/QPSubjects";
import QPColleges from "@/models/QPColleges";
import QPBatches from "@/models/QPBatches";
import QPExamType from "@/models/QPExamType";
import Update from "@/models/Update";
import DailyQuiz from "@/models/DailyQuiz";
import articles from "@/app/articles/articlesData.json";
import quizData from "@/app/learn/quiz/data/quizdata.json";
import dbmsQuiz from "@/app/learn/quiz/data/dbms.json";
import dcnQuiz from "@/app/learn/quiz/data/dcn.json";
import osQuiz from "@/app/learn/quiz/data/os.json";
import focQuiz from "@/app/learn/quiz/data/foc.json";

export const dynamic = "force-dynamic";
const response = (body, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const idString = (value) => value?._id ? String(value._id) : value == null ? "" : String(value);
const declaration = (value) => value ? {
  contributorAssertion: value.confirmed === true,
  claimedBasis: value.basis || "Not recorded",
  contributorSource: value.source || "Not recorded",
  declaredAt: value.declaredAt || null,
  administratorVerified: false,
} : null;
const revision = (source, id, data) => createHash("sha256").update(JSON.stringify([source, String(id), data])).digest("hex");
const visible = (record) => record?.visibility ?? "Not recorded in this content schema";
const publicAssets = (entries) => entries.filter(Boolean).map(([url, label]) => storageAsset(url, label)).filter(Boolean);
const declarationsFor = (rights) => [rights.declaration, ...rights.attachmentDeclarations].filter(Boolean);

function reviewItem(source, values) {
  const id = String(values.id);
  return { source, id, revision: revision(source, id, values.revisionValues), ...values.item };
}

function staticItems(source) {
  if (source === "article") return articles.map((article) => reviewItem(source, {
    id: article.id,
    revisionValues: [article.title, article.description, article.content, article.image, article.author],
    item: {
      title: article.title,
      contributor: article.author || "Not recorded",
      knownSource: "Repository: src/app/articles/articlesData.json",
      visibility: "Public article",
      attribution: "No provenance declaration is stored with this article.",
      declarations: [],
      assets: publicAssets([[article.image?.startsWith("http") ? article.image : "", "Article illustration"]]),
      excerpt: String(article.content || article.description || "").slice(0, 700),
      moderationPath: null,
    },
  }));

  if (source === "quiz-question") {
    const bySlug = { dbms: dbmsQuiz, dcn: dcnQuiz, os: osQuiz, foc: focQuiz };
    return quizData.concepts.flatMap((concept) => (bySlug[concept.slug]?.questions || []).map((question, index) => {
      const id = `${concept.slug}:${question.id ?? index + 1}`;
      return reviewItem(source, {
        id,
        revisionValues: question,
        item: {
          title: `${concept.title}: ${String(question.question || "Question").slice(0, 150)}`,
          contributor: "Not recorded in source data",
          knownSource: `Repository: src/app/learn/quiz/data/${concept.slug}.json`,
          visibility: "Public quiz content",
          attribution: "No provenance declaration is stored with this question.",
          declarations: [],
          assets: [],
          excerpt: [question.question, ...(question.options || []), question.explanation && `Explanation: ${question.explanation}`].filter(Boolean).join(" · ").slice(0, 700),
          moderationPath: null,
        },
      });
    }));
  }

  if (source === "external-question-bank") {
    const firestore = [
      { id: "firestore:aptitude-questions", title: "Aptitude question bank", collection: "aptitude-questions" },
      { id: "firestore:oops-questions", title: "OOPS question bank", collection: "oops-questions" },
      { id: "firestore:dbms-questions", title: "DBMS question bank", collection: "dbms-questions" },
      { id: "firestore:cn-questions", title: "Computer Networks question bank", collection: "cn-questions" },
      { id: "firestore:java-questions", title: "Java question bank", collection: "java-questions" },
      { id: "firestore:dsa-questions", title: "DSA question bank", collection: "dsa-questions" },
      { id: "firestore:os-questions", title: "Operating Systems question bank", collection: "os-questions" },
      { id: "firestore:cloud-questions", title: "Cloud question bank", collection: "cloud-questions" },
      { id: "firestore:foc-questions", title: "Fundamentals of Computing question bank", collection: "foc-questions" },
    ].map((entry) => ({ ...entry, knownSource: `Firebase Firestore project learnix-aptitude-questions; collection ${entry.collection}` }));
    return [
      ...firestore.map((entry) => reviewItem(source, {
        id: entry.id,
        revisionValues: entry,
        item: { title: entry.title, contributor: "Not recorded by Learnix", visibility: "Publicly queried by the Learn page; record-level access not verified", knownSource: entry.knownSource,
          attribution: "No licence or contributor attribution is recorded in Learnix source code.", declarations: [], assets: [], excerpt: "The Learn page fetches questions from this Firestore collection. Individual question records are not enumerated by the Learnix server.", moderationPath: null },
      })),
      reviewItem(source, {
        id: "opentdb-api",
        revisionValues: ["opentdb", "dynamic question API"],
        item: { title: "QuizDeck external trivia source", contributor: "OpenTDB (question-level contributors not recorded by Learnix)", visibility: "Fetched client-side from an external API", knownSource: "https://opentdb.com/api.php", attribution: "Question-level source and licence are not stored in Learnix.", declarations: [], assets: [], excerpt: "QuizDeck requests questions dynamically from OpenTDB; individual question IDs and returned content are not stored by Learnix.", moderationPath: null },
      }),
    ];
  }
  return [];
}

function rightsInfo(record) {
  return {
    declaration: declaration(record.rightsDeclaration),
    attachmentDeclarations: (record.attachmentDeclarations || []).map(declaration),
  };
}

async function getMongoPage(source, page, size, search) {
  const skip = (page - 1) * size;
  const regex = search ? new RegExp(escapeRegex(search), "i") : null;
  if (source === "resource") {
    const filter = regex ? { $or: [{ topic: regex }, { content: regex }] } : {};
    const [records, total] = await Promise.all([
      Topic.find(filter).select("topic content images downloadlink visibility timestamp userId subjectId +rightsDeclaration +attachmentDeclarations")
        .populate({ path: "userId", model: User, select: "name usn" }).populate({ path: "subjectId", model: Subject, select: "subject visibility" })
        .sort({ timestamp: -1, _id: -1 }).skip(skip).limit(size).lean(),
      Topic.countDocuments(filter),
    ]);
    return { total, records: records.map((record) => {
      const id = idString(record._id); const title = record.topic || "Untitled resource"; const rights = rightsInfo(record);
      return reviewItem(source, { id, revisionValues: [record.topic, record.content, record.images, record.downloadlink, idString(record.subjectId?._id)], item: {
        title, contributor: record.userId?.name || record.userId?.usn || "Not recorded", knownSource: rights.declaration?.contributorSource || rights.attachmentDeclarations.find((item) => item?.contributorSource)?.contributorSource || "Not recorded in record",
        visibility: `${visible(record)} (subject: ${visible(record.subjectId)})`, attribution: rights.declaration?.contributorSource || "No contributor attribution recorded", declarations: declarationsFor(rights),
        assets: publicAssets([[record.downloadlink, "Download file"], ...(record.images || []).map((url, index) => [url, `Image ${index + 1}`])]),
        excerpt: typeof record.content === "string" && record.content.startsWith("data:application/pdf;base64,")
          ? "PDF content is stored inline; document bytes are omitted from this inventory response."
          : String(record.content || "").slice(0, 700), moderationPath: "/admin/resources",
      } });
    }) };
  }
  if (source === "study-material") {
    const filter = regex ? { name: regex } : {};
    const [records, total] = await Promise.all([
      SMFiles.find(filter).select("name fileurl type sub +rightsDeclaration").populate({ path: "sub", model: SMSubject, select: "name college course sem batch", populate: [
        { path: "college", model: SMCollege, select: "name university", populate: { path: "university", model: SMUniversity, select: "name" } },
        { path: "course", model: SMCourse, select: "name" }, { path: "sem", model: SMSemester, select: "sem semesterNumber" },
        { path: "batch", model: SMBatch, select: "startyear endyear startYear endYear" },
      ] })
        .sort({ createdAt: -1, _id: -1 }).skip(skip).limit(size).lean(), SMFiles.countDocuments(filter),
    ]);
    return { total, records: records.map((record) => {
      const id = idString(record._id); const rights = rightsInfo(record);
      return reviewItem(source, { id, revisionValues: [record.name, record.fileurl, record.type, idString(record.sub?._id)], item: {
        title: record.name || record.sub?.name || "Untitled study material", contributor: "Not recorded in SMFiles schema",
        knownSource: rights.declaration?.contributorSource || "No source recorded", visibility: "Protected by academic access policy; record-level visibility is not stored",
        attribution: rights.declaration?.contributorSource || "No contributor attribution recorded", declarations: declarationsFor(rights),
        assets: publicAssets([[record.fileurl, "Study material file"]]),
        excerpt: [record.sub?.name, record.sub?.course?.name, record.sub?.sem?.sem ?? record.sub?.sem?.semesterNumber, record.sub?.batch?.startyear && `${record.sub.batch.startyear}-${record.sub.batch.endyear}`, record.sub?.college?.name, record.sub?.college?.university?.name].filter(Boolean).join(" · ") || "Academic hierarchy metadata not populated",
        moderationPath: "/admin/study-materials",
      } });
    }) };
  }
  if (source === "question-paper") {
    const filter = regex ? { $or: [{ keywords: regex }] } : {};
    const [records, total] = await Promise.all([
      QPImages.find(filter).select("subject college batch examtype imageUrls visitLink keywords +rightsDeclaration")
        .populate({ path: "subject", model: QPSubjects, select: "name semester college course" })
        .populate({ path: "college", model: QPColleges, select: "name university" })
        .populate({ path: "batch", model: QPBatches }).populate({ path: "examtype", model: QPExamType })
        .sort({ createdAt: -1, _id: -1 }).skip(skip).limit(size).lean(), QPImages.countDocuments(filter),
    ]);
    return { total, records: records.map((record) => {
      const id = idString(record._id); const rights = rightsInfo(record); const title = [record.subject?.name, record.examtype?.name, record.batch?.startYear && `${record.batch.startYear}-${record.batch.endYear}`].filter(Boolean).join(" · ") || `Question paper ${id}`;
      return reviewItem(source, { id, revisionValues: [record.subject, record.college, record.batch, record.examtype, record.imageUrls, record.visitLink, record.keywords], item: {
        title, contributor: "Not recorded in QPImages schema", knownSource: rights.declaration?.contributorSource || "No source recorded",
        visibility: "Protected by academic access policy; record-level visibility is not stored", attribution: rights.declaration?.contributorSource || "No contributor attribution recorded",
        declarations: declarationsFor(rights), assets: publicAssets([...(record.imageUrls || []).map((url, index) => [url, `Question paper image ${index + 1}`]), [record.visitLink, "Source link"]]),
        excerpt: (record.keywords || []).join(", ").slice(0, 350) || "No subject keywords recorded", moderationPath: "/admin/qp",
      } });
    }) };
  }
  if (source === "update") {
    const filter = regex ? { $or: [{ title: regex }, { content: regex }] } : {};
    const [records, total] = await Promise.all([
      Update.find(filter).select("title content links files visibility userId createdAt +rightsDeclaration +attachmentDeclarations")
        .populate({ path: "userId", select: "name usn" }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(size).lean(), Update.countDocuments(filter),
    ]);
    return { total, records: records.map((record) => {
      const id = idString(record._id); const rights = rightsInfo(record);
      return reviewItem(source, { id, revisionValues: [record.title, record.content, record.links, record.files], item: {
        title: record.title || "Untitled update", contributor: record.userId?.name || record.userId?.usn || "Not recorded",
        knownSource: rights.declaration?.contributorSource || "No source recorded", visibility: visible(record),
        attribution: rights.declaration?.contributorSource || "No contributor attribution recorded", declarations: declarationsFor(rights),
        assets: publicAssets([...(record.files || []).map((file) => [file.url, file.name || "Update attachment"]), ...(record.links || []).map((url, index) => [url, `External link ${index + 1}`])]),
        excerpt: String(record.content || "").slice(0, 350), moderationPath: "/admin/updates",
      } });
    }) };
  }
  if (source === "daily-quiz-question") {
    const pipeline = [
      { $unwind: { path: "$questions", includeArrayIndex: "questionIndex" } },
      ...(regex ? [{ $match: { $or: [{ "questions.question": regex }, { "questions.explanation": regex }, { category: regex }] } }] : []),
      { $sort: { createdAt: -1, _id: -1 } },
    ];
    const [rows, totals] = await Promise.all([
      DailyQuiz.aggregate([...pipeline, { $skip: skip }, { $limit: size }, { $project: { _id: 1, dateStr: 1, category: 1, questionIndex: 1, question: "$questions.question", explanation: "$questions.explanation", createdAt: 1 } }]).option({ maxTimeMS: 5000 }),
      DailyQuiz.aggregate([...pipeline, { $count: "total" }]).option({ maxTimeMS: 5000 }),
    ]);
    return { total: totals[0]?.total || 0, records: rows.map((record) => {
      const id = `${idString(record._id)}:${record.questionIndex}`;
      return reviewItem(source, { id, revisionValues: [record.dateStr, record.category, record.question, record.explanation], item: {
        title: `${record.category || "Daily quiz"}: ${String(record.question || "Question").slice(0, 150)}`,
        contributor: "Not recorded in DailyQuiz schema", knownSource: "MongoDB DailyQuiz document; question-level source is not recorded",
        visibility: "Served by Learnix daily quiz", attribution: "No question-level provenance declaration recorded", declaration: null,
        assets: [], excerpt: [record.question, record.explanation && `Explanation: ${record.explanation}`].filter(Boolean).join(" · ").slice(0, 700), declarations: [], moderationPath: null,
      } });
    }) };
  }
  return null;
}

function staticPage(source, page, size, search) {
  let records = staticItems(source);
  if (search) {
    const needle = search.toLocaleLowerCase();
    records = records.filter((record) => `${record.title} ${record.contributor} ${record.knownSource} ${record.excerpt}`.toLocaleLowerCase().includes(needle));
  }
  return { total: records.length, records: records.slice((page - 1) * size, page * size) };
}

async function codingPage(size, cursor) {
  let startKey;
  if (cursor) {
    try { startKey = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")); }
    catch { return { error: "Invalid coding-problem cursor." }; }
  }
  const result = await docClient.send(new ScanCommand({ TableName: PROBLEMS_TABLE, Limit: size, ...(startKey && { ExclusiveStartKey: startKey }) }));
  const records = (result.Items || []).map((problem) => {
    const id = String(problem.problemId || problem.slug || problem.order);
    const rights = problem.rightsDeclaration;
    return reviewItem("coding-problem", { id, revisionValues: problem, item: {
      title: problem.title || `Coding problem ${id}`, contributor: problem.createdBy || problem.author || "Not recorded",
      knownSource: rights?.source || problem.source || "No source recorded", visibility: problem.isActive === false ? "Inactive" : "Public problem route",
      attribution: rights?.source || "No contributor attribution recorded", declarations: rights ? [declaration(rights)] : [], assets: [],
      excerpt: String(problem.description || problem.statement || "").slice(0, 350), moderationPath: "/admin/coding",
    } });
  });
  return { total: null, records, nextCursor: result.LastEvaluatedKey ? Buffer.from(JSON.stringify(result.LastEvaluatedKey)).toString("base64url") : null };
}

async function currentDocument(source, contentId) {
  if (!mongoose.Types.ObjectId.isValid(contentId)) return null;
  const id = new mongoose.Types.ObjectId(contentId);
  if (source === "resource") return Topic.findById(id).select("topic content images downloadlink subjectId").lean();
  if (source === "update") return Update.findById(id).select("title content links files").lean();
  return null;
}

export async function GET(request) {
  const auth = await verifyAdminOrSuperAdmin(request);
  if (!auth.authorized) return auth.response;
  try {
    await connectDB();
    const params = new URL(request.url).searchParams;
    const source = params.get("source") || "article";
    if (!provenanceSources.includes(source)) return response({ error: "Unknown content source." }, 400);
    const page = Math.max(1, Math.min(100000, Number.parseInt(params.get("page"), 10) || 1));
    const size = Math.max(1, Math.min(100, Number.parseInt(params.get("size"), 10) || 25));
    const search = (params.get("search") || "").trim().slice(0, 120);
    const result = source === "coding-problem"
      ? await codingPage(size, params.get("cursor"))
      : ["article", "quiz-question", "external-question-bank"].includes(source)
        ? staticPage(source, page, size, search)
        : await getMongoPage(source, page, size, search);
    if (!result) return response({ error: "Source inventory unavailable." }, 404);
    if (result.error) return response({ error: result.error }, 400);
    const keys = result.records.map(({ id }) => id);
    const reviews = keys.length ? await ContentProvenanceReview.find({ source, contentId: { $in: keys } }).select("contentId revision status sourceReference attribution rightsBasis notes reviewer reviewedAt modifiedAt").lean() : [];
    const reviewMap = new Map(reviews.map((item) => [item.contentId, item]));
    const items = result.records.map((item) => {
      const review = reviewMap.get(item.id) || null;
      const stale = Boolean(review && review.revision !== item.revision);
      return { ...item, review, reviewStatus: stale ? "pending-verification" : review?.status || "pending-verification", stale };
    });
    const counts = await ContentProvenanceReview.aggregate([{ $group: { _id: "$status", total: { $sum: 1 } } }]).catch(() => []);
    return response({
      source, items, page, size, total: result.total, totalPages: result.total == null ? null : Math.max(1, Math.ceil(result.total / size)), nextCursor: result.nextCursor || null,
      reviewCounts: Object.fromEntries(provenanceStatuses.map((status) => [status, counts.find((entry) => entry._id === status)?.total || 0])),
    });
  } catch {
    return response({ error: "Could not load the copyright review inventory. Check database and AWS access." }, 503);
  }
}

export async function PATCH(request) {
  const auth = await verifyAdminOrSuperAdmin(request);
  if (!auth.authorized) return auth.response;
  try {
    await connectDB();
    const body = await request.json().catch(() => ({}));
    const { source, contentId, revision: requestedRevision, action = "save" } = body;
    if (!provenanceSources.includes(source) || typeof contentId !== "string" || !contentId || contentId.length > 300 ||
        typeof requestedRevision !== "string" || !/^[a-f\d]{64}$/i.test(requestedRevision) || !["save", "restrict"].includes(action)) {
      return response({ error: "Invalid review request." }, 400);
    }
    if (action === "restrict") {
      if (!["resource", "update"].includes(source) || !mongoose.Types.ObjectId.isValid(contentId)) {
        return response({ error: "This content type does not support the existing visibility restriction." }, 400);
      }
      const normalized = normalizeContentReview({ ...body, status: "requires-administrator-action" });
      if (normalized.error) return response({ error: normalized.error }, 400);
      const current = await currentDocument(source, contentId);
      if (!current) return response({ error: "Content was not found." }, 404);
      const currentRevision = source === "resource"
        ? revision(source, contentId, [current.topic, current.content, current.images, current.downloadlink, idString(current.subjectId)])
        : revision(source, contentId, [current.title, current.content, current.links, current.files]);
      if (currentRevision !== requestedRevision) return response({ error: "Content changed while it was being reviewed. Reload and try again." }, 409);
      const Model = source === "resource" ? Topic : Update;
      const result = await Model.updateOne({ _id: new mongoose.Types.ObjectId(contentId) }, { $set: { visibility: "private" } });
      if (!result.matchedCount) return response({ error: "Content was not found." }, 404);
      const status = "requires-administrator-action";
      const saved = await ContentProvenanceReview.findOneAndUpdate({ source, contentId }, {
        $set: { ...normalized.review, revision: requestedRevision, status,
          notes: normalized.review.notes || "Restricted to private using the existing visibility moderation field.",
          reviewer: auth.caller._id, reviewedAt: new Date() },
      }, { upsert: true, new: true, runValidators: true });
      return response({ success: true, item: saved });
    }
    const normalized = normalizeContentReview(body);
    if (normalized.error) return response({ error: normalized.error }, 400);
    const saved = await ContentProvenanceReview.findOneAndUpdate({ source, contentId }, {
      $set: { ...normalized.review, revision: requestedRevision, reviewer: auth.caller._id, reviewedAt: new Date() },
    }, { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true });
    return response({ success: true, item: saved });
  } catch (error) {
    if (error?.code === 11000) return response({ error: "Another administrator updated this review. Reload the item." }, 409);
    return response({ error: "Could not save the review." }, 500);
  }
}
