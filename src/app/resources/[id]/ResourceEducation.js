import Link from "next/link";
import EducationPanel from "@/app/components/EducationPanel";
import articles from "@/app/articles/articlesData.json";
import { ccbdaResourceId, educationFields } from "@/lib/resource-education.mjs";

const revisionTopics = [
  "Cloud service models: IaaS, PaaS and SaaS.",
  "Public, private and hybrid cloud deployment.",
  "Virtualization and containerization.",
  "Distributed storage and processing.",
  "Hadoop and MapReduce fundamentals.",
  "NoSQL databases and their applications.",
  "Cloud scalability, availability and security.",
];
const objectives = [
  "Compare different cloud computing service and deployment models.",
  "Understand how distributed systems process large datasets.",
  "Explain the advantages and limitations of cloud-based infrastructure.",
  "Select appropriate storage and computing approaches for practical scenarios.",
];

export default function ResourceEducation({ topic }) {
  const education = topic.education || {};
  const details = Object.entries(educationFields).filter(([key]) => key !== "articleIds" && education[key]?.trim());
  const related = (education.articleIds || "").split("\n")
    .map((id) => articles.find((article) => article.id === id)).filter(Boolean);
  return (
    <>
      {(details.length > 0 || related.length > 0) && (
        <EducationPanel title="Educational information">
          {details.map(([key, label]) => (
            <div key={key}><h3>{label}</h3><p>{education[key]}</p></div>
          ))}
          {related.length > 0 && (
            <>
              <h3>Related educational articles</h3>
              <ul>{related.map(({ id, title }) => <li key={id}><Link href={`/articles/${id}`}>{title}</Link></li>)}</ul>
            </>
          )}
        </EducationPanel>
      )}
      {topic._id === ccbdaResourceId && (
        <EducationPanel title="Cloud Computing and Big Data Analytics — Revision Guide">
          <p><strong>Supplementary study guide from Learnix.</strong> This guide is separate from the original uploaded material.</p>
          <p>Cloud Computing and Big Data Analytics explores how distributed computing infrastructure and data-processing technologies support scalable applications.</p>
          <h3>Recommended Topics for Revision</h3>
          <ul>{revisionTopics.map((item) => <li key={item}>{item}</li>)}</ul>
          <h3>Learning Objectives</h3>
          <ul>{objectives.map((item) => <li key={item}>{item}</li>)}</ul>
          <h3>Preparation Tip</h3>
          <p>Practice explaining each concept with a real-world example. Review architectural diagrams and compare technologies based on scalability, cost, reliability and security. Use previous examination questions to assess your understanding rather than relying entirely on memorized answers.</p>
        </EducationPanel>
      )}
    </>
  );
}
