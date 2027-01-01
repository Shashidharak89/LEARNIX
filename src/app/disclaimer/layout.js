import { canonicalMetadata } from "@/lib/site-metadata";

const title = "Disclaimer | Learnix";
const description = "Read Learnix's educational content, platform use and third-party resource disclaimers.";

export const metadata = {
  ...canonicalMetadata("/disclaimer", { title, description }),
  title,
  description,
};

export default function Layout({ children }) {
  return children;
}
