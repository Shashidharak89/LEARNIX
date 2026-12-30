import { siteUrl } from "@/lib/site-url.mjs";
import { trainingAllowed } from "@/lib/resource-crawlers.mjs";

export const dynamic = "force-dynamic";

export default function robots() {
  const disallow = [
    "/api/", "/admin", "/chat", "/keep", "/learn-later", "/profile",
    "/reviews", "/settings", "/upload", "/workspace", "/resources/upload",
    "/resources/subject/", "/login", "/signup",
  ];
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow },
      { userAgent: "GPTBot", disallow: trainingAllowed() ? disallow : "/" },
      { userAgent: "ClaudeBot", disallow: "/" },
    ],
    sitemap: siteUrl("/sitemap.xml"),
  };
}
