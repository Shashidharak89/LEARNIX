import { canonicalMetadata } from "@/lib/site-metadata";
import Image from "next/image";
import { Navbar } from "../components/Navbar";
import { FiArrowUpRight, FiCode, FiBookOpen, FiMail, FiMapPin } from "react-icons/fi";
import "./profile.css";

export const metadata = {
  ...canonicalMetadata("/developer-profile"),
  title: "Shashidhara K | Developer behind Learnix",
  description: "Meet Shashidhara K, the developer behind Learnix. Explore the project and get in touch.",
};

export default function DeveloperProfile() {
  return <><Navbar /><main className="dev-profile">
    <nav className="dev-nav" aria-label="Profile sections"><a href="#about">About</a><a href="#work">Work</a><a href="#connect">Contact <FiArrowUpRight /></a></nav>
    <section className="dev-hero" aria-labelledby="dev-name">
      <div className="dev-intro"><span className="dev-eyebrow"><span /> THE DEVELOPER BEHIND LEARNIX</span><h1 id="dev-name">Hi, I’m<br /><em>Shashidhara.</em></h1><p className="dev-lead">Building a better place<br />to learn, one idea at a time.</p><p className="dev-description">Welcome to my corner of Learnix. Explore what I’m building, discover the story behind the app, and let’s connect.</p><div className="dev-actions"><a className="dev-primary" href="https://shashi-k.tech" target="_blank" rel="noopener noreferrer">Explore my portfolio <FiArrowUpRight /></a><a className="dev-secondary" href="#connect">Get in touch <FiMail /></a></div></div>
      <div className="dev-portrait"><div className="dev-photo"><Image src="/profile-shash-.jpeg" alt="Shashidhara K, developer of Learnix" fill priority sizes="(max-width: 760px) 90vw, 440px" /></div><span className="dev-photo-label"><FiCode /> Creator of Learnix</span><span className="dev-photo-note">IDEAS → CODE → EXPERIENCES</span></div>
    </section>
    <section className="dev-about dev-panel" id="about"><div><span className="dev-eyebrow">01 / A LITTLE ABOUT ME</span><h2>Thoughtful ideas.<br /><span>Useful experiences.</span></h2></div><div><p>I’m Shashidhara K, the developer behind Learnix — a place for students to discover study materials, question papers, and learning resources.</p><p>This page is a small introduction to my work. For more about my background and other projects, visit my personal portfolio.</p><a className="dev-text-link" href="https://shashi-k.tech" target="_blank" rel="noopener noreferrer">More about me <FiArrowUpRight /></a></div></section>
    <section id="work" className="dev-work"><div className="dev-section-heading"><div><span className="dev-eyebrow">02 / FEATURED WORK</span><h2>Made for learning.</h2></div><span className="dev-pill">A project close to home</span></div><article className="dev-project"><div className="dev-project-art" aria-hidden="true"><FiBookOpen /><strong>Learnix<span>Keep learning. Keep growing.</span></strong><div className="dev-art-orbit" /></div><div className="dev-project-copy"><span className="dev-eyebrow">LEARNING PLATFORM</span><h3>Resources that bring<br />learning together.</h3><p>Study materials, question papers, shared resources, and Learn Later — brought together in one place.</p><div className="dev-tags"><span>Study materials</span><span>Question papers</span><span>Learn Later</span></div><a className="dev-primary" href="/">Explore Learnix <FiArrowUpRight /></a></div></article></section>
    <section className="dev-connect dev-panel" id="connect"><span className="dev-eyebrow">03 / LET’S CONNECT</span><h2>Have something in mind?<br /><span>Let’s talk about it.</span></h2><p>Questions, feedback, or an idea to share — I’d love to hear from you.</p><div className="dev-actions"><a className="dev-primary" href="mailto:shashidharak334@gmail.com">Say hello <FiMail /></a><a className="dev-secondary" href="https://shashi-k.tech" target="_blank" rel="noopener noreferrer">Visit my website <FiArrowUpRight /></a></div><p className="dev-location"><FiMapPin /> Karnataka, India</p></section>
  </main></>;
}
