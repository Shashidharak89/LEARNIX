import { canonicalMetadata } from "@/lib/site-metadata";

export const metadata = canonicalMetadata("/help");

export default function Layout({ children }) {
  return children;
}
