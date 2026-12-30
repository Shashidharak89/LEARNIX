import { isIP } from "node:net";
import { timingSafeEqual } from "node:crypto";

const IP_HEADER = "x-learnix-client-ip";
const TOKEN_HEADER = "x-learnix-proxy-token";
const loopback = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const secretPattern = /^[a-zA-Z0-9_-]{43,128}$/;

export function consumeInternalHeader(req, name) {
  const value = req.headers[name];
  delete req.headers[name];
  const raw = req.rawHeaders;
  if (Array.isArray(raw)) {
    for (let index = raw.length - 2; index >= 0; index -= 2) {
      if (raw[index].toLowerCase() === name) raw.splice(index, 2);
    }
  }
  return value;
}

export function createCrawlerIngress(mode, bindAddress, secret = "") {
  if (mode !== "direct" && mode !== "nginx") throw new Error("Unknown resource crawler ingress mode");
  if (mode === "nginx") {
    if (!loopback.has(bindAddress)) throw new Error("Set HOSTNAME_BIND to a loopback address for NGINX ingress");
    if (!secretPattern.test(secret)) throw new Error("Set RESOURCE_CRAWLER_PROXY_SECRET to the same base64url value as the NGINX snippet");
  }
  const expected = Buffer.from(secret);

  return function clientIp(req) {
    const peer = req.socket.remoteAddress;
    const address = consumeInternalHeader(req, IP_HEADER);
    const token = consumeInternalHeader(req, TOKEN_HEADER);

    if (mode === "direct") return peer;
    if (!loopback.has(peer) || typeof address !== "string" || address.includes("%") || !isIP(address) ||
        typeof token !== "string" || !secretPattern.test(token)) return null;
    const supplied = Buffer.from(token);
    return supplied.length === expected.length && timingSafeEqual(supplied, expected) ? address : null;
  };
}
