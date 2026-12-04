const defaultUrl = "https://www.learnixweb.duckdns.org";

function getSiteOrigin(value) {
  try {
    const url = new URL(value);
    if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) {
      return url.origin;
    }
  } catch {
    // Use the production URL if no override is configured.
  }
  return defaultUrl;
}

export const SITE_URL = getSiteOrigin(process.env.NEXT_PUBLIC_APP_URL);
export const SITE_HOST = new URL(SITE_URL).hostname;
export const siteUrl = (path = "/") => new URL(path, SITE_URL).href;
