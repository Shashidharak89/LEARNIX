import { Navbar } from "../../components/Navbar";
import AdminGuard from "../AdminGuard";
import HelpDirectory from "../../help/HelpDirectory";
export default function HelpManagementPage() {
  return <AdminGuard><Navbar /><HelpDirectory management /></AdminGuard>;
}
