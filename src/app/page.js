import Home from "./components/Home";
import { Navbar } from "./components/Navbar";
import { canonicalMetadata } from "@/lib/site-metadata";
import AdPlacement from "./components/ads/AdPlacement";

const title = "Learnix – Study Materials, Computer Science Tutorials & Learning Tools";
const description = "Explore computer science tutorials, academic resource listings, programming exercises, interactive quizzes and educational tools on Learnix.";

export const metadata = {
  ...canonicalMetadata("/", { title, description }),
  title,
  description,
  twitter: { card: "summary", title, description, images: ["/logo.png"] },
};

export default function Page() {
  return (
    <>
      <Navbar />
      <Home />
      <AdPlacement path="/" />
    </>
  );
}
