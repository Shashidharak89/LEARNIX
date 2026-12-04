import { siteUrl } from "./site-url.mjs";

export const PUBLIC_PAGES = [
  "/", "/about", "/articles", "/cancellation-refund", "/compiler",
  "/contact", "/feedback", "/developer-profile", "/disclaimer", "/help", "/learn", "/learn/quiz", "/learn/quiz/quizdeck",
  "/learnix-code", "/learnix-code/problems", "/materials", "/privacy-policy", "/public-texts", "/qp", "/report-content",
  "/shipping-delivery", "/support", "/terms", "/tools",
];

export function canonicalMetadata(path, { title, description } = {}) {
  const url = siteUrl(path);
  return {
    alternates: { canonical: url },
    openGraph: { url, images: ["/logo.png"], siteName: "Learnix", type: "website", ...(title && { title }), ...(description && { description }) },
  };
}

export const privateMetadata = { robots: { index: false, follow: false } };
