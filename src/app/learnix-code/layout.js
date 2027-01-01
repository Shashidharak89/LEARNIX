import { canonicalMetadata } from "@/lib/site-metadata";

const title = "Coding Practice & Programming Challenges | Learnix Code";
const description = "Practice programming, explore algorithms and develop problem-solving skills using the Learnix interactive coding environment.";

export const metadata = {
  ...canonicalMetadata("/learnix-code", { title, description }),
  title,
  description,
};

export default function Layout({ children }) {
  return children;
}
