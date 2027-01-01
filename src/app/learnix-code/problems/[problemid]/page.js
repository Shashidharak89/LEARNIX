import { reviewedProblemMetadata } from "@/lib/coding-reviewed.mjs";
import { canonicalMetadata } from "@/lib/site-metadata";
import LeetCodeIDE from "@/app/test/LeetCodeIDE";

export async function generateMetadata({ params }) {
  const { problemid } = await params;
  const reviewed = reviewedProblemMetadata(problemid);
  if (reviewed) {
    return {
      ...canonicalMetadata(`/learnix-code/problems/${reviewed.order}`),
      title: `${reviewed.problem.title} | Learnix Code`,
      description: reviewed.summary,
      robots: { index: false, follow: true },
    };
  }

  const isNumber = !isNaN(parseInt(problemid, 10));
  const title = isNumber
    ? `Problem #${problemid}`
    : (problemid || "Problem")
        .split("-")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");

  return {
    ...canonicalMetadata(`/learnix-code/problems/${encodeURIComponent(problemid)}`),
    robots: { index: false, follow: true },
    title: `${title} | Learnix Code`,
    description: `Solve and test ${title} in the Learnix in-browser code editor.`,
  };
}

export default async function ProblemPage({ params }) {
  const { problemid } = await params;

  return (
    <LeetCodeIDE
      initialProblemId={problemid}
      baseUrl="/learnix-code/problems"
    />
  );
}
