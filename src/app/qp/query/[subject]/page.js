import { canonicalMetadata } from "@/lib/site-metadata";
import { Navbar } from "@/app/components/Navbar";
import SubjectViewer from "./SubjectViewer";

export async function generateMetadata({ params }) {
  const { subject } = await params;
  return canonicalMetadata(`/qp/query/${encodeURIComponent(subject)}`);
}

export default function SubjectViewerPage({ params }) {
  return (
    <>
      <Navbar />
      <SubjectViewer params={params} />
    </>
  );
}
