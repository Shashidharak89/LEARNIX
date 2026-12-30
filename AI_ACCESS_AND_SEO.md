# LEARNIX resource SSR, crawler access and SEO

## Request handling

The Next.js 16 App Router serves `/resources/[id]` as a dynamic Node-rendered route. Metadata and page rendering share one request-local resource lookup. Browser logins and refresh responses set a short-lived, HttpOnly JWT cookie scoped to `/resources`. The server checks it using the same JWT, session record and Redis validation as a Bearer request. API consumers still use the Bearer token and existing refresh contracts. An existing browser with only a localStorage access token can recover through the same JWT API after hydration. A private resource first opened without a valid server-visible token uses the 404 boundary until that client check succeeds. The client uses the existing resource components, styles, PDF tools, sharing, reviews and Learn Later controls. The detail API still records views.

Anonymous visitors see the sign-in card with generated resource metadata. Googlebot and Bingbot receive that same public preview. The full document is available to JWT-authenticated users. Verified ChatGPT-User and OAI-SearchBot requests for eligible public resources receive the available resource body, every supported image in original order, a scoped document link, educational metadata, timestamps and available OCR text. AI media URLs are served by resource-scoped routes that independently validate the verified crawler context and current visibility/opt-out state.

### Provider verification

| Agent | Role | Verification source |
| --- | --- | --- |
| ChatGPT-User | User-directed retrieval | [OpenAI ChatGPT-User IP ranges](https://openai.com/chatgpt-user.json) |
| OAI-SearchBot | AI search | [OpenAI search IP ranges](https://openai.com/searchbot.json) |
| Googlebot | Search indexing of public preview | [Google common crawler ranges](https://developers.google.com/static/crawling/ipranges/common-crawlers.json) |
| Bingbot | Search indexing of public preview | [Bingbot IP ranges](https://www.bing.com/toolbox/bingbot.json) |
| Claude-User and Claude-SearchBot | User-directed retrieval and AI search | [Anthropic shared bot ranges](https://claude.com/crawling/bots.json) |
| PerplexityBot and Perplexity-User | AI search and user-directed retrieval | [Perplexity crawler documentation and IP ranges](https://docs.perplexity.ai/docs/resources/perplexity-crawlers) |
| GPTBot | OpenAI model training | Blocked by application policy and robots.txt |
| ClaudeBot | Anthropic model training | Blocked by policy and robots.txt |

The production entry point runs inside the existing Node web process. It matches the exact agent name and the verified source address against that provider's official IPv4 or IPv6 ranges. Direct mode uses the TCP socket peer. Existing NGINX mode first requires a loopback TCP peer and the dedicated proxy secret, then checks a single IP that NGINX overwrote with its public socket peer. The server discards the internal headers and passes the verified bot identity through request-local Node context. Provider lists are fetched on demand and refreshed at most once per hour per source. Failed refreshes disable IP-based verification until a retry after one minute. Enable `RESOURCE_CRAWLER_DNS_FALLBACK=true` to permit forward-confirmed reverse DNS for Googlebot and Bingbot during list outages using their documented hostname suffixes. Verification failure yields the public preview or login gate. Verified requests share a per-agent limit of 120 document requests per minute per web process, with `Retry-After` on 429.

Official behavior and framework references. [Next.js App Router docs](https://nextjs.org/docs), [Next.js custom server](https://nextjs.org/docs/pages/guides/custom-server), [OpenAI crawler roles](https://developers.openai.com/api/docs/bots), [Anthropic crawler roles](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler), [Google verification](https://developers.google.com/search/docs/crawling-indexing/verifying-googlebot), [Bing verification](https://www.bing.com/webmasters/help/how-to-verify-bingbot-3905dc26)

## Automatic resource AI access

The existing Topic and Subject collections remain the source of truth. Public resources are eligible by default. The `resource_crawl_approvals` collection stores the administrator's `aiAccessDisabled` opt-out and legacy reviewed metadata. No individual approval row is required. In **Resources → Topics**, open the resource AI access dialog and use **Disable AI access** or **Enable AI access**. Private or unlisted topics and topics under private or unlisted subjects are never served to crawlers, regardless of the toggle. Existing and new public resources receive generated title, subject and description metadata and are included in the sitemap automatically.

Extraction status and text are stored in MongoDB's `resource_extractions` collection. Resource requests and sitemap generation enqueue missing or stale public-resource revisions in the background. The Mongo document ID and source revision form the job key; an atomic claim prevents concurrent duplicate work. The worker uses `pdftotext` for PDF sources and local Tesseract.js with local `eng.traineddata` for image pages. It fetches only HTTPS Cloudinary source URLs, rejects redirects, caps individual source size at 20 MiB and OCR to 20 images, and removes temporary files. Install Poppler's `pdftotext` and local Tesseract English data on each app host. Set `LEARNIX_OCR_LANGUAGE_DIR` when language data is outside `/usr/share/tesseract/tessdata`. Failed jobs can be retried by visiting the resource or refreshing sitemap generation. A source revision change automatically queues a fresh extraction.

Only `ChatGPT-User` and `OAI-SearchBot` may receive the full crawler response and media. GPTBot remains blocked. Search engines receive generated public metadata, never the document transcript. Existing manual review tooling can still store reviewed metadata, but it is no longer an AI-access gate. While image OCR is running, each completed page is saved to MongoDB and included on the next verified crawler response. Resource content and image/document links are returned immediately without waiting for OCR completion.

The older review form and CLI remain available for optional public metadata and operator review. They do not control automatic AI eligibility or replace the administrator opt-out. The CLI's `revoke` action now sets the same persistent opt-out as the admin UI. Keep credentials in the operator environment. The request-time crawler path reads only selected resource, extraction and opt-out fields and does not read the User collection.

## Security and SEO

- The JWT detail API never consults crawler identity. Anonymous discovery responses omit protected text and original download links. The `/resources` listing can show up to two HTTPS image URLs for a public topic under a public subject. Anonymous resource detail and profile responses still withhold protected images. Subject visibility applies to resource discovery. Legacy upload, edit and deletion routes now require a valid owner JWT. Web callers use the existing refresh-aware client.
- Dynamic resource HTML and RSC responses, resource APIs and the sitemap carry `Cache-Control: private, no-store`. The server verifies crawler identity only for document GET requests, never for RSC or router prefetch requests. No resource HTML or transcript is stored in Redis, Next.js ISR or a shared application cache. Extracted text is revision-bound in MongoDB and ignored after a source change. A per-resource opt-out, deletion or private visibility prevents text serving immediately.
- The sitemap contains up to 10,000 recent public resources with public subjects, excluding individual opt-outs. The page produces canonical, Open Graph and Twitter metadata, `LearningResource` and `DigitalDocument` markup and a `BreadcrumbList`. Its generated title, subject and description use existing topic and subject fields. Legacy manually reviewed fields can add semester, category, exam, batch and paper details. Search engines receive public metadata only. Private resources and deleted or invalid resources return 404.
- Robots rules allow public resource discovery, disallow private route groups and block training crawlers by default. Robots directives are advisory, and application authorization remains independent.
- Existing publicly hosted media and external download links retain their original storage permissions. LEARNIX prevents anonymous disclosure of those URLs through the resource routes audited here. A previously known public URL still works on its hosting service until the owner changes the object's permissions or removes it. Only approve content whose distribution and storage policy permits it.
- Previously installed Android clients that already pass Bearer tokens retain the resource-read payload shape. Validate the deployed Android version before rolling out legacy mutation route hardening, since clients that previously relied on USN-only mutations must pass their existing JWT. Live crawler retrieval, indexing and AI citations depend on provider behavior.

References. [Google gated content guidance](https://developers.google.com/search/docs/appearance/structured-data/paywalled-content), [Google SEO docs](https://developers.google.com/search/docs), [Schema.org LearningResource](https://schema.org/LearningResource), [Schema.org DigitalDocument](https://schema.org/DigitalDocument)

## Deployment and rollback

1. Copy the relevant settings from [.env.resource-access.example](.env.resource-access.example). Keep the existing MongoDB, Redis, JWT secret and canonical hostname. Deploy to staging with crawler access disabled initially. Build with `npm run build` or `npm run build -- --webpack`.
2. Use the production NGINX and PM2 release steps below. Keep WebSocket and activity processes in place. In direct deployments, keep direct mode and use the existing certificates if Node terminates TLS.
3. Approve a staging resource. Enable `RESOURCE_CRAWLERS_ENABLED=true` and restart the process. Confirm a legitimate provider request with its source IP, and confirm the same path from a spoofed agent receives only the preview. Confirm that access to APIs and administrative routes still requires existing authentication. GPTBot remains disabled.
4. In staging, test an expired-token refresh, private owner access, Google login, Android, previews and downloads. Check resource HTML and RSC before and after crawler access, including JavaScript disabled. Compare screenshots in light and dark themes. Validate structured data with Search Console or the relevant tool and submit the sitemap after deployment approval.

To disable crawler text delivery immediately, set `RESOURCE_CRAWLERS_ENABLED=false` and restart the same process. Revoke an individual approval with the command above. For an application rollback, restore the previous build and start command, leaving the approval collection inert. Keep the API authorization fixes if rolling back only the SSR changes. A full rollback also restores the previous anonymous listing and mutation behavior. No production deployment was performed.

## Production NGINX and PM2 release

The public production responses from both hostnames identify NGINX on Ubuntu. The managed workspace does not have the production vhost or PM2 process configuration. Observing the server header establishes the public edge technology, but a host-side probe is required to establish the source address passed to Node.

1. On the production host, inspect the active HTTPS vhost with `sudo nginx -T` and check the LEARNIX PM2 process with `pm2 list`. Keep these outputs on the host. Confirm NGINX is the first public hop and locate the existing web proxy and its upstream port.
2. In the existing NGINX proxy location that serves LEARNIX document requests, add equivalent headers. Include a root-owned NGINX file with a fresh secret. Restrict the file to the account that reads the NGINX configuration. Use the same secret in the server environment as `RESOURCE_CRAWLER_PROXY_SECRET`. Generate it on the host with `openssl rand -hex 32`. Preserve the current upstream, TLS and other proxy directives.

   ```nginx
   proxy_set_header X-Learnix-Client-IP $realip_remote_addr;
   include /etc/nginx/learnix-crawler-secret.conf;
   ```

   ```nginx
   proxy_set_header X-Learnix-Proxy-Token "<same dedicated server-only secret>";
   ```

   `$realip_remote_addr` supplies the socket address before NGINX Real IP rewriting. If the Real IP module is absent, use `$remote_addr` only after establishing that NGINX does not rewrite it from request headers. Do not use `$http_x_forwarded_for` or another caller-supplied value. Preserve NGINX header inheritance by adding these directives in the same location or include as the existing `proxy_set_header` directives. Keep Node on loopback and leave its port inaccessible externally.

3. Prepare the release with [.env.resource-production.example](.env.resource-production.example) and the existing secrets. Initially override `RESOURCE_CRAWLERS_ENABLED=false`. Keep the live MongoDB, Redis, session, Google and Firebase settings. Run these commands only after deployment approval.

   ```bash
   set -a
   . "$LEARNIX_RELEASE_ENV"
   set +a
   export RESOURCE_CRAWLERS_ENABLED=false
   npm ci
   npm run build -- --webpack
   sudo nginx -t
   pm2 restart "$LEARNIX_PM2_APP" --update-env
   sudo systemctl reload nginx
   ```

   Confirm the process starts `npm start` or `node scripts/web-server.mjs`. If the existing PM2 entry calls `next start` directly, update the existing PM2 definition to use the package start script before restarting it. Retain the previous PM2 definition and NGINX vhost for rollback.

4. Set a temporary `RESOURCE_INGRESS_PROBE_TOKEN` in the host environment and restart the staged process. From a known **external** IP, request an approved resource and compare the logged `crawlerSource` with that IP. The logged Node `peer` should be loopback. Repeat with synthetic `X-Learnix-Client-IP` and `X-Forwarded-For` values. The logged crawler source should stay the same. Check that the Node port is unreachable externally. The diagnostic token only triggers a server-side log.

   ```bash
   curl -fsS -o /dev/null \
     -H "X-Learnix-Ingress-Probe: $RESOURCE_INGRESS_PROBE_TOKEN" \
     -H "X-Learnix-Client-IP: 192.0.2.15" \
     -H "X-Forwarded-For: 192.0.2.15" \
     "https://www.learnixweb.duckdns.org/resources/$APPROVED_TOPIC_ID"
   pm2 logs "$LEARNIX_PM2_APP" --lines 30 --nostream
   ```

5. Remove the probe token. Set `RESOURCE_CRAWLERS_ENABLED=true` with `RESOURCE_CRAWLER_AGENTS=ChatGPT-User,OAI-SearchBot` and restart. Temporarily enable `RESOURCE_LOG_VERIFIED_CRAWLERS` to confirm real provider retrieval from their official ranges. Check that the deployed robots and sitemap agree with the canonical host and resource approvals. Ensure NGINX serves the repository's exact `public/ads.txt` at both hostnames. If an existing `location = /ads.txt` serves a separate file, update that path from the release or use the app response.

## AdSense

The repository seller record is `google.com, pub-6122578326084125, DIRECT, f08c47fec0942fa0`. The app uses that same publisher ID in its single AdSense tag. Confirm the site is associated with that publisher account in AdSense before the rollout. The live NGINX response currently serves a different seller list.

`Mediapartners-Google` and `Google-Display-Ads-Bot` can crawl public previews and discovery files under the robots policy. They get the same public metadata as anonymous visitors. Keep Auto ads excluded from login, account, admin, and protected resource URLs while Google cannot retrieve the ad-bearing page content. If LEARNIX later chooses to monetize a gated directory, use [AdSense crawler access](https://support.google.com/adsense/answer/161351) for that explicitly approved directory and verify the site in Search Console. Use a dedicated least-privilege account permitted to view only the intended material. LEARNIX's current normal Google and JWT login flows remain intact and no crawler credentials were registered. [AdSense crawler access rules](https://support.google.com/adsense/answer/10532) · [ads.txt crawling requirements](https://support.google.com/adsense/answer/7679060)

## Files

- Follow-up admin review — `src/app/admin/resources/ResourceApprovalDialog.js`, `src/app/admin/resources/AdminResources.js`, `src/app/admin/resources/styles/AdminResources.css`, `src/app/api/admin/resources/topics/[id]/approval/route.js`, `src/app/api/admin/resources/topics/route.js`, `src/lib/resource-approval.mjs`.
- Follow-up release and ads — `src/lib/resource-ingress.mjs`, `.env.resource-production.example`, `src/app/layout.js`, `public/ads.txt`.

- Rendering and discovery — `src/app/resources/[id]/{page,not-found,WorkTopicClient,WorkTopicPage}.js`, `src/app/resources/WorkSearchInterface.js`, `src/app/{robots,sitemap}.js`, `next.config.mjs`, `.gitignore`.
- Server and approval — `scripts/{web-server,resource-approval}.mjs`, `package.json`, `src/lib/{resource-crawlers.mjs,resource-policy.mjs,resource-detail.js,resource-discovery.js,db.js}`, `.env.resource-access.example`.
- Authentication and resource APIs — `src/lib/{authSessions,searchHelper}.js`, `src/app/api/auth/{route,google-login/route,google-signup/route,google/signup/route,login/route,otp/verify/route,refresh/route}.js`, `src/app/api/work/{getall/route,getbytopicid/[id]/route,getbysubjectid/[id]/route,oldest/paged/route,paged/route,relevant/route,search/route,search-oldest/route}.js`, `src/app/api/{hero-search,resources,user,user/topics}/route.js`, `src/app/api/subject/{delete,rename}/route.js`, `src/app/api/topic/{delete,deleteimage,rename,update,upload}/route.js`.
- Client call sites and verification — `src/app/upload/{DeleteSubjectButton,DeleteTopicButton,PDFProcessor,SubjectsGrid,TopicCard}.js`, `src/app/workspace/AllUsersRecords.js`, `scripts/tests/resource-access.test.mjs`.

## Initial SSR verification report

| Check | Result |
| --- | --- |
| Production build | `npm run build -- --webpack` passed. The build reports the resource detail route, robots and sitemap as dynamic. The default Turbopack invocation did not complete in this workspace. |
| JavaScript compilation | `tsc --allowJs --checkJs false --noEmit -p jsconfig.json` passed. The repository does not define a dedicated type-check script. |
| Unit and route tests | All five cases in `scripts/tests/resource-access.test.mjs` passed. They cover provider IP matching, spoofed identities, request isolation, approval revisions, expired or missing Bearer authentication and member API status and cache headers. |
| HTTP security | The compiled app passed localhost tests with synthetic MongoDB, Redis, JWT and provider-list fixtures. Approved crawler HTML contained escaped text. Anonymous HTML, spoofed requests, Googlebot previews and RSC requests sent no protected markers. Anonymous requests after a crawler request remained gated. A crawler received 401 from the resource API and 403 from the admin API. Anonymous mutation attempts received 401. Private and missing resources returned 404. |
| SEO | The synthetic approved URL appeared in the XML sitemap. The private fixture did not. Headless Chrome displayed the anonymous preview with JavaScript disabled. The local checks do not validate how a live service indexes or presents results. |
| UI | Captured before-and-after authenticated screenshots under light and dark browser settings. Key layout bounds and computed styles matched for the tested desktop viewport. The dark screenshots matched pixel for pixel. The light screenshot difference was confined to the navbar logo fallback. The missing-avatar fallback now reserves the existing image dimensions. |
| PDF extraction | Extracted text from a synthetic PDF and rejected an unsupported input. Scanned documents require reviewed OCR or a preview-only approval. |
| Repository lint and existing tests | Repository-wide lint still reports the same 101 baseline errors. The existing activity tests fail in the baseline and updated workspace on DynamoDB connectivity, a timeline assertion and Redis connectivity. Focused lint checks for the resource implementation and tests passed. |
| Production and device checks | Local fixtures do not validate actual provider IP egress, production ingress, Google OAuth, the installed Android build or legacy public storage permissions. Complete these checks in staging before enabling crawler access. |


## Follow-up verification

| Check | Result |
| --- | --- |
| Production public endpoints | Anonymous HTTPS GETs returned 200 for `ads.txt`, `robots.txt` and `sitemap.xml` on `www.learnixweb.duckdns.org` and `learnixweb.duckdns.org`. Production response headers identify NGINX. The live seller list does not contain the requested new publisher ID. |
| Ingress and OpenAI bots | The compiled app passed a localhost test behind actual NGINX. Synthetic official IP ranges authorized both OpenAI agents. Direct-origin requests without the proxy secret, injected forwarding headers from an unapproved source, GPTBot, Google and Bing, AdSense and the RSC path did not deliver the transcript. The actual production upstream address and live provider retrieval still require host-side verification. |
| Approvals and SEO | The localhost test passed admin-gated review, existing approval update, stale update rejection and immediate revocation. The public preview included semester and exam metadata, and ads.txt and the sitemap loaded anonymously. |
| Build and local tests | Webpack production build, JavaScript no-emit compilation and eight focused checks passed. The repository lint count was unchanged from the starting commit at 101 errors and 446 warnings. Turbopack reached optimized compilation and timed out on both the updated workspace and an isolated copy of the starting commit with its own dependencies. This reproduces the issue on the baseline but does not establish the underlying cause. The existing activity suites also reproduced their baseline DynamoDB connectivity, Redis connectivity and timeline assertion failures. |
| Authentication | The web Google route produced a valid fixture access JWT and the HttpOnly resource cookie. The Android Google route preserved the native access and refresh token and device identifier contract. These tests used a mocked Google verifier. An Android-style Bearer request reached the live app code in the localhost deployment. The production resource API returned 401 to an anonymous request. An actual Google consent flow and installation on a physical Android device remain staging checks. |


## Debugging the third-semester final exam resource

The last successful read-only database check found resource `6b224b8ed8e7f18f4fe92da9`, **Final Exam 3rd Sem[2025-27]**, under **3rd sem question papers (2026-27)**. Both records were public and the topic had 18 images. The workspace contains a private OCR draft from all 18 pages. After this automatic-extraction change, an approved revision is no longer needed. The worker will extract and store text for the current revision when the public resource page or sitemap is requested, unless an administrator has disabled AI access.

The workspace has a private, ignored draft at `.resource-reviews/6b224b8ed8e7f18f4fe92da9.json` with OCR text from all 18 pages. Review the text against the images, check distribution rights and confirm the public course details before publishing. The draft records the source revision, requested agents and an unset distribution attestation. The approval CLI also supports OCR for future uploads. It uses the installed Tesseract.js dependency and local `eng.traineddata`, with no document upload to a third-party OCR service. Set `LEARNIX_OCR_LANGUAGE_DIR` to the local language-data directory. On Ubuntu it is commonly under `/usr/share/tesseract-ocr/`. Input is capped at 20 images, 10 MiB per image and 20 seconds per OCR process.

### Environment and NGINX checks

The custom server now loads Next.js production environment files before reading its bind address, port, mode or credentials. Exported PM2 values take precedence over the files. Start PM2 from the release directory and use the existing upstream port. Use `HOSTNAME_BIND=127.0.0.1`, `RESOURCE_CRAWLER_INGRESS=nginx` and a matching `RESOURCE_CRAWLER_PROXY_SECRET` in the production environment and `/etc/nginx/snippets/learnix-crawler-ingress.conf`. Keep `RESOURCE_CRAWLERS_ENABLED=false` during the startup and ingress checks. A missing or invalid configuration stops startup with a targeted error and omits secret values. The existing NGINX snippet needs no additional directives if it overwrites both headers exactly as shown above and forwards them through the active proxy location.

After deployment approval, run the production release commands above. Confirm the loopback listener with `ss -ltn` and HTTP 200 from the public page. Probe ingress from an external IP and check the logged peer, crawler source and `crawlerEnabled` flag. A restart with `--update-env` can retain stale exported values if the PM2 definition still declares them. Verify effective flags using the probe and check the active PM2 definition before retrying. A rollback can restore the previous working server and NGINX configuration, or simply disable the crawler feature and restart if the deployment itself is healthy.

### Verify this resource after approval

1. Inspect the current database record without returning documents or credentials. This may fail if the host cannot resolve or reach MongoDB.

   ```bash
   node --env-file=.env scripts/resource-approval.mjs inspect 6b224b8ed8e7f18f4fe92da9
   ```

2. Confirm both the topic and subject remain public. In **Resources → Topics**, open **Resource AI access** and confirm AI access is enabled. Disable it there to withdraw crawler text access for that resource.
3. Verify the production feature flag and NGINX probe. Confirm the production server can fetch both official OpenAI range lists. Paste the exact resource URL into ChatGPT and ask about its question paper content. Check that the server records a verified OpenAI crawler on that path. A forged User-Agent continues to get the public preview. [OpenAI crawler identities and IP ranges](https://developers.openai.com/api/docs/bots)
4. Recheck the same resource anonymously and with a crawler User-Agent from your own IP. Both should receive only public metadata. Confirm that an authenticated browser still displays the full document and the public listing shows no more than two previews.

### Release verification status

The Webpack build and 11 focused tests passed. The current workspace could not reconnect to the configured database because the MongoDB SRV DNS lookup returned `ECONNREFUSED`. The prior read-only lookup of this resource found 18 public images, and the local private OCR draft contains 33,523 characters. No production release, feature switch or database write was applied. The host-side PM2 restart, production NGINX probe and an actual OpenAI-origin request remain unverified here.

## Public search and discovery

Open `/search?q=java`, `/search?q=dsa+question+paper`, or `/search?q=mern&type=study-material`. Supported type values are `resource`, `study-material`, `question-paper`, `update`, and `article`. Page numbers start at 1. Results and absolute links are present in the HTML without login or JavaScript. Question paper collections link to the existing subject view. Study materials link to the existing shared file view. Those destinations retain their document access rules.

The query pages use `noindex, follow`. Curated pages under `/search/browse/` expose public result links and can be indexed when they contain results. The sitemap includes public resource and update URLs and category entry points. The robots policy still blocks GPTBot and allows public discovery. Googlebot receives the ordinary public search response. Verified OpenAI requests to individual resources still use the existing crawler HTML branch.

Search uses MongoDB text indexes and indexed references across the existing collections. Keyword matching covers older records as well as recent ones. MongoDB ranks matches and returns the result window needed for each page. A reviewed transcript can contribute to matching only when its revision is current and AI access is enabled. Search does not display transcript excerpts.

Before releasing this version, run `node scripts/setup-global-search.mjs` with the application's existing MongoDB configuration and a database account allowed to create indexes. The command is safe to rerun. If a collection already has a different text index, reconcile the definitions before release. The setup command leaves existing indexes in place. No additional environment variables or proxy changes are required.

For deployment verification, build with `npm run build -- --webpack`, start the existing custom server, and request `/search?q=java`, `/search/browse/resource`, `/robots.txt`, and `/sitemap.xml` without cookies. Check the initial response for result anchors and `noindex, follow` on query pages. Confirm a known private or unlisted record does not appear and that the existing Android Bearer resource API still returns its expected response before rolling out.


## AI client search integration

### Local verification status (2026-12-30)

The webpack production build passed after adding `/openapi.json` and the MCP tool metadata. Targeted ESLint on the MCP route passed. The global-search and resource-access regression suites passed (2 test files). MCP search IDs are now type-qualified (`resource:<id>`, `article:<id>`, etc.); fetch accepts that stable ID and checks its public visibility independently.

The homepage `/api/hero-search` route and server-rendered `/search` page still use different search implementations. Live MongoDB comparisons for Java, DSA, AIML, MERN, and category terms; Redis cache and invalidation tests; p50/p95 latency measurements; and MCP Inspector execution are not verified locally. Do not claim search consistency or production crawler ingress behavior until those checks pass on the deployed architecture. No production deployment was performed.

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
