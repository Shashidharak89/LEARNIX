"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import {
  CircleCheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ArrowRightIcon,
  TriangleAlertIcon,
  BookOpenIcon,
} from "@animateicons/react/lucide";
import ImageContainer from "../ImageContainer";
import "./styles/WhatIsLearnix.css";

const KEY_POINTS = [
  "Explore organized academic resources, discover relevant study materials, and sign in to access protected educational content.",
  "Browse available materials organized by semester",
  "Contribute resources you own or have permission to share",
  "Transfer files and text using temporary access codes",
];

function AnimatedPoint({ text }) {
  const checkRef = useRef(null);

  return (
    <li
      className="lx-what-point"
      onMouseEnter={() => checkRef.current?.startAnimation?.()}
      onMouseLeave={() => checkRef.current?.stopAnimation?.()}
    >
      <div className="lx-point-icon-box">
        <CircleCheckIcon ref={checkRef} size={16} className="lx-point-icon" />
      </div>
      <span>{text}</span>
    </li>
  );
}

export default function WhatIsLearnix() {
  const [expanded, setExpanded] = useState(false);
  const toggleRef = useRef(null);
  const readMoreRef = useRef(null);
  const bookIconRef = useRef(null);
  const alertIconRef = useRef(null);

  const handleToggle = () => {
    setExpanded((prev) => !prev);
    toggleRef.current?.startAnimation?.();
  };

  return (
    <section className="lx-what-section" aria-label="What is Learnix">
      <div className="lx-what-card">
        {/* Top Image Preview */}
        <div className="lx-what-img-wrapper">
          <ImageContainer
            imageUrl="https://res.cloudinary.com/dsojdpkgh/image/upload/v1766771789/cbvazjeytrm6u3g395nj.jpg"
            altText="Learnix Overview"
          />
        </div>

        {/* Header Tag / Badge */}
        <div
          className="lx-what-badge"
          onMouseEnter={() => bookIconRef.current?.startAnimation?.()}
          onMouseLeave={() => bookIconRef.current?.stopAnimation?.()}
        >
          <div className="lx-what-badge-icon">
            <BookOpenIcon ref={bookIconRef} size={14} />
          </div>
          <span>Platform Overview</span>
        </div>

        {/* Title */}
        <h2 className="lx-what-title">
          What is <span className="lx-what-brand">LEARNIX<span className="lx-brand-underline" /></span>?
        </h2>

        {/* Short intro */}
        <p className="lx-what-intro">
          Learnix is an independent educational platform designed to help students discover academic resources, strengthen their computer science fundamentals, practice programming and collaborate responsibly. Public educational articles and available practice tools can be explored without mandatory registration, while protected academic resources require authentication.
        </p>

        {/* Key points as Apple widget mini rows */}
        <ul className="lx-what-points">
          {KEY_POINTS.map((point) => (
            <AnimatedPoint key={point} text={point} />
          ))}
        </ul>

        {/* Expandable content */}
        <div
          className={`lx-what-extra ${
            expanded ? "lx-expand-open" : "lx-expand-close"
          }`}
        >
          <div className="lx-extra-inner">
            <p>Learnix provides temporary file and text-sharing tools that allow users to transfer content between devices using generated access codes. Shared content is subject to the applicable file-size limits and expiration periods displayed within each tool.</p>

            <div
              className="lx-what-note"
              onMouseEnter={() => alertIconRef.current?.startAnimation?.()}
              onMouseLeave={() => alertIconRef.current?.stopAnimation?.()}
            >
              <TriangleAlertIcon ref={alertIconRef} size={17} className="lx-note-icon" />
              <div>
                <strong>Important Note:</strong> Do not upload personal or confidential
                documents on the platform.
              </div>
            </div>

            {/* Read further link button */}
            <div className="lx-read-more-wrap">
              <Link
                href="/about"
                className="lx-read-more-btn"
                onMouseEnter={() => readMoreRef.current?.startAnimation?.()}
                onMouseLeave={() => readMoreRef.current?.stopAnimation?.()}
              >
                <span>Read detailed guide</span>
                <ArrowRightIcon ref={readMoreRef} size={16} />
              </Link>
            </div>
          </div>
        </div>

        {/* View more / less button */}
        <div className="lx-view-actions">
          <button
            type="button"
            className="lx-view-btn"
            onClick={handleToggle}
            onMouseEnter={() => toggleRef.current?.startAnimation?.()}
            onMouseLeave={() => toggleRef.current?.stopAnimation?.()}
          >
            <span>{expanded ? "Show less" : "Explore full overview"}</span>
            {expanded ? (
              <ChevronUpIcon ref={toggleRef} size={16} />
            ) : (
              <ChevronDownIcon ref={toggleRef} size={16} />
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
