import { canonicalMetadata } from "@/lib/site-metadata";

export const metadata = canonicalMetadata("/compiler");

export default function Layout({ children }) {
  return children;
}
