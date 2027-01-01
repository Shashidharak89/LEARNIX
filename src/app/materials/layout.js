import { canonicalMetadata } from "@/lib/site-metadata";

export const metadata = {
  ...canonicalMetadata("/materials"),
  title: "Academic Study Materials | Learnix",
  description: "Discover study materials by university, institution, course, semester and subject, with practical advice for reviewing your syllabus and notes.",
};

export default function Layout({ children }) {
  return children;
}
