import { NextRequest, NextResponse } from "next/server";
import { GET as publicSearch } from "@/app/api/public/search/route";
import { GET as publicFetch } from "@/app/api/public/fetch/route";

export const dynamic = "force-dynamic";
const protocolVersion = "2025-03-26";
const tools = [
  {
    name: "search",
    title: "Search LEARNIX",
    description: "Search LEARNIX's public question papers, study materials, resources, and updates using the same keyword matching and relevance ranking as its homepage search. Use category to narrow results; omit it for all categories. Results include canonical URLs and public metadata only.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: { type: "object", properties: { query: { type: "string", minLength: 1, maxLength: 200, description: "Keywords as entered in LEARNIX homepage search. Prefixes such as QP, question paper, study material, resource, update, or article select a category." }, category: { type: "string", enum: ["all", "questionPapers", "materials", "works", "updates", "articles"], description: "Optional category restriction." }, page: { type: "integer", minimum: 1, default: 1 }, limit: { type: "integer", minimum: 1, maximum: 50, default: 20 } }, required: ["query"], additionalProperties: false },
    outputSchema: { type: "object", properties: { query: { type: "string" }, category: { type: "string" }, results: { type: "array", items: { type: "object", properties: { id: { type: "string" }, title: { type: "string" }, resourceType: { type: "string" }, canonicalUrl: { type: "string", format: "uri" }, description: { type: "string" }, subject: { type: "string" }, metadata: { type: "object" }, publicationDate: {} }, required: ["id", "title", "resourceType", "canonicalUrl"] } }, total: { type: "integer" }, categoryCounts: { type: "object" }, pagination: { type: "object" } }, required: ["query", "results", "total", "categoryCounts", "pagination"] },
  },
  {
    name: "fetch",
    title: "Fetch LEARNIX search results",
    description: "Fetch eligible public metadata for one result using its returned ID and resourceType. Call search first and pass both values from a matching result. Private and unlisted content is never returned.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: { type: "object", properties: { id: { type: "string", minLength: 1, maxLength: 128, description: "ID from a LEARNIX search result." }, resourceType: { type: "string", enum: ["resource", "update", "material", "question_paper", "article"], description: "Optional resourceType from that same result." } }, required: ["id"], additionalProperties: false },
    outputSchema: { type: "object", properties: { id: { type: "string" }, title: { type: "string" }, resourceType: { type: "string" }, canonicalUrl: { type: "string", format: "uri" }, description: { type: "string" }, subject: { type: "string" }, metadata: { type: "object" }, publicationDate: {} }, required: ["id", "title", "resourceType", "canonicalUrl"] },
  },
];

function rpc(id, result) { return { jsonrpc: "2.0", id, result }; }
function failure(id, code, message) { return { jsonrpc: "2.0", id, error: { code, message } }; }
async function callSearch(args, request) {
  const target = new URL("/api/public/search", request.url);
  target.searchParams.set("q", args.query);
  if (args.category && args.category !== "all") target.searchParams.set("category", args.category);
  target.searchParams.set("page", String(args.page || 1));
  target.searchParams.set("limit", String(args.limit || 20));
  const response = await publicSearch(new NextRequest(target));
  const data = await response.json();
  if (Array.isArray(data.results)) data.results = data.results.map((item) => ({ ...item, id: `${item.resourceType}:${item.id}` }));
  return data;
}
async function callFetch(args, request) {
  const match = /^(resource|update|material|question_paper|article):(.+)$/.exec(args.id);
  if (!match || (args.resourceType && args.resourceType !== match[1])) return { ok: false, data: { error: "Use the stable ID returned by the MCP search tool." } };
  for (const type of [match[1]]) {
    const target = new URL("/api/public/fetch", request.url);
    target.searchParams.set("id", match[2]);
    target.searchParams.set("resourceType", type);
    const response = await publicFetch(new NextRequest(target));
    const data = await response.json();
    if (response.ok || response.status !== 404) return { ok: response.ok, data };
  }
  return { ok: false, data: { error: "Public record not found." } };
}

export async function POST(request) {
  let body;
  try { body = await request.json(); } catch { return NextResponse.json(failure(null, -32700, "Parse error"), { status: 400 }); }
  const id = body?.id;
  const method = body?.method;
  if (method === "notifications/initialized" || method?.startsWith("notifications/")) return new Response(null, { status: 202, headers: { "MCP-Protocol-Version": protocolVersion } });
  let payload;
  if (method === "initialize") {
    payload = rpc(id, { protocolVersion: body.params?.protocolVersion || protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "learnix-search", version: "1.0.0" }, instructions: "Search public LEARNIX educational resources using the same search and ranking logic as the homepage. Use search for discovery, then fetch for a focused public result lookup. Results exclude private and unlisted records." });
  } else if (method === "ping") payload = rpc(id, {});
  else if (method === "tools/list") payload = rpc(id, { tools });
  else if (method === "tools/call") {
    const name = body.params?.name;
    const args = body.params?.arguments || {};
    if (name === "search" && !args.query?.trim()) payload = failure(id, -32602, "Search requires a non-empty query.");
    else if (name === "fetch" && !args.id?.trim()) payload = failure(id, -32602, "Fetch requires a search result ID.");
    else if (!["search", "fetch"].includes(name)) payload = failure(id, -32602, "Unknown read-only tool.");
    else {
      try {
        const fetched = name === "fetch" ? await callFetch(args, request) : null;
        const data = name === "search" ? await callSearch(args, request) : fetched.data;
        payload = rpc(id, { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data, isError: Boolean(fetched && !fetched.ok) });
      } catch { payload = failure(id, -32603, "LEARNIX search is temporarily unavailable."); }
    }
  } else payload = failure(id, -32601, `Method not found: ${method}`);
  return NextResponse.json(payload, { headers: { "MCP-Protocol-Version": protocolVersion, "Cache-Control": "no-store" } });
}

export async function GET() {
  return new Response("MCP Streamable HTTP endpoint. Send JSON-RPC requests with POST.", { status: 405, headers: { Allow: "POST", "Cache-Control": "no-store" } });
}
