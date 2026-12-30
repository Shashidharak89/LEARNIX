import { loadCrawlerResource, readResource } from "../src/lib/resource-crawler-data.mjs";
import { resourcePreviewFacts } from "../src/lib/resource-approval.mjs";
import { noResourceCache } from "../src/lib/resource-policy.mjs";

const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);

function date(label, value) {
  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) return "";
  const iso = value.toISOString();
  return `<p>${label} <time datetime="${iso}">${iso}</time></p>`;
}

export function renderCrawlerHtml(id, resource) {
  const media = `/resources/${encodeURIComponent(id)}/media`;
  const facts = resourcePreviewFacts({ ...resource.metadata, subject: resource.subject });
  const images = resource.imageUrls.map((source, index) => {
    const url = escape(source);
    return `<figure><img src="${url}" alt="Page ${index + 1}"><figcaption><a href="${url}">${url}</a></figcaption></figure>`;
  }).join("");
  const text = resource.extractedText.split("\f").map((page, index) => page.trim() ?
    `<section><h3>Page ${index + 1}</h3><pre>${escape(page)}</pre></section>` : "").join("");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="robots" content="nosnippet,noarchive"><title>${escape(resource.title)}</title></head>
<body><main><article><h1>${escape(resource.title)}</h1>
<p>Resource ID ${escape(id)}</p><p>${escape(resource.description)}</p>
<dl><dt>Topic</dt><dd>${escape(resource.title)}</dd>${facts.map(([label, value]) =>
    `<dt>${escape(label)}</dt><dd>${escape(value)}</dd>`).join("")}</dl>
${date("Published", resource.published)}${date("Updated", resource.modified)}
${resource.content ? `<section><h2>Resource content</h2><pre>${escape(resource.content)}</pre></section>` : ""}
${images ? `<section><h2>Resource images</h2>${images}</section>` : ""}
${resource.hasDocument ? `<p><a href="${media}/document">Download document</a></p>` : ""}
${text ? `<section><h2>Extracted document text</h2>${text}</section>` : ""}
</article></main></body></html>`;
}

export async function sendCrawlerHtml(res, id, crawler) {
  let resource;
  let status;
  try {
    resource = await loadCrawlerResource(await readResource(id), crawler);
    status = resource ? 200 : 404;
  } catch {
    status = 503;
  }
  const body = resource ? renderCrawlerHtml(id, resource) :
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Resource unavailable</title></head><body><h1>Resource unavailable</h1></body></html>`;
  res.writeHead(status, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": noResourceCache,
    "X-Content-Type-Options": "nosniff",
  });
  res.end(body);
  if (process.env.RESOURCE_LOG_VERIFIED_CRAWLERS === "true") {
    console.info("Resource crawler response", {
      branch: "standalone-html", resourceId: id, status,
      imageCount: resource?.imageUrls.length ?? 0,
      extractedTextLength: resource?.extractedText.length ?? 0,
    });
  }
}
