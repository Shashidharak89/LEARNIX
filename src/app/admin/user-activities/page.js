import { Suspense } from "react";
import { Navbar } from "@/app/components/Navbar";
import AdminGuard from "../AdminGuard";
import ActivityManager from "./ActivityManager";

export const metadata = {
  title: "User Activities | Learnix Admin",
  description: "Authenticated activity history for Learnix.",
};

export default function AdminUserActivitiesPage() {
  return (
    <AdminGuard>
      <div>
        <Navbar />
        <Suspense
          fallback={
            <div
              style={{
                textAlign: "center",
                padding: "60px 20px",
                color: "#64748b",
              }}
            >
              Loading activities…
            </div>
          }
        >
          <ActivityManager />
        </Suspense>
      </div>
    </AdminGuard>
  );
}
