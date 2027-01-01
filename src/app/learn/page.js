import { canonicalMetadata } from "@/lib/site-metadata";
import { Navbar } from "../components/Navbar";
import LearnClient from "./LearnClient";

export const metadata = {
  ...canonicalMetadata("/learn", {
    title: "Computer Science Quizzes & Practice | Learnix",
    description: "Strengthen your computer science knowledge through interactive quizzes, programming concepts and topic-based practice exercises.",
  }),
  title: "Computer Science Quizzes & Practice | Learnix",
  description: "Strengthen your computer science knowledge through interactive quizzes, programming concepts and topic-based practice exercises.",
};

export default function LearnPage() {
  return (
    <div className="learnix-page-shell">
      <Navbar />
      <LearnClient />
    </div>
  );
}
