import { publicSubjectFilter } from "@/lib/resource-discovery";
import { publicVisibility } from "@/lib/resource-policy.mjs";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import Topic from "@/models/Topic";
import Update from "@/models/Update";
import QPSubjects from "@/models/QPSubjects";
import SMSubject from "@/models/SMSubject";
import SMCourse from "@/models/SMCourse";
import SMCollege from "@/models/SMCollege";
import SMSemester from "@/models/SMSemester";
import SMBatch from "@/models/SMBatch";
import { listQuestionPapers } from "@/app/api/question-papers/store";
import { recordSearchEvent } from "@/lib/searchTracker";
import articlesData from "@/app/articles/articlesData.json";

const PAGES = [
  { name: "Resources & Notes", href: "/resources", icon: "FiFolder", keywords: ["resource", "resources", "work", "works", "note", "notes", "topic", "subject"] },
  { name: "Study Materials", href: "/materials", icon: "FiBookOpen", keywords: ["material", "materials", "study", "syllabus", "notes", "pdf", "file"] },
  { name: "Question Papers", href: "/qp", icon: "FiFileText", keywords: ["question", "paper", "papers", "exam", "qp", "pyq", "test", "vtu"] },
  { name: "Updates", href: "/updates", icon: "FiBell", keywords: ["update", "updates", "campus", "news", "notice", "announcement"] },
  { name: "Give Feedback", href: "/feedback", icon: "FiMessageSquare", keywords: ["feedback", "contact", "support", "help", "report", "bug"] },
];

const normalizeSearchText = (value) => String(value || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const scoreSearchText = (query, tokens, fields) => {
  const normalizedQuery = normalizeSearchText(query);
  const normalizedFields = fields.map(normalizeSearchText).filter(Boolean);
  const combinedText = normalizedFields.join(" ");
  if (!combinedText) return 0;

  let score = 0;
  if (combinedText.includes(normalizedQuery)) score += 20;
  for (const rawToken of tokens) {
    const token = normalizeSearchText(rawToken);
    if (!token) continue;
    if (normalizedFields.some((field) => field.split(" ").includes(token))) score += 8;
    else if (combinedText.includes(token)) score += 5;
  }
  return score;
};

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() || "";

    const fromParam = searchParams.get("from");
    const newestFirst = fromParam === "navbar";
    const publicOnly = searchParams.get("publicOnly") === "1";
    const parsedLimit = Number.parseInt(searchParams.get("limit") || "3", 10);
    const parsedPage = Number.parseInt(searchParams.get("page") || "1", 10);
    const resultLimit = Math.min(50, Math.max(1, Number.isFinite(parsedLimit) ? parsedLimit : 3));
    const resultOffset = (Math.max(1, Number.isFinite(parsedPage) ? parsedPage : 1) - 1) * resultLimit;
    if (!q) {
      return NextResponse.json({
        works: { count: 0, items: [] },
        updates: { count: 0, items: [] },
        materials: { count: 0, items: [] },
        questionPapers: { count: 0, items: [] },
        articles: { count: 0, items: [] },
        pages: [],
      });
    }

    // Record search event asynchronously without blocking
    try {
      let searchSource = "home";
      if (fromParam === "navbar") {
        searchSource = "navbar";
      } else if (fromParam === "home") {
        searchSource = "home";
      } else {
        const referer = req.headers?.get?.("referer") || "";
        try {
          const refUrl = new URL(referer);
          searchSource = refUrl.pathname === "/" || refUrl.pathname === "" ? "home" : "navbar";
        } catch {
          searchSource = "home";
        }
      }
      if (fromParam !== "resource-suggestions") recordSearchEvent(q, searchSource, req);
    } catch (err) {
      // non-blocking
    }

    // Split search query into keywords by spaces
    const tokens = q
      .split(/\s+/)
      .map((t) => t.trim())
      .filter(Boolean);
    const normalizedQuery = normalizeSearchText(q);
    const searchTokens = normalizedQuery.split(/\s+/).filter(Boolean);

    if (tokens.length === 0) {
      return NextResponse.json({
        works: { count: 0, items: [] },
        updates: { count: 0, items: [] },
        materials: { count: 0, items: [] },
        questionPapers: { count: 0, items: [] },
        articles: { count: 0, items: [] },
        pages: [],
      });
    }

    // ── 1. Works (Topic model) ─────────────────────────────────────────────
    let worksItems = [];
    let worksCount = 0;
    try {
      await connectDB();
      const tokenOrs = tokens.map((token) => {
        const regex = new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
        return {
          $or: [{ topic: regex }, { subjectName: regex }],
        };
      });

      const queryObj = {
        $and: [{ $or: tokenOrs }, publicVisibility, await publicSubjectFilter()],
      };

      const rawTopics = await Topic.find(queryObj).lean();
      
      // Score documents by number of keyword matches
      const scoredTopics = rawTopics.map((t) => {
        let score = 0;
        const textToSearch = `${t.topic || ""} ${t.subjectName || ""}`.toLowerCase();
        for (const token of tokens) {
          if (textToSearch.includes(token.toLowerCase())) score += 1;
        }
        return { doc: t, score };
      });

      // Sort by highest keyword matches first, then newest
      scoredTopics.sort(
        (a, b) => (newestFirst ? 0 : b.score - a.score) || new Date(b.doc.timestamp || 0) - new Date(a.doc.timestamp || 0) || b.score - a.score
      );

      worksCount = scoredTopics.length;
      worksItems = scoredTopics.slice(resultOffset, resultOffset + resultLimit).map(({ doc: t }) => ({
        _id: String(t._id),
        topic: t.topic || "Untitled Topic",
        subject: t.subjectName || "",
        ...(publicOnly ? { description: String(t.description || t.content || "").slice(0, 1000), publishedAt: t.timestamp || null } : {}),
      }));
    } catch (err) {
      console.error("HeroSearch Works fetch error:", err);
    }

    // ── 2. Updates (Update model) ──────────────────────────────────────────
    let updatesItems = [];
    let updatesCount = 0;
    try {
      await connectDB();
      const tokenOrs = tokens.map((token) => {
        const regex = new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
        return {
          $or: [{ title: regex }, { content: regex }, { userName: regex }],
        };
      });

      const queryObj = {
        $or: tokenOrs,
        ...(publicOnly ? publicVisibility : { visibility: { $ne: "private" } }),
      };

      const rawUpdates = await Update.find(queryObj).lean();

      const scoredUpdates = rawUpdates.map((u) => {
        let score = 0;
        const textToSearch = `${u.title || ""} ${u.content || ""} ${u.userName || ""}`.toLowerCase();
        for (const token of tokens) {
          if (textToSearch.includes(token.toLowerCase())) score += 1;
        }
        return { doc: u, score };
      });

      scoredUpdates.sort(
        (a, b) => (newestFirst ? 0 : b.score - a.score) || new Date(b.doc.createdAt || 0) - new Date(a.doc.createdAt || 0) || b.score - a.score
      );

      updatesCount = scoredUpdates.length;
      updatesItems = scoredUpdates.slice(resultOffset, resultOffset + resultLimit).map(({ doc: u }) => ({
        _id: String(u._id),
        title: u.title || "Untitled Update",
        ...(publicOnly ? { description: String(u.content || "").slice(0, 1000), publishedAt: u.createdAt || null } : { userName: u.userName || "" }),
      }));
    } catch (err) {
      console.error("HeroSearch Updates fetch error:", err);
    }

    // ── 3. Study materials (same catalog and match rules as the SM search API) ──
    let materialsItems = [];
    let materialsCount = 0;
    try {
      await connectDB();
      const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const courseConditions = searchTokens.flatMap((token) => {
        const escaped = escapeRegex(token);
        return [{ name: { $regex: escaped, $options: "i" } }, { keywords: { $regex: escaped, $options: "i" } }];
      });
      const matchingCourses = courseConditions.length
        ? await SMCourse.find({ $or: courseConditions }).select("_id").lean()
        : [];
      const courseIds = matchingCourses.map((course) => course._id);

      const collegeConditions = searchTokens.flatMap((token) => {
        const escaped = escapeRegex(token);
        return [
          { name: { $regex: escaped, $options: "i" } },
          { location: { $regex: escaped, $options: "i" } },
          { keywords: { $regex: escaped, $options: "i" } },
        ];
      });
      const matchingColleges = collegeConditions.length
        ? await SMCollege.find({ $or: collegeConditions }).select("_id").lean()
        : [];
      const collegeIds = matchingColleges.map((college) => college._id);

      const subjectConditions = searchTokens.flatMap((token) => {
        const escaped = escapeRegex(token);
        return [{ name: { $regex: escaped, $options: "i" } }, { keywords: { $regex: escaped, $options: "i" } }];
      });
      if (courseIds.length) subjectConditions.push({ course: { $in: courseIds } });
      if (collegeIds.length) subjectConditions.push({ college: { $in: collegeIds } });

      const matchedSubjects = subjectConditions.length
        ? await SMSubject.find({ $or: subjectConditions })
            .populate("college")
            .populate("course")
            .populate({ path: "sem", model: SMSemester })
            .populate({ path: "batch", model: SMBatch })
            .lean()
        : [];
      const scoredSubjects = matchedSubjects
        .map((subject) => {
          const subjectName = (subject.name || "").toLowerCase();
          const courseName = (subject.course?.name || "").toLowerCase();
          const collegeName = (subject.college?.name || "").toLowerCase();
          const keywordText = Array.isArray(subject.keywords) ? subject.keywords.join(" ").toLowerCase() : "";
          let score = 0;

          if (subjectName.includes(q.toLowerCase())) score += 20;
          if (subjectName.startsWith(q.toLowerCase())) score += 10;
          if (keywordText.includes(q.toLowerCase())) score += 15;
          for (const token of searchTokens) {
            if (subjectName.includes(token)) score += 5;
            else if (keywordText.includes(token)) score += 8;
            else if (courseName.includes(token) || collegeName.includes(token)) score += 2;
          }
          return { subject, score };
        })
        .filter(({ score }) => score > 0)
        .sort((a, b) => (newestFirst ? new Date(b.subject.createdAt || b.subject._id.getTimestamp()) - new Date(a.subject.createdAt || a.subject._id.getTimestamp()) : 0) || b.score - a.score || (a.subject.name || "").localeCompare(b.subject.name || ""));

      materialsCount = scoredSubjects.length;
      materialsItems = scoredSubjects.slice(resultOffset, resultOffset + resultLimit).map(({ subject }) => ({
        _id: String(subject._id),
        subject: subject.name || "Untitled Subject",
        semester: subject.sem?.sem ? `Semester ${subject.sem.sem}` : "",
        ...(publicOnly ? { description: String(subject.description || "").slice(0, 1000), publishedAt: subject.createdAt || null } : {}),
        fileCount: 0,
      }));
    } catch (err) {
      console.error("HeroSearch Materials error:", err);
    }

    // ── 4. Question Papers (Search Subjects by Name in DB & Papers) ───────────
    let qpItems = [];
    let qpCount = 0;
    try {
      await connectDB();
      const matchedSubjectsMap = new Map();

      // 4a. Search QPSubjects collection in MongoDB
      const tokenOrs = searchTokens.flatMap((token) => {
        const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        return [
          { name: { $regex: escaped, $options: "i" } },
          { keywords: { $regex: escaped, $options: "i" } },
        ];
      });

      const rawDbSubjects = tokenOrs.length ? await QPSubjects.find({ $or: tokenOrs }).lean() : [];

      for (const sub of rawDbSubjects) {
        if (!sub.name) continue;
        const subName = sub.name.trim();
        const normKey = normalizeSearchText(subName);
        const score = scoreSearchText(q, searchTokens, [subName, ...(sub.keywords || [])]);
        if (score > 0) {
          matchedSubjectsMap.set(normKey, {
            createdAt: sub.createdAt || sub._id.getTimestamp(),
            _id: String(sub._id),
            name: subName,
            title: subName,
            score,
          });
        }
      }

      // 4b. Cross-reference with listQuestionPapers for paper subjects
      const qpResults = await listQuestionPapers({ q });
      if (Array.isArray(qpResults)) {
        for (const paper of qpResults) {
          if (!Array.isArray(paper.subjects)) continue;
          for (const subItem of paper.subjects) {
            const subName = String(subItem.subject || "").trim();
            if (!subName) continue;
            const normKey = normalizeSearchText(subName);
            const score = scoreSearchText(q, searchTokens, [
              subName,
              paper.batch,
              paper.examType,
              paper.semesterLabel,
            ]);

            if (score > 0) {
              if (!matchedSubjectsMap.has(normKey)) {
                matchedSubjectsMap.set(normKey, {
                  createdAt: subItem.createdAt,
                  _id: paper.id ? `${paper.id}_${normKey}` : null,
                  name: subName,
                  title: subName,
                  score,
                });
              } else {
                const existing = matchedSubjectsMap.get(normKey);
                if (subItem.createdAt > existing.createdAt) existing.createdAt = subItem.createdAt;
                existing.score = Math.max(existing.score, score) + 1;
              }
            }
          }
        }
      }

      const allMatchedSubjects = Array.from(matchedSubjectsMap.values());
      allMatchedSubjects.sort((a, b) => (newestFirst ? new Date(b.createdAt || 0) - new Date(a.createdAt || 0) : 0) || b.score - a.score || a.name.localeCompare(b.name));

      // The count is the total number of subjects found matching the query
      qpCount = allMatchedSubjects.length;
      qpItems = allMatchedSubjects.slice(resultOffset, resultOffset + resultLimit).map((sub) => ({
        _id: sub._id,
        name: sub.name,
        title: sub.name,
        ...(publicOnly ? { publishedAt: sub.createdAt || null } : {}),
      }));
    } catch (err) {
      console.error("HeroSearch QuestionPapers error:", err);
    }

    // ── 5. Matching pages/shortcuts ─────────────────────────────────────────
    const matchingPages = PAGES.filter((p) => {
      const pageText = normalizeSearchText(`${p.name} ${p.keywords.join(" ")}`);
      return searchTokens.some((token) => pageText.includes(token));
    }).map(({ name, href, icon }) => ({ name, href, icon }));

    const matchedArticles = articlesData.map((article) => ({ article, score: scoreSearchText(q, searchTokens, [article.title, article.description, article.content]) }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score || new Date(b.article.date || 0) - new Date(a.article.date || 0));
    const articleItems = matchedArticles.slice(resultOffset, resultOffset + resultLimit).map(({ article }) => ({
      _id: String(article.id), title: article.title, description: String(article.description || "").slice(0, 1000), publishedAt: article.date || null,
    }));

    return NextResponse.json({
      works: { count: worksCount, items: worksItems },
      updates: { count: updatesCount, items: updatesItems },
      materials: { count: materialsCount, items: materialsItems },
      questionPapers: { count: qpCount, items: qpItems },
      articles: { count: matchedArticles.length, items: articleItems },
      pages: matchingPages,
    });
  } catch (error) {
    console.error("HeroSearch GET route error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
