import { canonicalMetadata } from "@/lib/site-metadata";
import { Navbar } from "../components/Navbar";
import QPSearch from "./QPSearch";
import QPFilterSearch from "./QPFilterSearch";
import QuestionPapers from "./QuestionPapers";
import QPFeedback from "./QPFeedback";
import "./styles/QuestionPapers.css";

export const metadata = {
  ...canonicalMetadata("/qp"),
    title: "Question Papers | Learnix",
    description:
        "Access previous year question papers organized by semester and subject. Prepare effectively with exam patterns and past papers.",
    keywords: [
        "question papers",
        "previous year papers",
        "exam papers",
        "MCA",
        "university exams",
        "study resources",
    ],
};

export default function QuestionPapersPage() {
    return (
        <div>
            <Navbar/>
            <QPSearch />
            <QuestionPapers />
            <QPFilterSearch />
            <QPFeedback />
        </div>
    );
}
