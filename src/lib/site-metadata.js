import { siteUrl } from "./site-url.mjs";

export const PUBLIC_PAGES = [
  "/", "/about", "/articles", "/cancellation-refund", "/contact",
  "/developer-profile", "/disclaimer", "/help", "/learn", "/learn/quiz",
  "/learnix-code", "/materials", "/privacy-policy", "/qp",
  "/shipping-delivery", "/terms", "/tools",
];

export function canonicalMetadata(path, { title, description } = {}) {
  const url = siteUrl(path);
  return {
    alternates: { canonical: url },
    openGraph: { url, images: ["/logo.png"], siteName: "Learnix", type: "website", ...(title && { title }), ...(description && { description }) },
  };
}

export const privateMetadata = { robots: { index: false, follow: false } };
