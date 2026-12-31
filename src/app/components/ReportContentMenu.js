"use client";

import { useRouter } from "next/navigation";
import { TriangleAlertIcon } from "@animateicons/react/lucide";
import { reportHref } from "@/lib/content-report.mjs";
import ActionOverflowMenu from "./ActionOverflowMenu";

export default function ReportContentMenu({ path }) {
  const router = useRouter();
  return <ActionOverflowMenu actions={[{
    label: "Report Content",
    Icon: TriangleAlertIcon,
    onClick: () => router.push(reportHref(path || window.location.pathname + window.location.search)),
  }]} />;
}
