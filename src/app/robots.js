import { siteUrl } from "@/lib/site-url.mjs";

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
      { userAgent: ["GPTBot", "ClaudeBot"], disallow: "/" },
      { userAgent: ["Mediapartners-Google", "Google-Display-Ads-Bot"], allow: "/", disallow },
    ],
    sitemap: siteUrl("/sitemap.xml"),
  };
}
