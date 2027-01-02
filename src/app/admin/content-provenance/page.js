import { Navbar } from "@/app/components/Navbar";
import AdminGuard from "../AdminGuard";
import ContentProvenanceReview from "./ContentProvenanceReview";

export const metadata = {
  title: "Copyright and Content Provenance Review | Learnix Admin",
  description: "Review provenance records for Learnix academic content.",
};

export default function ContentProvenancePage() {
  return <AdminGuard><Navbar /><ContentProvenanceReview /></AdminGuard>;
}
