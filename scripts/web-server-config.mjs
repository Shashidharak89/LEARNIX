import nextEnv from "@next/env";
import { createCrawlerIngress } from "../src/lib/resource-ingress.mjs";

export function loadWebServerConfig(cwd = process.cwd()) {
  process.env.NODE_ENV = "production";
  // Match Next.js .env.production.local, .env.local, .env.production and .env precedence.
  nextEnv.loadEnvConfig(cwd, false, {
    info() {},
    error() { throw new Error("Cannot load production environment files"); },
  });
  const hostname = process.env.HOSTNAME_BIND || "0.0.0.0";
  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Set PORT to an integer from 1 through 65535");
  }
  const crawlerClientIp = createCrawlerIngress(
    process.env.RESOURCE_CRAWLER_INGRESS || "direct", hostname, process.env.RESOURCE_CRAWLER_PROXY_SECRET,
  );
  const certPath = process.env.LEARNIX_TLS_CERT;
  const keyPath = process.env.LEARNIX_TLS_KEY;
  if (Boolean(certPath) !== Boolean(keyPath)) throw new Error("Configure both TLS file paths");
  return { hostname, port, crawlerClientIp, certPath, keyPath };
}
