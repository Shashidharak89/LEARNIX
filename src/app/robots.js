export const dynamic = "force-dynamic";

export default function robots() {
  const disallow = [
    "/api/", "/admin", "/chat", "/keep", "/learn-later", "/profile",
    "/reviews", "/settings", "/upload", "/workspace", "/resources/upload",
    "/resources/subject/", "/materials/share", "/qp/", "/login", "/signup",
  ];
  return {
    rules: [
      { userAgent: ["Googlebot", "*"], allow: "/", disallow },
      { userAgent: ["GPTBot", "ClaudeBot"], disallow: "/" },
      { userAgent: ["Mediapartners-Google", "Google-Display-Ads-Bot"], allow: "/", disallow },
    ],
    sitemap: "https://www.learnixweb.duckdns.org/sitemap.xml",
  };
}
