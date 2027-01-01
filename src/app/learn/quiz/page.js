import { canonicalMetadata } from "@/lib/site-metadata";
import Link from "next/link";
import { FiZap, FiClock } from 'react-icons/fi';
import { Navbar } from "../../components/Navbar";
import quizData from "./data/quizdata.json";
import "./QuizList.css";

export const metadata = {
  ...canonicalMetadata("/learn/quiz", {
    title: "Computer Science Quizzes | Learnix",
    description: "Choose a computer science topic and practise with step-by-step quizzes and questions on Learnix.",
  }),
  title: "Computer Science Quizzes | Learnix",
  description: "Choose a computer science topic and practise with step-by-step quizzes and questions on Learnix.",
};

export default function QuizListPage() {
  const concepts = quizData.concepts;

  return (
    <div className="quiz-page">
      <Navbar />
      <main className="quiz-container">
        <header className="quiz-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <h1 className="quiz-main-title">Solve Quizzes</h1>
            <Link href="/learn/quiz/quizdeck" className="quizdeck-link" style={{ marginLeft: 8 }}>
              QuizDeck
            </Link>
          </div>
          <p className="quiz-main-subtitle">
            Pick a concept below. Each quiz has multiple steps with 10 questions each.
            Answer all questions in a step, then submit to see your score.
          </p>
        </header>

        {/* Banners — special promo area */}
        <section className="quizdeck-banner-wrap" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          <Link href="/learn/quiz/daily" className="quizdeck-banner" style={{ background: 'linear-gradient(90deg, #f0fdf4, #dcfce7)', borderColor: '#bbf7d0' }}>
            <div className="quizdeck-banner-left">
              <div className="quizdeck-icon" style={{ borderColor: '#bbf7d0', color: '#16a34a' }}><FiClock /></div>
              <div>
                <div className="quizdeck-title" style={{ color: '#166534' }}>Daily Challenge</div>
                <div className="quizdeck-sub" style={{ color: '#15803d' }}>5 Questions. 1 Attempt. Compete on the leaderboard!</div>
              </div>
            </div>
            <div className="quizdeck-cta" style={{ color: '#16a34a' }}>Play Today →</div>
          </Link>

          <Link href="/learn/quiz/quizdeck" className="quizdeck-banner">
            <div className="quizdeck-banner-left">
              <div className="quizdeck-icon"><FiZap /></div>
              <div>
                <div className="quizdeck-title">QuizDeck — Special Mode</div>
                <div className="quizdeck-sub">Play focused rounds with instant scoring and streak tracking.</div>
              </div>
            </div>
            <div className="quizdeck-cta">Play Now →</div>
          </Link>
        </section>

        <section className="quiz-concepts-grid">
          {concepts.map((concept) => {
            const isComingSoon = !concept.dataFile;
            return (
              <Link
                key={concept.id}
                href={`/learn/quiz/${concept.id}`}
                className="quiz-concept-card"
              >
                <span className={`quiz-chip ${isComingSoon ? "coming-soon" : "ready"}`}>
                  {isComingSoon ? "Coming Soon" : "Ready"}
                </span>
                <h2 className="quiz-concept-title">{concept.title}</h2>
                <p className="quiz-concept-desc">{concept.short}</p>
              </Link>
            );
          })}
        </section>
         
      </main>
    </div>
  );
}
