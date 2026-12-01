"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  FiSearch,
  FiX,
  FiExternalLink,
  FiTrash2,
  FiCalendar,
  FiClock,
  FiFolder,
  FiBell,
  FiBookOpen,
  FiFileText,
  FiCheck,
  FiMoreVertical,
  FiShare2,
  FiBookmark,
  FiEye,
} from "react-icons/fi";
import { Bookmark } from "lucide-react";
import { authFetch } from "@/lib/clientAuth";
import {
  getSavedLearnLaterFromStorage,
  syncLearnLaterToStorage,
  removeItemFromLearnLaterStorage,
  showLearnLaterToast,
  toggleLearnLaterClient,
} from "@/lib/clientLearnLater";
import "./styles/LearnLater.css";
import ExpandableDescription from "../components/ExpandableDescription";
import FileIcon from "../components/FileIcon";

const TYPE_CONFIG = {
  resource: {
    label: "Resource",
    icon: FiFolder,
    stripeColor: "#0b74ff",
    badgeClass: "ll-badge--resource",
  },
  update: {
    label: "Update",
    icon: BellIconWrapper,
    stripeColor: "#f59e0b",
    badgeClass: "ll-badge--update",
  },
  "study-material": {
    label: "Study Material",
    icon: FiBookOpen,
    stripeColor: "#2563eb",
    badgeClass: "ll-badge--study",
  },
  "question-paper": {
    label: "Question Paper",
    icon: FiFileText,
    stripeColor: "#d97706",
    badgeClass: "ll-badge--qp",
  },
};

function BellIconWrapper(props) {
  return <FiBell {...props} />;
}

function normalizeItemType(type) {
  const t = String(type || "").toLowerCase().trim();
  if (t.includes("resource") || t.includes("topic") || t.includes("work")) {
    return "resource";
  }
  if (t.includes("update")) {
    return "update";
  }
  if (t.includes("material") || t.includes("sm")) {
    return "study-material";
  }
  if (t.includes("paper") || t.includes("qp")) {
    return "question-paper";
  }
  return "resource";
}

export default function LearnLaterClient() {
  const [items, setItems] = useState(() => getSavedLearnLaterFromStorage());
  const [isLoading, setIsLoading] = useState(true);
  const [isDeletingId, setIsDeletingId] = useState(null);
  const [searchInput, setSearchInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [isLoggedIn, setIsLoggedIn] = useState(true);
  const [toastMessage, setToastMessage] = useState("");
  const [updateDetails, setUpdateDetails] = useState({});

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    const timer = setTimeout(() => {
      setToastMessage("");
    }, 3000);
    return () => clearTimeout(timer);
  }, []);

  const fetchItems = useCallback(async (query = "") => {
    setIsLoading(true);
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
      if (!token) {
        setIsLoggedIn(false);
        setIsLoading(false);
        return;
      }
      setIsLoggedIn(true);

      const params = new window.URLSearchParams();
      params.set("sort", "newest");
      if (query.trim()) {
        params.set("q", query.trim());
      }

      const res = await authFetch(`/api/learn-later?${params.toString()}`);
      if (res.status === 401) {
        setIsLoggedIn(false);
        setIsLoading(false);
        return;
      }

      const data = await res.json();
      if (data.success) {
        const records = Array.isArray(data.items) ? data.items : [];
        setItems(records);

        // Update localStorage when viewing all items (not a specific search query):
        // "when user visits his learn later also, the localstorage gets updated, if all are cleared or something, so when there is less than 20 cards then you can directly update the localstorage, otherwise dont"
        if (!query.trim()) {
          if (records.length < 20) {
            syncLearnLaterToStorage(records);
          }
        }
      }
    } catch (err) {
      console.error("Error fetching learn later items:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchItems(activeQuery);
  }, [activeQuery, fetchItems]);

  useEffect(() => {
    const updates = items.filter((item) => normalizeItemType(item.type) === "update" && item.targetId);
    updates.forEach(async (item) => {
      const id = item.targetId;
      if (updateDetails[id]) return;
      try {
        const response = await authFetch(`/api/updates/${encodeURIComponent(id)}`, { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json();
        if (data?.update) setUpdateDetails((current) => ({ ...current, [id]: data.update }));
      } catch { /* Keep the saved item snapshot as a fallback. */ }
    });
  }, [items, updateDetails]);

  // Listen for cross-component sync
  useEffect(() => {
    const handleSync = () => {
      fetchItems(activeQuery);
    };
    window.addEventListener("learnix:learn-later-updated", handleSync);
    return () => window.removeEventListener("learnix:learn-later-updated", handleSync);
  }, [activeQuery, fetchItems]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setActiveQuery(searchInput.trim());
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setActiveQuery("");
  };

  const handleDeleteItem = async (e, item) => {
    e.preventDefault();
    e.stopPropagation();

    const idToDelete = item.itemId || item.id;
    if (!idToDelete) return;

    setIsDeletingId(idToDelete);
    try {
      const res = await authFetch(`/api/learn-later/${encodeURIComponent(idToDelete)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        setItems((prev) => {
          const nextItems = prev.filter((it) => (it.itemId || it.id) !== idToDelete);
          removeItemFromLearnLaterStorage(item.type, item.targetId || item.id, idToDelete);
          if (nextItems.length < 20) {
            syncLearnLaterToStorage(nextItems);
          }
          return nextItems;
        });
        showToast("Removed from Learn Later");
        showLearnLaterToast("Removed from Learn Later", "removed");
        window.dispatchEvent(
          new window.CustomEvent("learnix:learn-later-updated", {
            detail: { itemId: idToDelete, isSaved: false },
          })
        );
      } else {
        showToast("Could not remove item. Please try again.");
      }
    } catch (err) {
      console.error("Failed to delete item:", err);
      showToast("Could not remove item. Please try again.");
    } finally {
      setIsDeletingId(null);
    }
  };

  const formatDate = (isoString) => {
    if (!isoString) return "";
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return "";
    }
  };

  const shareUpdate = async (update) => {
    const url = `${window.location.origin}/updates/${update._id}`;
    try {
      if (navigator.share) await navigator.share({ title: update.title || "Update", url });
      else { await navigator.clipboard.writeText(url); showToast("Update link copied"); }
    } catch (error) {
      if (error?.name !== "AbortError") showToast("Could not share this update");
    }
  };

  const handleRemoveSavedUpdate = async (event, item) => {
    event.preventDefault();
    event.stopPropagation();
    const result = await toggleLearnLaterClient({ type: "update", targetId: item.targetId, title: item.title, subtitle: item.subtitle, description: item.description, url: item.url });
    if (result?.success) {
      setItems((current) => current.filter((saved) => (saved.itemId || saved.id) !== (item.itemId || item.id)));
      showToast("Removed from Learn Later");
    }
  };

  return (
    <div className="ll-page-container">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="ll-toast" role="status" aria-live="polite">
          <FiCheck className="ll-toast-icon" />
          <span>{toastMessage}</span>
        </div>
      )}

      <main className="ll-main">
        {/* Intro Card - Refactored to match Updates Page Header */}
        <div className="ll-intro-card">
          <div className="ll-intro-header">
            <h1 className="ll-title">
              <Bookmark className="ll-title-icon" size={24} />
              <span>Learn Later</span>
            </h1>
          </div>

          {/* Search Form - exact Updates Page searchbar design */}
          <form className="ll-search-form" onSubmit={handleSearchSubmit}>
            <div className="ll-search-wrap">
              <FiSearch className="ll-search-icon" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="ll-search-input"
                placeholder="Search saved items by title, subject, or keywords..."
                aria-label="Search saved items"
              />
              {searchInput && (
                <button
                  type="button"
                  className="ll-search-clear-inline"
                  onClick={handleClearSearch}
                  aria-label="Clear search"
                >
                  <FiX size={14} />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="ll-search-btn"
              disabled={!searchInput.trim()}
            >
              <FiSearch className="ll-search-btn-icon" />
              <span className="ll-search-btn-text">Search</span>
            </button>
          </form>
        </div>

        {/* Content List Area */}
        <div className="ll-content">
          {!isLoggedIn ? (
            <div className="ll-auth-card">
              <div className="ll-auth-icon-wrap">
                <Bookmark size={30} />
              </div>
              <h3 className="ll-auth-title">Authentication Required</h3>
              <p className="ll-auth-desc">
                Sign in with your Learnix account to view and access your saved Learn Later queue.
              </p>
              <Link href="/login?redirect=/learn-later" className="ll-auth-btn">
                Sign In to Continue
              </Link>
            </div>
          ) : isLoading ? (
            <div className="ll-list">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="ll-card ll-card--skeleton">
                  <div className="ll-skeleton-header">
                    <div className="ll-skeleton-pill" />
                    <div className="ll-skeleton-date" />
                  </div>
                  <div className="ll-skeleton-line ll-skeleton-title" />
                  <div className="ll-skeleton-line ll-skeleton-text" />
                  <div className="ll-skeleton-actions" />
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="ll-empty-state">
              <FiClock className="ll-empty-icon" />
              <p className="ll-empty-text">
                {activeQuery
                  ? `No saved items found matching "${activeQuery}".`
                  : "Your Learn Later queue is empty."}
              </p>
              <p className="ll-empty-subtext">
                {activeQuery
                  ? "Try searching with a different keyword."
                  : "Bookmark updates, resources, study materials, or question papers to review them anytime."}
              </p>
              {!activeQuery && (
                <div className="ll-empty-actions">
                  <Link href="/updates" className="ll-empty-btn ll-empty-btn-primary">
                    <FiBell size={14} />
                    <span>View Updates</span>
                  </Link>
                  <Link href="/resources" className="ll-empty-btn">
                    <FiFolder size={14} />
                    <span>Explore Resources</span>
                  </Link>
                  <Link href="/materials" className="ll-empty-btn">
                    <FiBookOpen size={14} />
                    <span>Study Materials</span>
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div className="ll-list">
              {items.map((item) => {
                const normType = normalizeItemType(item.type);
                const config = TYPE_CONFIG[normType] || TYPE_CONFIG.resource;
                const IconComponent = config.icon;
                const itemId = item.itemId || item.id;
                const isDeleting = isDeletingId === itemId;
                const rawUrl = item.url || "/resources";
                const targetUrl = rawUrl.startsWith("/works") ? rawUrl.replace("/works", "/resources") : rawUrl;
                if (normType === "update") {
                  const update = updateDetails[item.targetId] || null;
                  return <LearnLaterUpdateCard key={itemId} item={item} update={update} isDeleting={isDeleting} onRemove={handleDeleteItem} onRemoveSavedUpdate={handleRemoveSavedUpdate} onShare={shareUpdate} formatDate={formatDate} />;
                }

                return (
                  <article
                    key={itemId}
                    className={`ll-card ${isDeleting ? "is-removing" : ""}`}
                    style={{ "--ll-card-accent": config.stripeColor }}
                  >
                    {/* Card Top Accent Stripe */}
                    <div className="ll-card-stripe" />

                    {/* Card Header Row: Badge & Timestamp */}
                    <div className="ll-card-header">
                      <div className="ll-card-header-left">
                        <span className={`ll-type-pill ${config.badgeClass}`}>
                          <IconComponent size={13} className="ll-pill-icon" />
                          <span>{config.label}</span>
                        </span>
                        {item.subtitle && (
                          <span className="ll-subject-tag" title={item.subtitle}>
                            {item.subtitle}
                          </span>
                        )}
                      </div>

                      <div className="ll-card-date">
                        <FiCalendar size={13} />
                        <span>{formatDate(item.createdAt)}</span>
                      </div>
                    </div>

                    {/* Card Body: Title & Content */}
                    <div className="ll-card-body">
                      <h2 className="ll-card-title">
                        <a
                          href={targetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ll-card-title-link"
                          title={item.title}
                        >
                          {item.title}
                        </a>
                      </h2>

                      {item.description && (
                        <p className="ll-card-desc">{item.description}</p>
                      )}
                    </div>

                    {/* Card Footer Actions */}
                    <div className="ll-card-footer">
                      <a
                        href={targetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ll-action-visit"
                        title="Open saved item in a new tab"
                      >
                        <span>Open Item</span>
                        <FiExternalLink size={13} />
                      </a>

                      <button
                        type="button"
                        className="ll-action-delete"
                        onClick={(e) => handleDeleteItem(e, item)}
                        disabled={isDeleting}
                        title="Remove from Learn Later"
                        aria-label="Remove from Learn Later"
                      >
                        <FiTrash2 size={14} />
                        <span>Remove</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function LearnLaterUpdateCard({ item, update, isDeleting, onRemove, onRemoveSavedUpdate, onShare, formatDate }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [showAi, setShowAi] = useState(false);
  const [recommendations, setRecommendations] = useState(null);
  const [loadingRecommendations, setLoadingRecommendations] = useState(false);
  const menuRef = useRef(null);
  const router = useRouter();
  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = (event) => { if (!menuRef.current?.contains(event.target)) setMenuOpen(false); };
    const escape = (event) => { if (event.key === "Escape") setMenuOpen(false); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", escape); };
  }, [menuOpen]);
  const details = update || {};
  const updateId = details._id || item.targetId;
  const link = `/updates/${updateId}`;
  const author = details.name || item.metadata?.userName || item.subtitle || "Learnix member";
  const avatar = details.profileUrl || item.metadata?.profileUrl || "/default-profile.png";
  const content = details.content || item.description || "";
  const requireLogin = () => {
    if (localStorage.getItem("token") || localStorage.getItem("usn")) return true;
    router.push(`/login?redirect=${encodeURIComponent(window.location.pathname)}`);
    return false;
  };
  const loadRecommendations = async () => {
    if (recommendations !== null || loadingRecommendations) return;
    setLoadingRecommendations(true);
    try {
      const response = await fetch("/api/ai-recommend", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: [details.title || item.title, content].filter(Boolean).join(" ").slice(0, 300), limit: 5 }) });
      const result = await response.json();
      setRecommendations((result.results || []).filter((rec) => String(rec.resource_id || "") !== String(updateId)).slice(0, 3));
    } catch { setRecommendations([]); }
    finally { setLoadingRecommendations(false); }
  };
  const files = details.files || [];
  return <article className={`ll-card ll-update-card${menuOpen ? " ll-update-menu-open" : ""}${isDeleting ? " is-removing" : ""}`}>
    <div className="ll-update-topline" />
    <header className="ll-update-header">
      <Link href={`/users/${details.usn || item.metadata?.usn || ""}`} aria-label={`View ${author}'s profile`}><Image className="ll-update-avatar" src={avatar} alt="" width={42} height={42} unoptimized /></Link>
      <div className="ll-update-author"><strong>{author}</strong><span>{details.usn || item.subtitle || "Learnix update"}</span></div>
      <div className="ll-update-header-actions"><span className="ll-update-views"><FiEye size={14} />{Number(details.views || 0).toLocaleString("en-IN")}</span><button type="button" className={`ll-update-ai${showAi ? " is-active" : ""}`} aria-label="AI suggestions" title="AI suggestions" onClick={() => { const next = !showAi; setShowAi(next); if (next) loadRecommendations(); }}><span>✧</span></button><div className="ll-update-menu-anchor"><button type="button" className={`ll-update-more${menuOpen ? " is-active" : ""}`} aria-label="Update options" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}><FiMoreVertical size={18} /></button>{menuOpen && <div className="ll-update-menu" role="menu" ref={menuRef}><button type="button" role="menuitem" onClick={(e) => { e.stopPropagation(); setMenuOpen(false); onRemoveSavedUpdate(e, item); }}><FiBookmark size={15} /><span>Saved in Learn Later</span></button><button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onShare({ ...item, ...details, _id: updateId }); }}><FiShare2 size={15} /><span>Share update</span></button><a role="menuitem" href={link} target="_blank" rel="noopener noreferrer" onClick={() => setMenuOpen(false)}><FiExternalLink size={15} /><span>Open in new tab</span></a><button type="button" role="menuitem" className="ll-update-remove-option" onClick={(event) => { setMenuOpen(false); onRemove(event, item); }}><FiTrash2 size={15} /><span>Remove from Learn Later</span></button></div>}</div></div>
    </header>
    <div className="ll-update-subrow"><Link href={link} className="ll-update-title">{details.title || item.title || "Update"}</Link><span className="ll-update-timestamp"><FiClock size={13} />{formatDate(details.createdAt || item.createdAt)}</span></div>
    {content && <ExpandableDescription content={content} className="ll-update-content" maxHeight={240} />}
    {files.length > 0 && <section className="ll-update-files"><h3>Attachments</h3>{files.map((file,index) => {const url=file.url||file;const name=file.name||url.split("/").pop();return <div className="ll-update-file" key={`${url}-${index}`}><FileIcon filename={name}/><strong title={name}>{name}</strong><span className="ll-update-file-actions"><button type="button" aria-label={`Preview ${name}`} title="Preview" onClick={() => {if(requireLogin()) window.open(`https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(url)}`,"_blank","noopener,noreferrer");}}><FiEye size={16}/></button><a href={url} target="_blank" rel="noreferrer noopener" aria-label={`Download ${name}`} title="Download"><FiExternalLink size={15}/></a></span></div>})}</section>}
    {showAi && <div className="ll-update-recommendations"><strong>AI suggestions on this update</strong>{loadingRecommendations?<p>Finding suggestions…</p>:recommendations?.length?<ul>{recommendations.map((rec,index)=><li key={rec.resource_id||index}><span>{rec.title||rec.resource_name||"Suggested resource"}</span><small>{rec.resource_type||"Resource"}</small></li>)}</ul>:<p>No suggestions available right now.</p>}</div>}
    <div className="ll-update-meta"><span>{files.length} {files.length === 1 ? "file" : "files"}</span><span>{(details.links || []).length} {(details.links || []).length === 1 ? "link" : "links"}</span></div>
  </article>;
}
