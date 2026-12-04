import { canonicalMetadata } from "@/lib/site-metadata";

export const metadata = canonicalMetadata("/articles");

export default function Layout({ children }) {
  return children;
}
