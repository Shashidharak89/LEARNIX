import { canonicalMetadata } from "@/lib/site-metadata";

const title = "Terms of Service | Learnix";
const description = "Read the terms that apply when using Learnix accounts, educational content, community features and platform tools.";

export const metadata = {
  ...canonicalMetadata("/terms", { title, description }),
  title,
  description,
};

export default function Layout({ children }) {
  return children;
}
