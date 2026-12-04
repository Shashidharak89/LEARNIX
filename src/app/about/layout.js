import { canonicalMetadata } from "@/lib/site-metadata";

export const metadata = canonicalMetadata("/about");

export default function Layout({ children }) {
  return children;
}
