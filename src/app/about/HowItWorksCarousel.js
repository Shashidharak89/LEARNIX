"use client";

import React from "react";
import {
  FaSearch,
  FaShareAlt,
  FaKey,
  FaSignInAlt,
  FaUsers,
} from "react-icons/fa";
import "./styles/HowLearnixWorks.css";
import ImageContainer from "../components/ImageContainer";


const steps = [
  {
    step: "01",
    icon: <FaSearch />,
    title: "Discover learning resources",
    desc: "Explore available subjects, educational articles, academic resource listings and practice tools.",
  },
  {
    step: "02",
    icon: <FaShareAlt />,
    title: "Sign in to access protected materials",
    desc: "Create an account or use an available sign-in method to access protected study materials and academic resources.",
  },
  {
    step: "03",
    icon: <FaKey />,
    title: "Practice and strengthen your knowledge",
    desc: "Improve your understanding through interactive quizzes, educational tutorials and programming exercises.",
  },
  {
    step: "04",
    icon: <FaSignInAlt />,
    title: "Share educational content responsibly",
    desc: "Registered users can contribute educational materials they own or are authorized to distribute, subject to Learnix's content policies.",
  },
  {
    step: "05",
    icon: <FaUsers />,
    title: "Organize and continue learning",
    desc: "Use available bookmarking, personal workspace and learning tools to organize resources and continue your studies.",
  },
];

const HowLearnixWorks = () => {
  return (
    <section className="hlw-section">
      <div className="hlw-container">
        <ImageContainer imageUrl="https://res.cloudinary.com/dsojdpkgh/image/upload/v1766771790/ltz7e4ai374yljxozkbf.jpg" altText="How Learnix Works" />
        <h2 className="hlw-title">How Learnix Works</h2>
        <p className="hlw-subtitle">
          Learnix follows a simple and transparent process that allows students
          to access learning resources and share files easily.
        </p>

        <div className="hlw-steps">
          {steps.map((item, index) => (
            <div className="hlw-card" key={index}>
              <div className="hlw-step">{item.step}</div>
              <div className="hlw-icon">{item.icon}</div>
              <h3 className="hlw-card-title">{item.title}</h3>
              <p className="hlw-card-desc">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default HowLearnixWorks;
