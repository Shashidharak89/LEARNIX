import { NextRequest, NextResponse } from "next/server";
import { GET as heroSearch } from "@/app/api/hero-search/route";
import { siteUrl } from "@/lib/site-url.mjs";

const categoryAliases = [
  ["questionPapers", /\b(?:qp|question papers?|pyq|exam papers?)\b/i],
  ["materials", /\b(?:study materials?|syllabus|notes)\b/i],
  ["works", /\b(?:resources?|topics?)\b/i],
  ["updates", /\b(?:updates?|news|notices?)\b/i],
  ["articles", /\barticles?\b/i],
];
const canonical = (type, id, label) => {
  if (type === "resource") return `/resources/${encodeURIComponent(id)}`;
  if (type === "update") return `/updates/${encodeURIComponent(id)}`;
  if (type === "article") return `/articles/${encodeURIComponent(id)}`;
  if (type === "material") return `/materials?q=${encodeURIComponent(label)}`;
  return id && !String(id).includes("_") ? `/qp/${encodeURIComponent(id)}` : `/qp?q=${encodeURIComponent(label)}`;
};

export async function GET(request) {
  const incoming = new URL(request.url);
  const rawQuery = (incoming.searchParams.get("q") || "").trim();
  if (!rawQuery || rawQuery.length > 200) return NextResponse.json({ error: "Provide a search query of 1–200 characters." }, { status: 400, headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=120" } });
  const explicit = incoming.searchParams.get("category");
  const foundAlias = categoryAliases.find(([, pattern]) => pattern.test(rawQuery));
  const category = explicit || foundAlias?.[0] || "all";
  const q = foundAlias && !explicit ? rawQuery.replace(foundAlias[1], " ").trim() || rawQuery : rawQuery;
  const page = Math.max(1, Math.min(10000, Number.parseInt(incoming.searchParams.get("page") || "1", 10) || 1));
  const limit = Math.max(1, Math.min(50, Number.parseInt(incoming.searchParams.get("limit") || "20", 10) || 20));
  const internalUrl = new URL("http://learnix.internal/api/hero-search");
  internalUrl.searchParams.set("q", q);
  internalUrl.searchParams.set("from", "ai");
  internalUrl.searchParams.set("publicOnly", "1");
  internalUrl.searchParams.set("page", String(page));
  internalUrl.searchParams.set("limit", String(limit));
  const result = await heroSearch(new NextRequest(internalUrl));
  if (!result.ok) return NextResponse.json({ error: "Search is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  const source = await result.json();
  const groups = [
    ["works", "resource", source.works], ["updates", "update", source.updates],
    ["materials", "material", source.materials], ["questionPapers", "question_paper", source.questionPapers],
    ["articles", "article", source.articles],
  ];
  const records = groups.flatMap(([key, type, group]) => {
    if (category !== "all" && category !== key) return [];
    return (group?.items || []).map((item) => {
      const id = item._id == null ? "" : String(item._id);
      const title = item.topic || item.title || item.subject || item.name || "Untitled";
      return {
        id, title, resourceType: type,
        canonicalUrl: siteUrl(canonical(type, id, title)),
        description: item.description || "",
        subject: item.subject || item.subjectName || "",
        metadata: Object.fromEntries(Object.entries({ semester: item.semester, course: item.course, college: item.college }).filter(([, value]) => Boolean(value))),
        publicationDate: item.publishedAt || null,
      };
    });
  });
  const categoryCounts = Object.fromEntries(groups.map(([key, , group]) => [key, category === "all" || category === key ? Number(group?.count || 0) : 0]));
  const total = Object.values(categoryCounts).reduce((sum, count) => sum + count, 0);
  const maxCategoryCount = Math.max(0, ...Object.values(categoryCounts));
  return NextResponse.json({ query: q, category, results: records, total, categoryCounts, pagination: { page, limit, scope: "per-category", totalPages: Math.ceil(maxCategoryCount / limit), hasMore: page * limit < maxCategoryCount } }, {
    headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=120", "X-Robots-Tag": "noindex" },
  });
}
