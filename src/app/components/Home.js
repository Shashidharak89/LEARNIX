"use client";

import { useState } from "react";
import Link from "next/link";
import HeroSection from "./HeroSection";
import HeroSearch from "./HeroSearch";
import HomeNavigationCards from "./home/HomeNavigationCards";
import DownloadAppBanner from "./DownloadAppBanner";
import SupportLearnix from "./SupportLearnix";
import LearnixCodeBanner from "./LearnixCodeBanner";
import RandomQuote from "./home/RandomQuote";
import WhatIsLearnix from "./home/WhatIsLearnix";
import WhoIsLearnixFor from "./home/WhoIsLearnixFor";
import WhatYouCanLearn from "./home/WhatYouCanLearn";
import HowLearnixWorks from "./home/HowLearnixWorks";
import SamplePublicContent from "./home/SamplePublicContent";
import WhyLearnixTrustworthy from "./home/WhyLearnixTrustworthy";
import QuestionPapersBanner from "./home/QuestionPapersBanner";
import UpdatesBanner from "./UpdatesBanner";
import WhatsNew from "./WhatsNew";
import AutoPlayVideo from "../about/AutoPlayVideo";
import "./styles/HeroSection.css";

export default function Home() {
  const [loggedIn] = useState(() => {
    if (typeof window === "undefined") return false;
    return Boolean(localStorage.getItem("usn"));
  });

  return (
    <main className="learnix-hero-root">
      {/* Hero Banner */}
      <HeroSection />

      {/* Search Bar — right after hero */}
      <section className="learnix-home-search-section">
        <HeroSearch />
      </section>

      {/* Workspace Navigation Cards */}
      <section className="learnix-home-nav-cards-wrapper" style={{ padding: "40px 16px 20px 16px", width: "100%", boxSizing: "border-box", position: "relative", zIndex: 60, overflow: "visible" }}>
        <HomeNavigationCards loggedIn={loggedIn} />
        <Link href="/articles" className="learnix-home-articles-link">Browse Computer Science Articles</Link>
      </section>
      <br />
      <br />
      <br />
      <SupportLearnix />
      <br />

      {/* Secondary Content */}
      <section className="learnix-hero-secondary">
        <div className="learnix-hero-container">
          <div className="learnix-hero-content">
            <br />
            <br />
            <br />
            <br />
            <DownloadAppBanner />
            <br />
            <br />
            <br />
            <br />
            <LearnixCodeBanner />
            <br />
            <br />
            <br />
            <br />
            <RandomQuote />
            <br />
            <br />
            <br />
            <br />
            {/* <HomeGroqAskBox /> */}
            <WhatIsLearnix />
            <WhoIsLearnixFor />
            <WhatYouCanLearn />
            <HowLearnixWorks />
            <SamplePublicContent />
            <QuestionPapersBanner />

            {/* Updates banner placed before 'Why Learnix is trustworthy' */}
            <UpdatesBanner />

            <WhyLearnixTrustworthy />

            {/* What's New Component */}
            <WhatsNew />
          </div>
        </div>
      </section>
    </main>
  );
}
