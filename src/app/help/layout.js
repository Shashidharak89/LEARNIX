import { canonicalMetadata } from "@/lib/site-metadata";

const title = "Learnix Help and Frequently Asked Questions";
const description = "Find answers about Learnix accounts, learning resources, study materials, question papers and platform features.";

export const metadata = {
  ...canonicalMetadata("/help", { title, description }),
  title,
  description,
};

export default function Layout({ children }) {
  return children;
}
