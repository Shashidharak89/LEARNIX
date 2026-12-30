import { createServer as createHttpServer } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { readFile } from "node:fs/promises";
import next from "next";
import { loadWebServerConfig } from "./web-server-config.mjs";
import { consumeInternalHeader } from "../src/lib/resource-ingress.mjs";
import { crawlerContext, verifyCrawler } from "../src/lib/resource-crawlers.mjs";

import { sendCrawlerHtml } from "./resource-crawler-html.mjs";

function startupFailure(stage, reason) {
  console.error(`LEARNIX startup failed (${stage}): ${reason}`);
  process.exitCode = 1;
}

function isResourceCrawlerPath(path) {
  return /^\/resources\/[a-f\d]{24}(?:\/media\/(?:image-\d{1,3}|document))?$/i.test(path ?? "");
}

async function start() {
  let config;
  try {
    config = loadWebServerConfig();
  } catch (error) {
    startupFailure("configuration", error.message);
    return;
  }
  const { hostname, port, crawlerClientIp, certPath, keyPath } = config;
  let server;
  try {
    server = certPath ? createHttpsServer({
      cert: await readFile(certPath), key: await readFile(keyPath),
    }) : createHttpServer();
  } catch {
    startupFailure("TLS", "Check certificate and private-key files and permissions");
    return;
  }

  const app = next({ dev: false, hostname, port, httpServer: server });
  try {
    await app.prepare();
  } catch {
    startupFailure("Next.js", "Check the production build and its server configuration");
    return;
  }
  const handle = app.getRequestHandler();

  const counters = new Map();
  const searchCounters = new Map();
  const minute = 60000;
  setInterval(() => {
    const now = Date.now();
    for (const [key, reset] of searchCounters) {
      if (reset.until <= now) searchCounters.delete(key);
    }
    for (const [crawler, entry] of counters) {
      if (entry.reset <= now) counters.delete(crawler);
    }
  }, minute).unref();

  server.on("request", async (req, res) => {
    try {
      const ip = crawlerClientIp(req);
      const path = req.url?.split("?", 1)[0];
      if (path === "/search" || /^\/search\/browse\/[a-z-]+$/.test(path ?? "") || path === "/api/public/search" || path === "/mcp") {
        const now = Date.now();
        const keys = ["global", ip || "unknown"];
        for (const key of keys) {
          let entry = searchCounters.get(key);
          if (!entry || entry.until <= now) {
            entry = { count: 0, until: now + minute };
            searchCounters.set(key, entry);
          }
          if (++entry.count > (key === "global" ? 240 : 45)) {
            res.writeHead(429, { "Retry-After": String(Math.ceil((entry.until - now) / 1000)), "Cache-Control": "private, no-store" });
            res.end("Too many search requests");
            return;
          }
        }
      }
      const crawlerEnabled = process.env.RESOURCE_CRAWLERS_ENABLED === "true";
      const eligible = crawlerEnabled &&
        req.method === "GET" && isResourceCrawlerPath(path) &&
        !req.headers.rsc && !req.headers["next-router-prefetch"];
      const crawler = eligible ? await verifyCrawler(req.headers["user-agent"], ip) : null;
      const probe = process.env.RESOURCE_INGRESS_PROBE_TOKEN;
      const providedProbe = consumeInternalHeader(req, "x-learnix-ingress-probe");
      if (probe && providedProbe === probe &&
          req.method === "GET" && isResourceCrawlerPath(path)) {
        console.info("Resource ingress probe", { peer: req.socket.remoteAddress, crawlerSource: ip, crawlerEnabled, verifiedCrawler: crawler });
      }
      if (crawler && process.env.RESOURCE_LOG_VERIFIED_CRAWLERS === "true") {
        console.info("Verified resource crawler", { agent: crawler, path });
      }
      if (crawler) {
        const now = Date.now();
        let bucket = counters.get(crawler);
        if (!bucket || bucket.reset <= now) {
          bucket = { count: 0, reset: now + minute };
          counters.set(crawler, bucket);
        }
        if (++bucket.count > 120) {
          res.writeHead(429, { "Retry-After": String(Math.ceil((bucket.reset - now) / 1000)), "Cache-Control": "private, no-store" });
          res.end("Too many requests");
          return;
        }
      }
      const resourceId = /^\/resources\/([a-f\d]{24})$/i.exec(path ?? "")?.[1]?.toLowerCase();
      if (resourceId && (crawler === "ChatGPT-User" || crawler === "OAI-SearchBot")) {
        await sendCrawlerHtml(res, resourceId, crawler);
        return;
      }
      if (resourceId && /(?:^|[\s;(])(?:ChatGPT-User|OAI-SearchBot|GPTBot)(?=\/|[\s;)]|$)/i.test(req.headers["user-agent"] ?? "")) {
        res.writeHead(404, { "Cache-Control": "private, no-store" });
        res.end();
        return;
      }
      await crawlerContext.run(crawler, () => handle(req, res));
    } catch {
      if (!res.headersSent) res.writeHead(500, { "Cache-Control": "private, no-store" });
      res.end();
    }
  });
  server.once("error", (error) => {
    const reason = error.code === "EADDRINUSE" ? "The configured address and port are already in use"
      : "Check the configured bind address and port permissions";
    startupFailure("listen", reason);
  });
  server.listen(port, hostname);
}

start().catch(() => {
  startupFailure("web server", "Unexpected initialization error");
});
