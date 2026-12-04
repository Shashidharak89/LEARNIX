import { canonicalMetadata } from "@/lib/site-metadata";

export const metadata = canonicalMetadata("/terms");

export default function Layout({ children }) {
  return children;
}
