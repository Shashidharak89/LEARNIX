import { canonicalMetadata } from "@/lib/site-metadata";

const title = "Report Content or Copyright Concerns | Learnix";
const description = "Report educational content, copyright concerns, inaccurate information, or other issues for review by the Learnix team.";

export const metadata = {
  ...canonicalMetadata("/report-content", { title, description }),
  title,
  description,
};

export default function Layout({ children }) {
  return children;
}
