import { canonicalMetadata } from "@/lib/site-metadata";

export const metadata = canonicalMetadata("/learnix-code");

export default function Layout({ children }) {
  return children;
}
