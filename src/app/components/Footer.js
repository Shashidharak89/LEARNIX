// app/components/Footer.jsx
"use client";

import { SITE_HOST, SITE_URL } from "@/lib/site-url.mjs";
import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { MdPhone, MdLocationOn, MdEmail } from "react-icons/md";
import { FaInstagram, FaLinkedin, FaHeart } from "react-icons/fa";
import "./styles/Footer.css";

export default function Footer() {
  const pathname = usePathname();
  const [profileDismissed, setProfileDismissed] = useState(false);

  // Hide main footer on dedicated coding environments
  if (pathname?.startsWith("/learnix-code") || pathname?.startsWith("/test")) {
    return null;
  }

  return (
    <footer className="learnix-main-footer">
      <div className="learnix-footer-container">
        {/* About Section */}
        <div className="learnix-footer-section">
          <h3 className="learnix-footer-title">About LEARNIX</h3>
          <p className="learnix-footer-description">
            A collaborative platform designed for students to 
            share learning resources among Students. Built to make 
            academic collaboration easier and more accessible.
          </p>
          <div className="learnix-footer-website">
            <span className="learnix-website-label">Visit:</span>
            <a 
              href={SITE_URL}
              target="_blank" 
              rel="noopener noreferrer"
              className="learnix-website-link"
            >
              {SITE_HOST}
            </a>
          </div>
        </div>

        {/* Contact & Links Section */}
        <div className="learnix-footer-section">
          <h3 className="learnix-footer-title">Get in Touch</h3>
          <div className="learnix-contact-info">
            <div className="learnix-contact-item">
              <MdEmail className="learnix-contact-icon" />
              <a 
                href="mailto:learnixp@gmail.com" 
                className="learnix-contact-link"
              >
                learnixp@gmail.com
              </a>
            </div>
            <div className="learnix-contact-item">
              <FaInstagram className="learnix-contact-icon" />
              <a 
                href="https://www.instagram.com/learnix_89/" 
                target="_blank" 
                rel="noopener noreferrer"
                className="learnix-contact-link"
              >
                @learnix_89
              </a>
            </div>
          </div>
        </div>

        {/* Quick Links Section */}
        <div className="learnix-footer-section">
          <h3 className="learnix-footer-title">Quick Links</h3>
          <ul className="learnix-footer-links">
            <li><Link href="/about">About</Link></li>
            <li><Link href="/articles">Articles</Link></li>
            <li><Link href="/privacy-policy">Privacy Policy</Link></li>
            <li><Link href="/terms">Terms &amp; Conditions</Link></li>
            <li><Link href="/disclaimer">Disclaimer</Link></li>
            <li><Link href="/cancellation-refund">Cancellation &amp; Refund</Link></li>
            <li><Link href="/shipping-delivery">Shipping &amp; Delivery</Link></li>
            <li><Link href="/help">Help / FAQ</Link></li>
            <li><Link href="/report-content">Report Content</Link></li>
            <li><Link href="/contact">Contact</Link></li>
          </ul>
        </div>


      </div>

      {/* Bottom Bar */}
      <div className="learnix-footer-bottom">
        <div className="learnix-footer-bottom-container">
          <div className="learnix-copyright">
            © {new Date().getFullYear()} LEARNIX. Crafted for curious minds.
          </div>
          <div className="learnix-creator">
            Made with <FaHeart className="learnix-heart-icon" /> by{" "}
            <span className={`learnix-developer-preview${profileDismissed ? " is-dismissed" : ""}`} onMouseEnter={() => setProfileDismissed(false)} onFocus={() => setProfileDismissed(false)} onKeyDown={(event) => { if (event.key === "Escape") setProfileDismissed(true); }}>
              <Link href="/developer-profile" className="learnix-creator-link">Shashidhara K</Link>
              <span className="learnix-developer-card" role="group" aria-label="About Shashidhara K">
                <span className="learnix-developer-heading"><Link href="/developer-profile" aria-label="View Shashidhara K’s developer profile"><Image src="/profile-shash-.jpeg" alt="Shashidhara K" width={58} height={58} /></Link><span><Link href="/developer-profile"><strong>Shashidhara K</strong></Link><span>Developer behind Learnix</span></span></span>
                <span className="learnix-developer-bio">Building a better place to learn.</span>
                <a href="mailto:shashidharak334@gmail.com"><MdEmail /><span><small>EMAIL</small>shashidharak334@gmail.com</span></a>
                <a href="tel:+917760770725"><MdPhone /><span><small>PHONE</small>+91 7760770725</span></a>
                <a href="https://www.linkedin.com/in/shashidhara-kumbara" target="_blank" rel="noopener noreferrer"><FaLinkedin /><span><small>LINKEDIN</small>Shashidhara Kumbara</span></a>
                <span className="learnix-developer-address"><MdLocationOn /><span><small>BASED IN</small>Belthangady 574214, Mangalore,<br />Karnataka, India</span></span>
                <a className="learnix-developer-view" href="https://shashi-k.tech/" target="_blank" rel="noopener noreferrer">Visit my portfolio <span aria-hidden="true">↗</span></a>
              </span>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
