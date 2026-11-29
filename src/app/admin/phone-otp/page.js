import { Navbar } from "@/app/components/Navbar";
import AdminGuard from "../AdminGuard";
import PhoneOTPManager from "./PhoneOTPManager";

export const metadata = {
  title: "Phone OTP | Learnix Admin",
  description: "Send and verify phone OTPs with a daily sending limit.",
};

export default function AdminPhoneOTPPage() {
  return (
    <AdminGuard>
      <div>
        <Navbar />
        <PhoneOTPManager />
      </div>
    </AdminGuard>
  );
}
