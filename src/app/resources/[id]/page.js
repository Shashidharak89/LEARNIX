import { cache } from "react";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { resolveAuthenticatedUser } from "@/lib/authUser";
import { resourceAccessCookie, verifyAccessToken } from "@/lib/authSessions";
import { loadApprovedPreview, loadApprovedText, loadCrawlerResource, loadResource, presentMemberResource } from "@/lib/resource-detail";
import { crawlerContext, searchEngines } from "@/lib/resource-crawlers.mjs";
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
  const member = caller ? await presentMemberResource(resource, caller) : null;
  if (member && member.status !== 200) notFound();
  if (!member && (!isPublishedResource(resource.topic) || !isPublishedResource(resource.subject))) notFound();

  const preview = await loadApprovedPreview(id);
  const crawler = crawlerContext.getStore();
  const crawlerResource = !member && crawler && !searchEngines.has(crawler)
    ? await loadCrawlerResource(resource, crawler) : null;
  const text = crawlerResource?.extractedText ||
    (!member && crawler && !searchEngines.has(crawler) ? await loadApprovedText(id, crawler) : null);
  return { member, preview, text, crawlerResource, isAndroid: /android/i.test(requestHeaders.get("user-agent") || "") };
});

export async function generateMetadata({ params }) {
  const { id } = await params;
  const { preview, text } = await loadPage(id);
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
    robots: { index: true, follow: true, ...(text ? { noarchive: true, nosnippet: true } : {}) },
    openGraph: { title, description, url, type: "website", siteName: "Learnix", images: ["/logo.png"] },
    twitter: { card: "summary", title, description, images: ["/logo.png"] },
  };
}

export default async function Page({ params }) {
  const { id } = await params;
  const { member, preview, text, crawlerResource, isAndroid } = await loadPage(id);
  const url = siteUrl(`/resources/${id.toLowerCase()}`);
  const publishedAt = preview?.published instanceof Date ? preview.published.toISOString() : null;
  const crawlerModified = crawlerResource?.modified instanceof Date ? crawlerResource.modified : null;
  const modifiedAt = crawlerModified?.toISOString() ?? (preview?.modified instanceof Date ? preview.modified.toISOString() : null);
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
      {crawlerResource ? (
        <main>
          <article>
            <h1>{crawlerResource.title}</h1>
            <p>{crawlerResource.subject}</p>
            <p>{crawlerResource.description}</p>
            <dl>
              {resourcePreviewFacts({ ...crawlerResource.metadata, subject: crawlerResource.subject }).map(([label, value]) => (
                <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
              ))}
            </dl>
            {publishedAt && <p>Published <time dateTime={publishedAt}>{publishedAt.slice(0, 10)}</time></p>}
            {modifiedAt && <p>Metadata updated <time dateTime={modifiedAt}>{modifiedAt.slice(0, 10)}</time></p>}
            {crawlerResource.content && <section><h2>Resource content</h2><p style={{ whiteSpace: "pre-wrap" }}>{crawlerResource.content}</p></section>}
            {crawlerResource.imageIndexes.length > 0 && (
              <section aria-label="Question paper images">
                <h2>Question paper images</h2>
                {crawlerResource.imageIndexes.map((index) => {
                  const imageUrl = siteUrl(`/resources/${id.toLowerCase()}/media/image-${index}`);
                  return (
                    <figure key={index}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={imageUrl} alt={`${crawlerResource.title}, image ${index + 1}`} />
                      <figcaption><a href={imageUrl}>Image {index + 1}</a></figcaption>
                    </figure>
                  );
                })}
              </section>
            )}
            {crawlerResource.hasDocument && (
              <p><a href={siteUrl(`/resources/${id.toLowerCase()}/media/document`)} download>Open or download the resource document</a></p>
            )}
            {text && (
              <section>
                <h2>Extracted document text</h2>
                {text.split("\f").filter((page) => page.trim()).map((page, index) => (
                  <section key={index}>
                    <h3>Page {index + 1}</h3>
                    <p style={{ whiteSpace: "pre-wrap" }}>{page.trim()}</p>
                  </section>
                ))}
              </section>
            )}
            <p><a href={url}>Canonical resource</a></p>
          </article>
        </main>
      ) : text ? (
        <main>
          <article>
            <h1>{preview.title}</h1>
            <p>{preview.description}</p>
            <dl>
              {facts.map(([label, value]) => (
                <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
              ))}
            </dl>
            {publishedAt && <p>Published <time dateTime={publishedAt}>{publishedAt.slice(0, 10)}</time></p>}
            {modifiedAt && <p>Updated <time dateTime={modifiedAt}>{modifiedAt.slice(0, 10)}</time></p>}
            <p><a href={url}>Canonical resource</a></p>
            <section className="wtp-member-content" data-nosnippet>
              <h2>Document text</h2>
              {text.split("\f").filter((page) => page.trim()).map((page, index) => (
                <section key={index}>
                  <h3>Page {index + 1}</h3>
                  <p style={{ whiteSpace: "pre-wrap" }}>{page.trim()}</p>
                </section>
              ))}
            </section>
          </article>
        </main>
      ) : (
        <WorkTopicClient key={`${id}:${member?.data.viewer._id ?? "guest"}`} isAndroid={isAndroid} initialData={member?.data}
          preview={preview ? { title: preview.title, description: preview.description, facts } : null} />
      )}
    </>
  );
}
