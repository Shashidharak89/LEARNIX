import { Navbar } from "@/app/components/Navbar";
import AdminGuard from "../AdminGuard";
import Contributions from "./Contributions";

export const metadata = { title: "Contributions | Learnix Admin" };

export default function ContributionsPage() {
  return <AdminGuard><Navbar /><Contributions /></AdminGuard>;
}
