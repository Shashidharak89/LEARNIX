"use client";

import { useRef } from "react";
import {
  SearchIcon,
  ShareIcon,
  KeyIcon,
  LogInIcon,
  SparklesIcon,
  RouteIcon,
} from "@animateicons/react/lucide";
import ImageContainer from "../ImageContainer";
import "./styles/HowLearnixWorks.css";

const STEPS = [
  {
    num: "1",
    title: "Discover learning resources",
    desc: "Explore available subjects, educational articles, academic resource listings and practice tools.",
    icon: SearchIcon,
    accent: "blue",
  },
  {
    num: "2",
    title: "Sign in to access protected materials",
    desc: "Create an account or use an available sign-in method to access protected study materials and academic resources.",
    icon: ShareIcon,
    accent: "yellow",
  },
  {
    num: "3",
    title: "Practice and strengthen your knowledge",
    desc: "Improve your understanding through interactive quizzes, educational tutorials and programming exercises.",
    icon: KeyIcon,
    accent: "blue",
  },
  {
    num: "4",
    title: "Share educational content responsibly",
    desc: "Registered users can contribute educational materials they own or are authorized to distribute, subject to Learnix's content policies.",
    icon: LogInIcon,
    accent: "yellow",
  },
  {
    num: "5",
    title: "Organize and continue learning",
    desc: "Use available bookmarking, personal workspace and learning tools to organize resources and continue your studies.",
    icon: SparklesIcon,
    accent: "blue",
  },
];

function StepWidget({ step }) {
  const iconRef = useRef(null);
  const Icon = step.icon;

  return (
    <div
      className={`lx-work-step-card lx-work-step-card--${step.accent}`}
      onMouseEnter={() => iconRef.current?.startAnimation?.()}
      onMouseLeave={() => iconRef.current?.stopAnimation?.()}
    >
      <div className="lx-work-step-top">
        <div className="lx-work-step-num-badge">
          <span>Step {step.num}</span>
        </div>
        <div className="lx-work-icon-squircle">
          <Icon ref={iconRef} size={18} />
        </div>
      </div>

      <div className="lx-work-step-body">
        <h4>{step.title}</h4>
        <p>{step.desc}</p>
      </div>
    </div>
  );
}

export default function HowLearnixWorks() {
  const badgeIconRef = useRef(null);

  return (
    <section className="lx-work-section" aria-label="How Learnix works">
      <div className="lx-work-card-container">
        {/* Banner Image */}
        <div className="lx-work-img-wrapper">
          <ImageContainer
            imageUrl="https://res.cloudinary.com/dsojdpkgh/image/upload/v1766771791/lioov75raprzyxraof3w.jpg"
            altText="How Learnix Works"
          />
        </div>

        {/* Header Tag / Badge */}
        <div
          className="lx-work-badge"
          onMouseEnter={() => badgeIconRef.current?.startAnimation?.()}
          onMouseLeave={() => badgeIconRef.current?.stopAnimation?.()}
        >
          <div className="lx-work-badge-icon">
            <RouteIcon ref={badgeIconRef} size={14} />
          </div>
          <span>Simple 5-Step Process</span>
        </div>

        {/* Header */}
        <div className="lx-work-header-block">
          <h2 className="lx-work-title">
            How <span className="lx-work-brand">LEARNIX<span className="lx-work-underline" /></span> Works
          </h2>
          <p className="lx-work-subtitle">
            Explore organized academic resources, discover relevant study materials, and sign in to access protected educational content.
          </p>
        </div>

        {/* Apple Widget Steps Grid */}
        <div className="lx-work-steps-grid">
          {STEPS.map((step) => (
            <StepWidget key={step.num} step={step} />
          ))}
        </div>
      </div>
    </section>
  );
}
