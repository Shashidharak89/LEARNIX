import AnalyticsDataSection from "./AnalyticsDataSection";
import ContentControlSection from "./ContentControlSection";
import FeedbackDataSection from "./FeedbackDataSection";
import SavedContentLocalStorageSection from "./SavedContentLocalStorageSection";
import ToolsDataSection from "./ToolsDataSection";
import UploadedContentDataSection from "./UploadedContentDataSection";
import UserCredentialsDataSection from "./UserCredentialsDataSection";
import { FiCreditCard } from "react-icons/fi";
import "./styles/DataWeCollect.css";

const DataWeCollect = () => {
    return (
        <div className="tp-page-container">
            <main className="tp-main" role="main">
                <section className="tp-card tp-intro" aria-labelledby="tp-data-title">
                    <h1 id="tp-data-title" className="tp-title">Data We Collect</h1>
                    <p className="tp-plain">
                        Learn about the types of data we collect and how we handle your information on Learnix.
                    </p>
                </section>
                <UserCredentialsDataSection />
                <UploadedContentDataSection />
                <SavedContentLocalStorageSection />
                <FeedbackDataSection />
                <ToolsDataSection />
                <section className="tp-card" aria-labelledby="tp-payments">
                    <div className="tp-section-header">
                        <FiCreditCard className="tp-section-icon" />
                        <h2 id="tp-payments" className="tp-subtitle">Contributions and Payments</h2>
                    </div>
                    <p className="tp-plain">
                        Razorpay processes contributions and other payments made through its checkout. Payment instrument details you enter at checkout are handled by Razorpay. See{" "}
                        <a href="https://razorpay.com/privacy-policy/" target="_blank" rel="noopener noreferrer" className="tp-link">Razorpay&apos;s Privacy Policy</a>.
                    </p>
                    <p className="tp-plain">
                        Learnix stores transaction records, including order and payment references, amount, currency, payment method and status where available, and transaction times. A contribution can be associated with your Learnix account and its name and email address when you are signed in. If an email address is available, Learnix may send a contribution confirmation.
                    </p>
                </section>
                <AnalyticsDataSection/>
                <ContentControlSection/>
            </main>
        </div>
    );
};

export default DataWeCollect;
