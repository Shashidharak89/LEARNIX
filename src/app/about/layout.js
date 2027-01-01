import { canonicalMetadata } from "@/lib/site-metadata";

const title = "About Learnix – Our Mission & Educational Platform";
const description = "Discover the story, mission and educational purpose of Learnix, an independent learning platform developed by Shashidhara K.";

export const metadata = {
  ...canonicalMetadata("/about", { title, description }),
  title,
  description,
};

export default function Layout({ children }) {
  return children;
}
