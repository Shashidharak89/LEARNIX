import { SITE_HOST } from "./src/lib/site-url.mjs";
import { noResourceCache } from "./src/lib/resource-policy.mjs";

process.env.BASELINE_BROWSER_MAPPING_IGNORE_OLD_DATA = "true";
process.env.BROWSERSLIST_IGNORE_OLD_DATA = "true";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  serverExternalPackages: ['compile-run'],

  experimental: {
    serverActions: {
      bodySizeLimit: '50mb',
    },
  },

  images: {
    remotePatterns: [
      { protocol: "https", hostname: SITE_HOST },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },

  async headers() {
    return [
      "/resources/:id",
      "/search",
      "/search/browse/:slug",
      "/updates/:id",
      "/api/resources",
      "/api/updates/:path*",
      "/api/auth/sessions/:path*",
      "/api/user/updates",
      "/api/user/resources",
      "/api/admin/:path*",
      "/api/hero-search",
      "/api/topic/:path*",
      "/api/subject/:path*",
      "/api/work/:path*",
      "/api/user",
      "/api/user/topics",
      "/sitemap.xml",
    ].map((source) => ({ source, headers: [{ key: "Cache-Control", value: noResourceCache }] }));
  },

  trailingSlash: false,
};

export default nextConfig;
