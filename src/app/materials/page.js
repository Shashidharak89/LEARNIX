import { Suspense } from "react";
import EducationPanel from "../components/EducationPanel";
import { Navbar } from "../components/Navbar";
import SMViewer, { SMDirectorySkeleton } from "./SMViewer";

// Its material function
export default function materials() {

    return (
        <div>
            <Navbar />
            <EducationPanel title="Explore Academic Study Materials">
                <p>Discover organized learning resources by university, institution, course, semester and subject. Learnix helps students locate relevant academic materials and organize their preparation.</p>
                <p>Authentication may be required to access protected materials.</p>
                <h3>How to Use Study Materials Effectively</h3>
                <ul>
                    <li>Select your university, course and semester.</li>
                    <li>Identify subjects relevant to your current syllabus.</li>
                    <li>Review important concepts before attempting practice questions.</li>
                    <li>Compare shared notes with official course materials.</li>
                    <li>Save relevant resources for later revision using available Learnix features.</li>
                </ul>
                <h3>Subject examples</h3>
                <ul>
                    <li><strong>Data Communication and Networking:</strong> Practice explaining how addressing and routing move packets between networks.</li>
                    <li><strong>Operating Systems:</strong> Compare how scheduling, memory management and synchronization affect running programs.</li>
                </ul>
            </EducationPanel>
            <Suspense fallback={
                <section className="sm-viewer-section">
                    <div className="sm-content" style={{ marginTop: "20px" }}>
                        <SMDirectorySkeleton count={5} />
                    </div>
                </section>
            }>
                <SMViewer showSearchSuggestions />
            </Suspense>
        </div>
    );
}
