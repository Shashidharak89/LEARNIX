import { canonicalMetadata } from "@/lib/site-metadata";

export const metadata = canonicalMetadata("/privacy-policy");

export default function Layout({ children }) {
  return children;
}
