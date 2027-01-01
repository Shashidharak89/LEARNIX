import Topic from "@/models/Topic";
import ResourceEducation from "./ResourceEducation";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { resolveAuthenticatedUser } from "@/lib/authUser";
import { resourceAccessCookie, verifyAccessToken } from "@/lib/authSessions";
import { loadApprovedPreview, loadResource, presentMemberResource } from "@/lib/resource-detail";
import { isPublishedResource, resourceIdPattern } from "@/lib/resource-policy.mjs";
import { resourcePreviewFacts } from "@/lib/resource-approval.mjs";
import { siteUrl } from "@/lib/site-url.mjs";
import WorkTopicClient from "./WorkTopicClient";

export const dynamic = "force-dynamic";

const loadPage = cache(async (id) => {
  if (!resourceIdPattern.test(id)) notFound();
  const requestHeaders = await headers();
  const bearer = requestHeaders.get("authorization");
  const cookie = (await cookies()).get(resourceAccessCookie)?.value;
  const authorization = bearer || (cookie ? `Bearer ${cookie}` : "");
  const resource = await loadResource(id);
  if (!resource) notFound();

  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  const caller = token && verifyAccessToken(token)
    ? await resolveAuthenticatedUser({ headers: { get: (name) => name === "authorization" ? authorization : null } }) : null;
  const isPrefetch = requestHeaders.has("next-router-prefetch") ||
    requestHeaders.get("purpose") === "prefetch";
  const member = caller ? await presentMemberResource(resource, caller, { countView: !isPrefetch }) : null;
  if (member && member.status !== 200) notFound();
  if (!member && (!isPublishedResource(resource.topic) || !isPublishedResource(resource.subject))) notFound();

  const preview = await loadApprovedPreview(id);
  return { member, preview, isAndroid: /android/i.test(requestHeaders.get("user-agent") || "") };
});

export async function generateMetadata({ params }) {
  const { id } = await params;
  const { preview } = await loadPage(id);
  if (!preview) return { title: "Resource | Learnix", robots: { index: false, follow: false } };

  const details = [
    preview.semester && `Semester ${preview.semester}`, preview.examType,
    preview.batch && `Batch ${preview.batch}`, preview.paperCode,
  ].filter(Boolean).join(" · ");
  const description = [details, preview.description].filter(Boolean).join(" — ");
  const title = `${preview.title} - ${preview.subject} | Learnix`;
  const url = siteUrl(`/resources/${id.toLowerCase()}`);
  return {
    title, description,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: { title, description, url, type: "website", siteName: "Learnix", images: ["/logo.png"] },
    twitter: { card: "summary", title, description, images: ["/logo.png"] },
  };
}

export default async function Page({ params }) {
  const { id } = await params;
  const { member, preview, isAndroid } = await loadPage(id);
  const education = member ? (await Topic.findById(id).select("_id education").maxTimeMS(3000).lean().catch(() => null))?.education : null;
  const url = siteUrl(`/resources/${id.toLowerCase()}`);
  const facts = preview ? resourcePreviewFacts(preview) : [];
  const structuredData = preview && {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["LearningResource", "DigitalDocument"],
        name: preview.title, description: preview.description, about: preview.subject,
        datePublished: preview.published, dateModified: preview.modified, url,
        educationalLevel: preview.semester ? `Semester ${preview.semester}` : undefined,
        learningResourceType: preview.category || undefined,
        identifier: preview.paperCode || undefined,
        keywords: [preview.title, ...facts.map(([, value]) => value)].join(", "),
        isAccessibleForFree: false,
        hasPart: { "@type": "WebPageElement", isAccessibleForFree: false, cssSelector: ".wtp-member-content" },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Learnix", item: siteUrl("/") },
          { "@type": "ListItem", position: 2, name: preview.title, item: url },
        ],
      },
    ],
  };
  return (
    <>
      {structuredData && <script type="application/ld+json" dangerouslySetInnerHTML={{
        __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
      }} />}
        <WorkTopicClient key={`${id}:${member?.data.viewer._id ?? "guest"}`} isAndroid={isAndroid} initialData={member?.data}
          preview={preview ? { title: preview.title, description: preview.description, facts } : null}>
          {member && <ResourceEducation topic={{ _id: id.toLowerCase(), education }} />}
        </WorkTopicClient>
    </>
  );
}
