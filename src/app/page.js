import Home from "./components/Home";
import { Navbar } from "./components/Navbar";
import { canonicalMetadata } from "@/lib/site-metadata";
import { siteUrl } from "@/lib/site-url.mjs";
import AdPlacement from "./components/ads/AdPlacement";

const title = "Learnix | Study Materials, Question Papers & Learning Tools";
const description = "Learnix is a collaborative learning platform for students. Explore study materials, previous year question papers, computer science quizzes, and learning tools.";

export const metadata = {
  ...canonicalMetadata("/", { title, description }),
  title,
  description,
  twitter: { card: "summary", title, description, images: ["/logo.png"] },
};

export default function Page() {
  const website = { "@context": "https://schema.org", "@type": "WebSite", name: "Learnix", url: siteUrl("/"), potentialAction: { "@type": "SearchAction", target: `${siteUrl("/search")}?q={search_term_string}`, "query-input": "required name=search_term_string" } };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(website).replace(/</g, "\\u003c") }} />
      <Navbar />
      <Home />
      <AdPlacement path="/" />
    </>
  );
}
