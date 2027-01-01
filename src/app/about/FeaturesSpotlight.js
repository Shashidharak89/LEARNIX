"use client";

import React from "react";
import {
  FaSearch,
  FaFileUpload,
  FaFileDownload,
  FaCommentDots,
} from "react-icons/fa";
import "./styles/FeaturesSpotlight.css";

const features = [
  {
    icon: <FaSearch />,
    title: "Discover Study Materials",
    desc: "Explore organized academic resources, discover relevant study materials, and sign in to access protected educational content.",
  },
  {
    icon: <FaFileUpload />,
    title: "Upload & Share Your Resources",
    desc: "Logged-in users can upload PDF or image study materials and help others learn with your shared resources.",
  },
  {
    icon: <FaFileDownload />,
    title: "Universal File Sharing",
    desc: "Learnix provides temporary file and text-sharing tools that allow users to transfer content between devices using generated access codes. Shared content is subject to the applicable file-size limits and expiration periods displayed within each tool.",
  },
  {
    icon: <FaCommentDots />,
    title: "Feedback & Interaction",
    desc: "View and reply to private feedback on your uploaded content — build interaction and improve contributions.",
  },
];

const FeaturesSpotlight = () => {
  return (
    <section className="fs-section">
      <div className="fs-container">
        <h2 className="fs-title">Learnix Features Spotlight</h2>
        <p className="fs-subtitle">
          Learnix brings powerful yet simple features together to support students in every step of their learning journey.
        </p>

        {features.map((feature, index) => (
          <div
            key={index}
            className={`fs-feature-row fs-feature-${index % 2 === 0 ? "left" : "right"}`}
          >
            <div className="fs-icon">{feature.icon}</div>
            <div className="fs-text">
              <h3 className="fs-feature-title">{feature.title}</h3>
              <p className="fs-feature-desc">{feature.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default FeaturesSpotlight;
