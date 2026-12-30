import { createServer as createHttpServer } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { readFile } from "node:fs/promises";
import next from "next";
import { consumeInternalHeader, createCrawlerIngress } from "../src/lib/resource-ingress.mjs";
import { crawlerContext, verifyCrawler } from "../src/lib/resource-crawlers.mjs";

async function start() {
  process.env.NODE_ENV = process.env.NODE_ENV || "production";
  const hostname = process.env.HOSTNAME_BIND || "0.0.0.0";
  const port = Number(process.env.PORT || 3000);
  const app = next({ dev: false, hostname, port });
  await app.prepare();
  const handle = app.getRequestHandler();
  const crawlerClientIp = createCrawlerIngress(
    process.env.RESOURCE_CRAWLER_INGRESS || "direct", hostname, process.env.RESOURCE_CRAWLER_PROXY_SECRET,
  );
  const certPath = process.env.LEARNIX_TLS_CERT;
  const keyPath = process.env.LEARNIX_TLS_KEY;
  if (Boolean(certPath) !== Boolean(keyPath)) throw new Error("Configure both TLS file paths");
  const server = certPath ? createHttpsServer({
    cert: await readFile(certPath), key: await readFile(keyPath),
  }) : createHttpServer();

  const counters = new Map();
  const minute = 60000;
  setInterval(() => {
    const now = Date.now();
    for (const [crawler, entry] of counters) {
      if (entry.reset <= now) counters.delete(crawler);
    }
  }, minute).unref();

  server.on("request", async (req, res) => {
    try {
      const ip = crawlerClientIp(req);
      const path = req.url?.split("?", 1)[0];
      const eligible = process.env.RESOURCE_CRAWLERS_ENABLED === "true" &&
        req.method === "GET" && /^\/resources\/[a-f\d]{24}$/i.test(path ?? "") &&
        !req.headers.rsc && !req.headers["next-router-prefetch"];
      const crawler = eligible ? await verifyCrawler(req.headers["user-agent"], ip) : null;
      const probe = process.env.RESOURCE_INGRESS_PROBE_TOKEN;
      const providedProbe = consumeInternalHeader(req, "x-learnix-ingress-probe");
      if (probe && providedProbe === probe &&
          req.method === "GET" && /^\/resources\/[a-f\d]{24}$/i.test(path ?? "")) {
        console.info("Resource ingress probe", { peer: req.socket.remoteAddress, crawlerSource: ip, verifiedCrawler: crawler });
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
      await crawlerContext.run(crawler, () => handle(req, res));
    } catch {
      if (!res.headersSent) res.writeHead(500, { "Cache-Control": "private, no-store" });
      res.end();
    }
  });
  server.listen(port, hostname);
}

start().catch(() => {
  console.error("LEARNIX web server failed to start");
  process.exitCode = 1;
});
