import { siteUrl } from "@/lib/site-url.mjs";

export default function robots() {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin", "/chat", "/keep", "/learn-later", "/profile", "/reviews", "/settings", "/upload", "/workspace"],
    },
    sitemap: siteUrl("/sitemap.xml"),
  };
}
