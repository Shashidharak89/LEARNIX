import { canonicalMetadata } from "@/lib/site-metadata";

export const metadata = canonicalMetadata("/learnix-code/problems");

export default function Layout({ children }) {
  return children;
}
