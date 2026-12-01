import { Navbar } from "../../components/Navbar";
import AdminGuard from "../AdminGuard";
import ContactManager from "./ContactManager";

export const metadata = { title: "Contact Page | Learnix Admin", description: "Manage Learnix contact details and inquiries." };

export default function AdminContactPage() {
  return <AdminGuard><Navbar /><ContactManager /></AdminGuard>;
}
