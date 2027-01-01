import "./EducationPanel.css";

export default function EducationPanel({ title, children }) {
  return (
    <section className="lx-education-panel" aria-label={title}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
