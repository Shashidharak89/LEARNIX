# LEARNIX search for AI clients

LEARNIX exposes read-only search over the same catalog matching service used by the homepage search bar and results modal. It covers public resources, updates, study materials, question paper subjects, and the site's published article catalog. Android endpoints are not involved.

## HTTP API

`GET https://www.learnixweb.duckdns.org/api/public/search?q=java&limit=20&page=1`

Optional `category` values are `questionPapers`, `materials`, `works`, `updates`, and `articles`. Without a category, all are searched. Common category terms in the query (QP, question paper, study material, resource, update, article) select a category. `limit` is 1–50 per category; `page` paginates each category consistently with the homepage service's relevance order. The response contains matching public results, canonical URLs, category counts, and pagination. Results do not include user names or private or unlisted content.

The OpenAPI document is `/openapi.yaml`; plain-text AI discovery notes are at `/llms.txt`; the OpenSearch description is `/opensearch.xml`.

Fetch one result's public metadata with `GET /api/public/fetch?id={id}&resourceType={resourceType}`, using both values from `/api/public/search`. This endpoint enforces public visibility independently and returns only catalog metadata.

## MCP

The Streamable HTTP MCP server is `https://www.learnixweb.duckdns.org/mcp`. It supports `initialize`, `tools/list`, and `tools/call`, and publishes read-only `search` and `fetch` tools. Search accepts `query`, optional `category`, `page`, and `limit`. Fetch accepts the `id` and `resourceType` from a search result and returns that record's eligible public metadata. MCP clients should use the endpoint as a remote server URL; no credentials are required for public catalog search.

For ChatGPT, add the remote MCP server in the account or workspace's connected-app/developer configuration where remote MCP servers are enabled, then select the LEARNIX search tools in a conversation. Availability and setup controls vary by plan and workspace. For other MCP-compatible clients, add the endpoint URL as a Streamable HTTP server in the client's MCP configuration.

If publishing a public ChatGPT app/plugin, publication is a separate OpenAI review and distribution process. Prepare a publicly reachable HTTPS service, valid OpenAPI metadata, clear privacy and terms pages, documented read-only behavior, and verify the current submission requirements in OpenAI's platform before submitting. This repository change does not publish or register an app.

## Local verification

Use identical query strings on `/api/hero-search?q=...` and `/api/public/search?q=...` to compare category totals and matching IDs. The public endpoint intentionally omits the homepage UI's three-item presentation limit and returns pages of up to 50 records per category. The MCP transport is stateless Streamable HTTP and returns JSON-RPC responses for initialization, tool discovery, and tool calls.
