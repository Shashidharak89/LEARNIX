"use client";

import React from "react";
import { FaBullseye, FaEye } from "react-icons/fa";
import "./styles/MissionVision.css";

const MissionVision = () => {
  return (
    <section className="mv-section">
      <div className="mv-container">
        <h2 className="mv-title">Mission & Vision</h2>

        <div className="mv-cards">

          <div className="mv-card mv-mission">
            <div className="mv-icon">
              <FaBullseye />
            </div>
            <div className="mv-text">
              <h3 className="mv-card-title">Our Mission</h3>
              <p className="mv-card-desc">
                To make learning more organized, accessible and effective through meaningful educational content, practical tools and responsible academic collaboration.
              </p>
            </div>
          </div>

          <div className="mv-card mv-vision">
            <div className="mv-icon">
              <FaEye />
            </div>
            <div className="mv-text">
              <h3 className="mv-card-title">Our Vision</h3>
              <p className="mv-card-desc">
                To build a trusted learning platform that supports students in developing academic knowledge, technical skills and confidence throughout their educational journey.
              </p>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
};

export default MissionVision;
