import { canonicalMetadata } from "@/lib/site-metadata";

const title = "Temporary File & Text Sharing Tools | Learnix";
const description = "Transfer files and text between devices using Learnix's temporary sharing tools and generated access codes.";

export const metadata = {
  ...canonicalMetadata("/tools", { title, description }),
  title,
  description,
};

export default function Layout({ children }) {
  return children;
}
