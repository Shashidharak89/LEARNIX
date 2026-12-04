import { canonicalMetadata } from "@/lib/site-metadata";

export const metadata = canonicalMetadata("/tools");

export default function Layout({ children }) {
  return children;
}
