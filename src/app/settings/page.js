import { Navbar } from "../components/Navbar";
import SettingsClient from "./SettingsClient";

export default function SettingsPage() {
  return <><Navbar /><SettingsClient mode="account" /></>;
}
