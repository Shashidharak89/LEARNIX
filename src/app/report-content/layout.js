import { canonicalMetadata } from "@/lib/site-metadata";

export const metadata = canonicalMetadata("/report-content");

export default function Layout({ children }) {
  return children;
}
