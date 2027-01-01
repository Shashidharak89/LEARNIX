import { canonicalMetadata } from "@/lib/site-metadata";
import { Navbar } from "../components/Navbar";
import EducationPanel from "../components/EducationPanel";
import QPSearch from "./QPSearch";
import QPFilterSearch from "./QPFilterSearch";
import QuestionPapers from "./QuestionPapers";
import QPFeedback from "./QPFeedback";
import "./styles/QuestionPapers.css";

export const metadata = {
  ...canonicalMetadata("/qp"),
    title: "Question Papers | Learnix",
    description:
        "Find available previous examination papers by subject and exam type, and use a five-step method to practice and review your progress.",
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
            <EducationPanel title="Practice with Previous Examination Papers">
                <p>Previous examination papers can help students understand question formats, identify important concepts and evaluate their preparation.</p>
                <p>Learnix organizes available papers by university, institution, course, semester, subject and examination type.</p>
                <h3>Recommended Preparation Method</h3>
                <ol>
                    <li>Select the appropriate subject and examination.</li>
                    <li>Attempt questions without referring to solutions.</li>
                    <li>Identify topics that require additional revision.</li>
                    <li>Review relevant study materials and educational articles.</li>
                    <li>Attempt another paper under timed conditions to evaluate your progress.</li>
                </ol>
                <h3>Important Note</h3>
                <p>Learnix is an independent educational platform. Previous examination papers are provided for permitted educational use and do not guarantee future examination questions or patterns. Always refer to your institution&apos;s official syllabus and examination guidelines.</p>
            </EducationPanel>
            <QPSearch />
            <QuestionPapers />
            <QPFilterSearch />
            <QPFeedback />
        </div>
    );
}
