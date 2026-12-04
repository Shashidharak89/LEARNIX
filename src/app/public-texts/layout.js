import { canonicalMetadata } from "@/lib/site-metadata";

export const metadata = canonicalMetadata("/public-texts");

export default function Layout({ children }) {
  return children;
}
