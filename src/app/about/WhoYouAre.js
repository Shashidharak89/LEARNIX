"use client";

import React from "react";
import { FaExternalLinkAlt } from "react-icons/fa";
import "./styles/WhoYouAre.css";
import ImageContainer from "../components/ImageContainer";

const WhoYouAre = () => {
  return (
    <section className="who-section">
      <div className="who-container">
        
        <ImageContainer imageUrl="https://res.cloudinary.com/dsojdpkgh/image/upload/v1766771794/xgzrkashrzfcztwtvmiu.jpg" altText="Who We Are" />


        <h2 className="who-title">Who We Are</h2>

        <p className="who-text">
          Learnix is an independent educational platform founded and developed by Shashidhara K, an MCA student at NMAM Institute of Technology, Nitte.
        </p>
        <p className="who-text">
          The platform was created to address the challenges students face when discovering, organizing and sharing academic resources. Learnix brings educational articles, study materials, question papers, programming exercises and interactive learning tools together in one place.
        </p>
        <h3 className="who-title">Platform Access</h3>
        <p className="who-text">
          Learnix provides public educational articles and selected learning tools without mandatory registration. Authentication is required for protected academic resources, content contributions and personalized features.
        </p>
        <p className="who-text">
          Learnix is independently developed and is not an official university or college portal.
        </p>

        <p className="who-text">
          For more about me and my work, visit my portfolio:{" "}
          <a
            href="https://shashi-k.tech"
            target="_blank"
            rel="noopener noreferrer"
            className="who-portfolio-link"
          >
            shashi-k.tech <FaExternalLinkAlt className="who-link-icon" />
          </a>
        </p>
      </div>
    </section>
  );
};

export default WhoYouAre;
