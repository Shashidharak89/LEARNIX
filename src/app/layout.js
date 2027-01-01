// app/layout.js
import "./globals.css";
import { ThemeProvider } from "@/context/ThemeContext";
import Footer from "./components/Footer";
import SmoothScroll from "./components/SmoothScroll";
import ScrollToTop from "./components/ScrollToTop";
import PageVisitTracker from "./components/PageVisitTracker";
import AuthSessionMonitor from "./components/AuthSessionMonitor";

import { SITE_URL } from "@/lib/site-url.mjs";
import { ADSENSE_PUBLISHER } from "@/lib/adsense-policy.mjs";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Learnix",
  description: "Explore computer science tutorials, academic resource listings, programming exercises, interactive quizzes and educational tools on Learnix.",
  keywords: [
    "Learnix",
    "student homework",
    "learning platform",
    "share homework",
    "study resources",
    "online learning"
  ],
  authors: [{ name: "Shashidhara K." }],
  openGraph: {
    title: "Learnix - Learn Smarter",
    description: "Collaborative platform for students to share homework and learning resources.",
    images: ["/logo.png"],
    siteName: "Learnix",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Learnix - Learn Smarter",
    description: "Collaborative platform for students to share Resources and learning resources.",
    images: ["/logo.png"],
  },
};

const websiteStructuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: "Learnix",
      url: `${SITE_URL}/`,
      publisher: { "@id": `${SITE_URL}/#publisher` },
      potentialAction: {
        "@type": "SearchAction",
        target: `${SITE_URL}/search?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "Person",
      "@id": `${SITE_URL}/#publisher`,
      name: "Shashidhara K.",
      url: `${SITE_URL}/about`,
    },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <script type="application/ld+json" dangerouslySetInnerHTML={{
          __html: JSON.stringify(websiteStructuredData).replace(/</g, "\\u003c"),
        }} />
        <link rel="search" type="application/opensearchdescription+xml" title="Learnix" href="/opensearch.xml" />
        <meta name="2bbd1296af2eb5ebd68ec42b6afb506d0261227a" content="2bbd1296af2eb5ebd68ec42b6afb506d0261227a" />
        <meta name="referrer" content="no-referrer-when-downgrade" />
        <meta name="google-adsense-account" content={ADSENSE_PUBLISHER} />
      </head>
      <body>
        <a className="skip-to-main" href="#main-content">Skip to main content</a>
        <ThemeProvider>
          <SmoothScroll>
            <div id="main-content" tabIndex={-1}>
            {children}
            </div>
            <AuthSessionMonitor />
            <PageVisitTracker />
            <Footer />
          </SmoothScroll>
          <ScrollToTop />
        </ThemeProvider>
      </body>
    </html>
  );
}
