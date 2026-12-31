import { canonicalMetadata } from "@/lib/site-metadata";

const title = "Privacy Policy | Learnix";
const description = "Learn how Learnix handles accounts, uploaded and saved content, cookies, advertising, analytics, and payments, and how to make a privacy request.";

export const metadata = {
  title,
  description,
  ...canonicalMetadata("/privacy-policy", { title, description }),
  twitter: { card: "summary", title, description },
};

export default function Layout({ children }) {
  return children;
}
