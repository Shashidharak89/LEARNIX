export const reportReasons = [
  "Copyright infringement", "Privacy violation", "Inappropriate content",
  "Spam or malicious content", "Incorrect or misleading information", "Other",
];
export const reportStatuses = ["Pending", "Under Review", "Resolved", "Dismissed"];

export function reportHref(path) {
  return `/report-content?url=${encodeURIComponent(path)}`;
}

export function parseContentReport(input, origins) {
  const field = (name) => typeof input?.[name] === "string" ? input[name].trim() : "";
  const name = field("name");
  const email = field("email").toLowerCase();
  const reason = field("reason");
  const description = field("description");
  const contentUrl = field("contentUrl");
  const referenceUrl = field("referenceUrl");

  function urlOf(value) {
    if (!value || value.length > 2048) return null;
    try {
      const url = new URL(value);
      return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url : null;
    } catch {
      return null;
    }
  }

  const content = urlOf(contentUrl);
  const reference = urlOf(referenceUrl);
  if (!name || name.length > 100) return { error: "Enter your full name (up to 100 characters)." };
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address." };
  if (!content || !origins.includes(content.origin)) return { error: "Enter a valid Learnix content URL." };
  if (!reportReasons.includes(reason)) return { error: "Select a reporting reason." };
  if (!description || description.length > 4000) return { error: "Describe the issue (up to 4,000 characters)." };
  if (referenceUrl && !reference) return { error: "Enter a valid supporting URL." };
  if (input.confirmed !== true) return { error: "Confirm that the information is accurate." };
  if (input.website) return { error: "The report could not be submitted." };

  return { data: { name, email, reason, description, contentUrl: content.href, referenceUrl: reference?.href || "", confirmed: true } };
}

export function reportTarget(url) {
  const path = new URL(url).pathname;
  const match = /^\/(resources|updates)\/([a-f0-9]{24})\/?$/i.exec(path);
  return match ? { section: match[1], id: match[2] } : null;
}
