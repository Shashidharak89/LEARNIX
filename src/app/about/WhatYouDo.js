"use client";

import React from "react";
import { FaTools, FaDownload, FaUpload } from "react-icons/fa";
import "./styles/WhatYouDo.css";
import ImageContainer from "../components/ImageContainer";

const items = [
  {
    icon: <FaTools />,
    text: `Learnix is a student-focused educational platform built to help learners find and share academic resources easily.`,
  },
  {
    icon: <FaUpload />,
    text: `Registered users can contribute learning resources they own or have permission to distribute.`,
  },
  {
    icon: <FaDownload />,
    text: `Sign in to access protected notes, question papers and other shared academic resources.`,
  },
  {
    icon: <FaTools />,
    text: `Learnix provides temporary file and text-sharing tools that allow users to transfer content between devices using generated access codes. Shared content is subject to the applicable file-size limits and expiration periods displayed within each tool.`,
  },
];

const WhatYouDo = () => {
  return (
    <section className="what-section">
      <div className="what-container">
        <ImageContainer imageUrl="https://res.cloudinary.com/dsojdpkgh/image/upload/v1766771794/ibzasezt7fvrym0mt7xm.jpg" altText="What We Do" />
        <h2 className="what-title">What We Do</h2>
        {items.map((item, index) => (
          <div key={index} className="what-card">
            <div className="what-card-icon">{item.icon}</div>
            <p className="what-card-text">{item.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
};

export default WhatYouDo;
