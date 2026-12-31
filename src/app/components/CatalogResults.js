import Link from "next/link";
import { FiSearch, FiArrowRight, FiFolder, FiBookOpen, FiFileText, FiBell, FiTrendingUp, FiTool, FiHelpCircle, FiMessageSquare, FiUpload } from "react-icons/fi";
import { HiAcademicCap } from "react-icons/hi";
import "./styles/HeroSearch.css";

export const CATEGORIES = [
  { key: "works", label: "Resources", icon: FiFolder, href: "/resources", tone: "blue" },
  { key: "updates", label: "Updates", icon: FiBell, href: "/updates", tone: "yellow" },
  { key: "materials", label: "Materials", icon: FiBookOpen, href: "/materials", tone: "yellow" },
  { key: "questionPapers", label: "Question Papers", icon: FiFileText, href: "/qp", tone: "blue" },
];
const navbarCategories = ["questionPapers", "updates", "materials", "works"].map(key =>
  CATEGORIES.find(category => category.key === key)
);

export function NavbarSearchSkeleton({ term }) {
  return <>
    <span className="lrf-live" role="status">Searching for {term}…</span>
    <div className="lrf-grid" aria-hidden="true">
      {navbarCategories.map(category => (
        <div className="lrf-card navbar-skeleton" key={category.key}>
          <strong>{category.key === "materials" ? "Study Materials" : category.label}</strong>
          <span /><span /><span />
        </div>
      ))}
    </div>
  </>;
}

const ICON_MAP = { FiSearch, FiFolder, FiBookOpen, FiFileText, FiBell, FiTrendingUp, FiTool, FiHelpCircle, FiMessageSquare, FiUpload, HiAcademicCap };
export function itemDetails(key, item) {
  if (key === "works") return { label: item.topic, href: `/resources/${item._id}` };
  if (key === "updates") return { label: item.title, href: `/updates/${item._id}` };
  if (key === "materials") return { label: item.subject, href: `/materials?q=${encodeURIComponent(item.subject)}`, title: `${item.subject} (${item.semester})` };
  const label = item.name || item.title || item.subject || "Untitled Subject";
  return { label, href: item._id && !String(item._id).includes("_") ? `/qp/${item._id}` : `/qp?q=${encodeURIComponent(label)}` };
}

export function countMatches(results) {
  return CATEGORIES.reduce((sum, category) => sum + (Number(results?.[category.key]?.count) || 0), 0);
}

export default function CatalogResults({ results, searchTerm, onNavigate, navbar = false }) {
  const total = countMatches(results);
  const pages = results.pages || [];
  return <>
          {navbar ? <span className="navbar-match-summary" role="status">{total} {total === 1 ? "match" : "matches"}</span> : <div className="lrf-results-heading"><div><h3>{total || pages.length ? "Search results" : "No matches yet"}</h3><p>{total} resource matches for “{searchTerm}”</p></div><span className="lrf-count">{total} found</span></div>}
          {!total && !pages.length && <p className="lrf-empty">Try a shorter keyword or explore the categories below.</p>}
          <div className="lrf-grid">
            {(navbar ? navbarCategories : CATEGORIES).map(cat => {
              const data = results[cat.key], count = Number(data?.count) || 0, items = Array.isArray(data?.items) ? data.items : [], Icon = cat.icon;
              return <article className={`lrf-card lrf-card--${cat.tone}`} key={cat.key}>
                <div className="lrf-card-heading"><span className="lrf-card-icon"><Icon aria-hidden="true" /></span><div><h4>{navbar && cat.key === "materials" ? "Study Materials" : cat.label}</h4><span>{count ? `${count} found` : "0 matches"}</span></div></div>
                {!!items.length && <ul>{items.map((item, i) => { const { label, href, title } = itemDetails(cat.key, item); return <li key={`${item._id || i}-${i}`}><Link onClick={onNavigate} href={href} title={title || label}>{label || "Untitled"}<FiArrowRight aria-hidden="true" /></Link></li>; })}</ul>}
                <Link onClick={onNavigate} className="lrf-more" href={count ? `${cat.href}?q=${encodeURIComponent(searchTerm)}` : cat.href}>{count ? "View more" : `Explore ${cat.label}`}<FiArrowRight aria-hidden="true" /></Link>
              </article>;
            })}
          </div>
          {!!pages.length && <div className="lrf-pages"><h4>Related pages</h4><div>{pages.map((page, i) => { const Icon = ICON_MAP[page.icon] || FiSearch; const href = String(page.href || ""); if (!href.startsWith("/") || href.startsWith("//")) return null; return <Link onClick={onNavigate} key={`${href}-${i}`} href={`${href}${href.includes("?") ? "&" : "?"}q=${encodeURIComponent(searchTerm)}`}><Icon aria-hidden="true" />{page.name}<FiArrowRight aria-hidden="true" /></Link>; })}</div></div>}
  </>;
}
