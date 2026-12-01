import { Navbar } from "../components/Navbar";
import Footer from "../components/Footer";
import ContactClient from "./ContactClient";

export const metadata = {
  title: "Contact Learnix",
  description: "Contact the Learnix team for questions, feedback, and collaborations.",
};

export default function ContactPage() {
  return <><Navbar /><ContactClient /><Footer /></>;
}
