# LEARNIX resource SSR, crawler access and SEO

## Request handling

The Next.js 16 App Router serves `/resources/[id]` as a dynamic Node-rendered route. Metadata and page rendering share one request-local resource lookup. Browser logins and refresh responses set a short-lived, HttpOnly JWT cookie scoped to `/resources`. The server checks it using the same JWT, session record and Redis validation as a Bearer request. API consumers still use the Bearer token and existing refresh contracts. An existing browser with only a localStorage access token can recover through the same JWT API after hydration. A private resource first opened without a valid server-visible token uses the 404 boundary until that client check succeeds. The client uses the existing resource components, styles, PDF tools, sharing, reviews and Learn Later controls. The detail API still records views.

Anonymous visitors see the sign-in card. A reviewed, public resource can show its approved title and description inside that card. Googlebot and Bingbot receive that same preview. The full document is available to JWT-authenticated users and, for specifically approved revisions, to verified AI search or user-directed crawlers. The crawler view renders escaped plain text in server HTML along with the approved educational metadata, dates and canonical link. It has no user payload, file links, or download controls.

### Provider verification

| Agent | Role | Verification source |
| --- | --- | --- |
| ChatGPT-User | User-directed retrieval | [OpenAI ChatGPT-User IP ranges](https://openai.com/chatgpt-user.json) |
| OAI-SearchBot | AI search | [OpenAI search IP ranges](https://openai.com/searchbot.json) |
| Googlebot | Search indexing of public preview | [Google common crawler ranges](https://developers.google.com/static/crawling/ipranges/common-crawlers.json) |
| Bingbot | Search indexing of public preview | [Bingbot IP ranges](https://www.bing.com/toolbox/bingbot.json) |
| Claude-User and Claude-SearchBot | User-directed retrieval and AI search | [Anthropic shared bot ranges](https://claude.com/crawling/bots.json) |
| PerplexityBot and Perplexity-User | AI search and user-directed retrieval | [Perplexity crawler documentation and IP ranges](https://docs.perplexity.ai/docs/resources/perplexity-crawlers) |
| GPTBot | OpenAI model training | [GPTBot IP ranges](https://openai.com/gptbot.json) when enabled globally and on the specific resource |
| ClaudeBot | Anthropic model training | Blocked by policy and robots.txt |

The production entry point runs inside the existing Node web process. It matches the exact agent name and the TCP peer address against that provider's official IPv4 or IPv6 ranges. It does not read forwarded IP headers. It passes the result through request-local Node context with no HTTP identity header or service credential. Provider lists are fetched on demand and refreshed at most once per hour per source. Failed refreshes disable IP-based verification until a retry after one minute. Enable `RESOURCE_CRAWLER_DNS_FALLBACK=true` to permit forward-confirmed reverse DNS for Googlebot and Bingbot during list outages using their documented hostname suffixes. Verification failure yields the public preview or login gate. Verified requests share a per-agent limit of 120 document requests per minute per web process, with `Retry-After` on 429.

Official behavior and framework references. [Next.js App Router docs](https://nextjs.org/docs), [Next.js custom server](https://nextjs.org/docs/pages/guides/custom-server), [OpenAI crawler roles](https://developers.openai.com/api/docs/bots), [Anthropic crawler roles](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler), [Google verification](https://developers.google.com/search/docs/crawling-indexing/verifying-googlebot), [Bing verification](https://www.bing.com/webmasters/help/how-to-verify-bingbot-3905dc26)

## Approving resources

The existing Topic and Subject collections remain the source of truth. Existing resources are unapproved by default. The new MongoDB collection `resource_crawl_approvals` is created on its first publish. Its default `_id` index is sufficient for request-time retrieval. No backfill or schema migration is required. Use a credential with read access to `topics` and `subjects` and write access to the approval collection for the operator workflow. Keep it in the operator environment. The Next.js crawler branch only reads selected resource and approval fields and does not read the User collection.

1. Confirm that the topic and its parent subject are public and that LEARNIX has permission to distribute the intended excerpt to the selected services.
2. Obtain the authorized original PDF from its uploader or the existing storage workflow. Use a local file. Run the extraction in a low-privilege, resource-limited environment with a patched Poppler `pdftotext` binary. The script accepts PDFs up to 20 MiB, reads up to 200 pages and bounds parsing time and output. It does not retrieve URLs. Resource uploads that only have rendered images, scanned PDFs, unsupported files and extraction failures can use a reviewed manual transcript or remain preview-only.
3. Review the JSON. Write a public description of up to 300 characters, complete applicable course fields, remove personal information and review all text. Set `distributionApproved` to `true` and list the exact permitted agents in `crawlers`. Keep `crawlers` empty for a preview-only resource. The JSON contains unpublished text, so store it privately.
4. Publish using the same topic ID. The command checks that the topic and subject still match the reviewed revision. Re-run the review after editing, replacing, renaming or transferring the document. Unlisting or deleting the resource or its parent suppresses serving and sitemap discovery. Revoke explicitly to remove approval permanently, including before a later republication of the same revision.

```bash
umask 077
node --env-file=.env scripts/resource-approval.mjs prepare <topic-id> /private/source.pdf > /private/review.json
node --env-file=.env scripts/resource-approval.mjs publish <topic-id> /private/review.json
node --env-file=.env scripts/resource-approval.mjs revoke <topic-id>
```

## Security and SEO

- The JWT detail API never consults crawler identity. Resource listing and profile endpoints with anonymous discovery send public metadata, with text, file links and image URLs withheld. Subject visibility applies to resource discovery. Legacy upload, edit and deletion routes now require a valid owner JWT. Web callers use the existing refresh-aware client.
- Dynamic resource HTML and RSC responses, resource APIs and the sitemap carry `Cache-Control: private, no-store`. The server verifies crawler identity only for document GET requests, never for RSC or router prefetch requests. No resource HTML or transcript is stored in Redis, Next.js ISR or a shared application cache. The per-request memoization ends with the request. A changed approval, deletion, private visibility or changed revision is reflected on subsequent requests.
- The sitemap contains existing public pages and currently eligible approved previews. It is bounded to the most recent 10,000 approvals by resource ID. The page produces canonical, Open Graph and Twitter metadata, `LearningResource` and `DigitalDocument` markup and a `BreadcrumbList`. Gated sections have `isAccessibleForFree`, `hasPart` and a matching selector on member document content. The protected section uses `data-nosnippet`. General search engines index the same preview anonymous visitors can see. Unapproved resources have `noindex`. Deleted or invalid resources return 404.
- Robots rules allow public resource discovery, disallow private route groups and block training crawlers by default. Robots directives are advisory, and application authorization remains independent.
- Existing publicly hosted media and external download links retain their original storage permissions. LEARNIX prevents anonymous disclosure of those URLs through the resource routes audited here. A previously known public URL still works on its hosting service until the owner changes the object's permissions or removes it. Only approve content whose distribution and storage policy permits it.
- Previously installed Android clients that already pass Bearer tokens retain the resource-read payload shape. Validate the deployed Android version before rolling out legacy mutation route hardening, since clients that previously relied on USN-only mutations must pass their existing JWT. Live crawler retrieval, indexing and AI citations depend on provider behavior.

References. [Google gated content guidance](https://developers.google.com/search/docs/appearance/structured-data/paywalled-content), [Google SEO docs](https://developers.google.com/search/docs), [Schema.org LearningResource](https://schema.org/LearningResource), [Schema.org DigitalDocument](https://schema.org/DigitalDocument)

## Deployment and rollback

1. Copy the relevant settings from [.env.resource-access.example](.env.resource-access.example). Keep the existing MongoDB, Redis, JWT secret and canonical hostname. Deploy to staging with crawler access disabled initially. Build with `npm run build` or `npm run build -- --webpack`.
2. Restart the existing PM2 web process using `npm start` from the repository. Install no new networking layer. If the current command calls `next start` directly, update it to invoke the package start script. Keep existing WebSocket or activity processes in place. Node must see the actual public peer IP to verify crawlers. If the hosting path presents a local or private proxy address instead, crawler authorization fails closed. Validate ingress before enabling it. For a directly exposed Node deployment, provide the existing HTTPS certificate and key paths if Node terminates TLS.
3. Approve a staging resource. Enable `RESOURCE_CRAWLERS_ENABLED=true` and restart the process. Confirm a legitimate provider request with its source IP, and confirm the same path from a spoofed agent receives only the preview. Confirm that access to APIs and administrative routes still requires existing authentication. Keep GPTBot disabled unless a resource-specific training permission has been approved.
4. In staging, test an expired-token refresh, private owner access, Google login, Android, previews and downloads. Check resource HTML and RSC before and after crawler access, including JavaScript disabled. Compare screenshots in light and dark themes. Validate structured data with Search Console or the relevant tool and submit the sitemap after deployment approval.

To disable crawler text delivery immediately, set `RESOURCE_CRAWLERS_ENABLED=false` and restart the same process. Revoke an individual approval with the command above. For an application rollback, restore the previous build and start command, leaving the approval collection inert. Keep the API authorization fixes if rolling back only the SSR changes. A full rollback also restores the previous anonymous listing and mutation behavior. No production deployment was performed.

## Files

- Rendering and discovery — `src/app/resources/[id]/{page,not-found,WorkTopicClient,WorkTopicPage}.js`, `src/app/resources/WorkSearchInterface.js`, `src/app/{robots,sitemap}.js`, `next.config.mjs`, `.gitignore`.
- Server and approval — `scripts/{web-server,resource-approval}.mjs`, `package.json`, `src/lib/{resource-crawlers.mjs,resource-policy.mjs,resource-detail.js,resource-discovery.js,db.js}`, `.env.resource-access.example`.
- Authentication and resource APIs — `src/lib/{authSessions,searchHelper}.js`, `src/app/api/auth/{route,google-login/route,google-signup/route,google/signup/route,login/route,otp/verify/route,refresh/route}.js`, `src/app/api/work/{getall/route,getbytopicid/[id]/route,getbysubjectid/[id]/route,oldest/paged/route,paged/route,relevant/route,search/route,search-oldest/route}.js`, `src/app/api/{hero-search,resources,user,user/topics}/route.js`, `src/app/api/subject/{delete,rename}/route.js`, `src/app/api/topic/{delete,deleteimage,rename,update,upload}/route.js`.
- Client call sites and verification — `src/app/upload/{DeleteSubjectButton,DeleteTopicButton,PDFProcessor,SubjectsGrid,TopicCard}.js`, `src/app/workspace/AllUsersRecords.js`, `scripts/tests/resource-access.test.mjs`.

## Local verification report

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
