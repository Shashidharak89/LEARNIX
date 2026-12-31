import { Suspense } from "react";
import ReportForm from "./ReportForm";
import "./styles/ReportContentPage.css";

export default function ReportContentPage() {
  return (
    <div className="report-page-container">
      <main className="report-main">
        <h1 className="report-title">Report Content</h1>
        <p className="report-paragraph">Learnix is committed to providing a safe, reliable and responsible educational platform. If you discover content that infringes copyright, violates privacy, contains inappropriate material or breaches our Terms and Conditions, you can report it for review.</p>

        <h2 className="report-subtitle">What You Can Report</h2>
        <ul className="report-ul">
          <li>Copyright infringement or unauthorized distribution.</li>
          <li>Unauthorized sharing of personal or confidential information.</li>
          <li>Inappropriate, offensive or abusive content.</li>
          <li>Spam, misleading information or malicious links.</li>
          <li>Other violations of Learnix&apos;s content policies.</li>
        </ul>

        <h2 className="report-subtitle">Copyright and Intellectual Property</h2>
        <p className="report-paragraph">Learnix respects the intellectual property rights of creators, educational institutions, authors and publishers. Users must have appropriate rights or authorization to distribute the materials they upload.</p>
        <p className="report-paragraph">If you believe that material hosted on Learnix infringes your copyright, please provide the relevant content URL, details of the original work, an explanation of the alleged infringement and your contact information.</p>

        <h2 className="report-subtitle">Review Process</h2>
        <p className="report-paragraph">Submitted reports will be reviewed by the Learnix administrator. Where appropriate, reported content may be restricted, removed or referred for further verification.</p>
        <p className="report-paragraph">Submitting a report does not automatically result in content removal. Reports are evaluated based on the available information and applicable policies.</p>

        <h2 className="report-subtitle">Contact</h2>
        <p className="report-paragraph">For copyright and content-related concerns, contact <a className="report-link" href="mailto:learnixp@gmail.com">learnixp@gmail.com</a>.</p>
        <p className="report-paragraph">You do not need a Learnix account or University Seat Number to report potentially infringing content.</p>
        <Suspense fallback={<p>Loading report form…</p>}><ReportForm /></Suspense>
      </main>
    </div>
  );
}
