import AdminGuard from "../AdminGuard";
import { Navbar } from "../../components/Navbar";
import ReportsManager from "./ReportsManager";

export const metadata = { title: "Content Reports | Learnix Admin", robots: { index: false, follow: false } };

export default function AdminReportsPage() {
  return <AdminGuard><Navbar /><ReportsManager /></AdminGuard>;
}
