import { canonicalMetadata } from "@/lib/site-metadata";

export const metadata = canonicalMetadata("/disclaimer");

export default function Layout({ children }) {
  return children;
}
