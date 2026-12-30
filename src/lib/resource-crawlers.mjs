/* global AbortSignal */
import { Resolver } from "node:dns/promises";
import { AsyncLocalStorage } from "node:async_hooks";
import { BlockList, isIP } from "node:net";

const sources = {
  "ChatGPT-User": "https://openai.com/chatgpt-user.json",
  "OAI-SearchBot": "https://openai.com/searchbot.json",
  Googlebot: "https://developers.google.com/static/crawling/ipranges/common-crawlers.json",
  bingbot: "https://www.bing.com/toolbox/bingbot.json",
  "Claude-User": "https://claude.com/crawling/bots.json",
  "Claude-SearchBot": "https://claude.com/crawling/bots.json",
  PerplexityBot: "https://www.perplexity.ai/perplexitybot.json",
  "Perplexity-User": "https://www.perplexity.ai/perplexity-user.json",
  GPTBot: "https://openai.com/gptbot.json",
};

export const searchEngines = new Set(["Googlebot", "bingbot"]);
const contextKey = Symbol.for("learnix.resource-crawler-context");
export const crawlerContext = globalThis[contextKey] ?? new AsyncLocalStorage();
globalThis[contextKey] = crawlerContext;
const candidates = new RegExp(`(?:^|[\\s;(])(${Object.keys(sources).join("|")})(?=/[0-9]|[\\s;)]|$)`, "gi");
const cache = new Map();
const reverseDomains = { Googlebot: ".googlebot.com", bingbot: ".search.msn.com" };
const dnsCache = new Map();
const refreshInterval = 60 * 60 * 1000;

function normalizeIp(ip) {
  return ip?.replace(/^::ffff:(?=\d+\.)/i, "");
}

export function parseRanges(data) {
  if (!Array.isArray(data?.prefixes) || !data.prefixes.length || data.prefixes.length > 5000) {
    throw new Error("Invalid provider IP list");
  }
  const ranges = new BlockList();
  for (const entry of data.prefixes) {
    const cidr = entry?.ipv4Prefix ?? entry?.ipv6Prefix;
    const [address, prefix, extra] = typeof cidr === "string" ? cidr.split("/") : [];
    const family = isIP(address ?? "");
    if (extra !== undefined || !family || !/^\d{1,3}$/.test(prefix ?? "") ||
        Number(prefix) < (family === 4 ? 8 : 16) || Number(prefix) > (family === 4 ? 32 : 128)) {
      throw new Error("Invalid provider subnet");
    }
    ranges.addSubnet(address, Number(prefix), family === 4 ? "ipv4" : "ipv6");
  }
  return ranges;
}

async function fetchRanges(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(2500), redirect: "error" });
  if (!response.ok || !response.body) throw new Error("Provider unavailable");
  const chunks = [];
  let length = 0;
  for await (const chunk of response.body) {
    length += chunk.length;
    if (length > 512 * 1024) throw new Error("IP list exceeds size limit");
    chunks.push(chunk);
  }
  return parseRanges(JSON.parse(Buffer.concat(chunks).toString("utf8")));
}

async function rangesFor(url) {
  const cached = cache.get(url);
  if (cached && cached.until > Date.now()) return cached.result;
  const entry = { until: Date.now() + refreshInterval };
  entry.result = fetchRanges(url).catch(() => {
    entry.until = Date.now() + 60000;
    return null;
  });
  cache.set(url, entry);
  return entry.result;
}

async function checkReverseDns(name, ip, family) {
  const domain = reverseDomains[name];
  const key = `${name}:${ip}`;
  const cached = dnsCache.get(key);
  if (cached && cached.until > Date.now()) return cached.result;
  if (dnsCache.size >= 512) return false;
  const resolver = new Resolver({ timeout: 1000, tries: 1 });
  const timer = setTimeout(() => resolver.cancel(), 2200);
  const result = (async () => {
    const names = await resolver.reverse(ip);
    const match = names.find((hostname) => hostname.toLowerCase().replace(/\.$/, "").endsWith(domain));
    if (!match) return false;
    const addresses = await (family === 4 ? resolver.resolve4(match) : resolver.resolve6(match));
    const exact = new BlockList();
    const type = family === 4 ? "ipv4" : "ipv6";
    exact.addAddress(ip, type);
    return addresses.some((address) => exact.check(address, type));
  })().catch(() => false).finally(() => clearTimeout(timer));

  const until = Date.now() + 60000;
  dnsCache.set(key, { result, until });
  const cleanup = setTimeout(() => {
    if (dnsCache.get(key)?.until === until) dnsCache.delete(key);
  }, 60000);
  cleanup.unref();
  return result;
}

export async function verifyCrawler(userAgent, socketIp) {
  const ip = normalizeIp(socketIp);
  const family = isIP(ip ?? "");
  if (!family || typeof userAgent !== "string" || userAgent.length > 1024) return null;
  const matches = [...userAgent.matchAll(candidates)];
  if (matches.length !== 1 || /(?:^|[\s;(])ClaudeBot(?:\/|[\s;)]|$)/i.test(userAgent)) return null;
  const name = Object.keys(sources).find((key) => key.toLowerCase() === matches[0][1].toLowerCase());
  if (name === "GPTBot") return null;
  const configuredAgents = process.env.RESOURCE_CRAWLER_AGENTS;
  if (configuredAgents !== undefined && !configuredAgents.split(",").map((agent) => agent.trim()).includes(name)) return null;
  const ranges = await rangesFor(sources[name]);
  if (ranges) return ranges.check(ip, family === 4 ? "ipv4" : "ipv6") ? name : null;
  if (process.env.RESOURCE_CRAWLER_DNS_FALLBACK === "true" && reverseDomains[name]) {
    return await checkReverseDns(name, ip, family) ? name : null;
  }
  return null;
}
