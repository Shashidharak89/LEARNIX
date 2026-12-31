import React from "react";
import { FiLock, FiServer, FiUserCheck, FiMail, FiInfo } from "react-icons/fi";
import { BiCookie } from "react-icons/bi";
import { SiGoogleadsense } from "react-icons/si";
import "./styles/PrivacyPolicyPage.css";

export default function PrivacyPolicyPage() {
  return (
    <div className="pp-page-container">
      <header className="pp-header" aria-hidden={true}>
        <FiLock className="pp-header-icon" />
      </header>

      <main className="pp-main" role="main">
        <section className="pp-card pp-intro" aria-labelledby="pp-title">
          <h1 id="pp-title" className="pp-title">Privacy Policy</h1>
          <p className="pp-plain">
            Learnix is committed to protecting the privacy of our users. This Privacy Policy describes what information we collect, how we use it, and the choices you have regarding your information.
          </p>
          <p className="pp-meta">Last updated: <time dateTime="2026-12-31">December 31, 2026</time></p>
        </section>

        <section className="pp-card" aria-labelledby="pp-intro-section">
          <div className="pp-section-header">
            <FiInfo className="pp-section-icon" />
            <h2 id="pp-intro-section" className="pp-subtitle">Introduction</h2>
          </div>
          <p className="pp-plain">
            This policy covers the Learnix website and the features described below. It explains how Learnix and the services it uses handle information when you browse, sign in, contribute content, or use the sharing tools.
          </p>
        </section>

        <section className="pp-card" aria-labelledby="pp-cookies">
          <div className="pp-section-header">
            <BiCookie className="pp-section-icon" />
            <h2 id="pp-cookies" className="pp-subtitle">Cookies and Local Storage</h2>
          </div>
          <p className="pp-plain">
            Learnix uses cookies and browser storage technologies for authentication, session management, user preferences, saved learning resources, platform functionality, security, and other services described in this policy.
          </p>
          <p className="pp-plain">
            Cookies and similar technologies may also support analytics and advertising where these services are enabled.
          </p>
          <p className="pp-plain">
            Users can manage cookies through their browser settings. Disabling certain cookies may affect authentication and other platform features.
          </p>
        </section>

        <section className="pp-card" aria-labelledby="pp-adsense">
          <div className="pp-section-header">
            <SiGoogleadsense className="pp-section-icon" />
            <h2 id="pp-adsense" className="pp-subtitle">Advertising and Google AdSense</h2>
          </div>
          <p className="pp-plain">
            Learnix may display advertisements through Google AdSense and its advertising partners to support the maintenance and continued development of the platform.
          </p>
          <p className="pp-plain">
            Google and participating advertising providers may use cookies, device identifiers, and similar technologies to deliver advertisements based on visits to Learnix and other websites.
          </p>
          <p className="pp-plain">
            Advertising cookies may enable Google and its partners to provide personalized advertisements based on users&apos; interests and previous browsing activity.
          </p>
          <p className="pp-plain">
            Users can manage or disable personalized Google advertisements through Google My Ad Center:<br />
            <a href="https://myadcenter.google.com/" className="pp-link" target="_blank" rel="noopener noreferrer">https://myadcenter.google.com/</a>
          </p>
          <p className="pp-plain">
            Users can learn more about Google&apos;s handling of information collected through partner websites at:<br />
            <a href="https://policies.google.com/technologies/partner-sites" className="pp-link" target="_blank" rel="noopener noreferrer">https://policies.google.com/technologies/partner-sites</a>
          </p>
          <p className="pp-plain">
            Users may also manage certain third-party advertising preferences at:<br />
            <a href="https://www.aboutads.info/choices/" className="pp-link" target="_blank" rel="noopener noreferrer">https://www.aboutads.info/choices/</a>
          </p>
          <p className="pp-plain">
            Where required, Learnix will request appropriate consent for advertising-related cookies and data processing. Users may manage their preferences through the applicable consent management interface.
          </p>
          <p className="pp-plain">
            Learnix also uses Infolinks for advertising. Infolinks and its partners may use cookies and collect device and usage information to deliver and measure ads. See the{" "}
            <a href="https://sites0001.infolinks.com/privacy-policy" className="pp-link" target="_blank" rel="noopener noreferrer">Infolinks Privacy Policy</a>{" "}
            and the <a href="https://sites0001.infolinks.com/support/quality/can-my-visitors-choose-not-to-see-infolinks-ads" className="pp-link" target="_blank" rel="noopener noreferrer">Infolinks ad controls</a>.
          </p>
        </section>

        <section className="pp-card" aria-labelledby="pp-storage">
          <div className="pp-section-header">
            <FiServer className="pp-section-icon" />
            <h2 id="pp-storage" className="pp-subtitle">Data Storage and Security</h2>
          </div>
          <p className="pp-plain">
            Learnix uses MongoDB for account and session records, resource and update records, temporary text shares, support submissions, and payment records. Amazon DynamoDB stores Learn Later bookmarks, Keep entries, and records for features such as page counts, searches, and account activity. Redis supports session management.
          </p>
          <p className="pp-plain">
            Cloudinary hosts files and images for features including Resources, Updates, Keep attachments, and the standard file-sharing tool. File Upload + uses Cloudflare Workers and its cache. Some study material and question paper records link to externally hosted files.
          </p>
          <p className="pp-plain">
            Learnix applies sign-in and permission checks to features and files that require them. For security concerns, contact{" "}
            <a href="mailto:learnixp@gmail.com" className="pp-link">learnixp@gmail.com</a>.
          </p>
        </section>

        <section className="pp-card" aria-labelledby="pp-rights">
          <div className="pp-section-header">
            <FiUserCheck className="pp-section-icon" />
            <h2 id="pp-rights" className="pp-subtitle">Your Rights</h2>
          </div>
          <p className="pp-plain">
            You can update certain account details through your profile or settings. To request access, correction, or deletion of account information, contact the Learnix team.
          </p>
          <p className="pp-plain">
            For privacy and account requests, email{" "}
            <a href="mailto:learnixp@gmail.com" className="pp-link">learnixp@gmail.com</a>.
          </p>
        </section>

        <section className="pp-card pp-contact" aria-labelledby="pp-contact">
          <div className="pp-section-header">
            <FiMail className="pp-section-icon" />
            <h2 id="pp-contact" className="pp-subtitle">Contact Us</h2>
          </div>
          <p className="pp-plain">
            For privacy questions or concerns, email{" "}
            <a href="mailto:learnixp@gmail.com" className="pp-link">learnixp@gmail.com</a>{" "}
            or use the <a href="/contact" className="pp-link">Contact page</a>.
          </p>
        </section>
      </main>
    </div>
  );
}
