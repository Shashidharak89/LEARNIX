import { Suspense, cache } from "react";
import { Navbar } from "../../components/Navbar";
import { connectDB } from "@/lib/db";
import Update from "@/models/Update";
import { isPublishedResource, resourceIdPattern } from "@/lib/resource-policy.mjs";
import { canonicalMetadata, privateMetadata } from "@/lib/site-metadata";
import { siteUrl } from "@/lib/site-url.mjs";
import SingleUpdateView from "./SingleUpdateView";

export const dynamic = "force-dynamic";

const publicPreview = cache(async (id) => {
  if (!resourceIdPattern.test(id ?? "")) return null;
  try {
    await connectDB();
    const row = await Update.findById(id).select("title content visibility createdAt updatedAt").maxTimeMS(3000).lean();
    if (!isPublishedResource(row)) return null;
    return { title: row.title, content: row.content, createdAt: row.createdAt?.toISOString(), updatedAt: row.updatedAt?.toISOString() };
  } catch {
    return null;
  }
});

export async function generateMetadata({ params }) {
  const { id } = await params;
  const preview = await publicPreview(id);
  if (!preview) return privateMetadata;
  const title = `${preview.title} | Learnix`;
  const description = preview.content?.replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim().slice(0, 160) || title;
  return { title, description, ...canonicalMetadata(`/updates/${id}`, { title, description }),
    robots: { index: true, follow: true } };
}

export default async function SingleUpdatePage({ params }) {
  const { id } = await params;
  const preview = await publicPreview(id);
  const structured = preview && { "@context": "https://schema.org", "@type": "Article",
    headline: preview.title, datePublished: preview.createdAt, dateModified: preview.updatedAt,
    url: siteUrl(`/updates/${id}`) };
  return <>
    <Navbar />
    {structured && <script type="application/ld+json" dangerouslySetInnerHTML={{
      __html: JSON.stringify(structured).replace(/</g, "\\u003c"),
    }} />}
    <Suspense fallback={null}><SingleUpdateView key={id} updateId={id} initialUpdate={preview} /></Suspense>
  </>;
}
