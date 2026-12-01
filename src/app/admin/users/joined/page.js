import { Navbar } from "../../../components/Navbar";
import AdminGuard from "../../AdminGuard";
import JoinedUsers from "./JoinedUsers";

export const metadata = { title: "Users Joined | Learnix Admin", description: "Users who joined Learnix in the last 30 days." };

export default function JoinedUsersPage() {
  return <AdminGuard><Navbar /><JoinedUsers /></AdminGuard>;
}
