import { Navbar } from "../../components/Navbar";
import SettingsClient from "../SettingsClient";

export default function AccountSettingsPage() {
  return <><Navbar /><SettingsClient mode="profile-picture" /></>;
}
