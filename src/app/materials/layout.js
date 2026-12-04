import { canonicalMetadata } from "@/lib/site-metadata";

export const metadata = canonicalMetadata("/materials");

export default function Layout({ children }) {
  return children;
}
