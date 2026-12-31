'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef, memo } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { FiCheck } from 'react-icons/fi';
import {
  FolderIcon,
  PlusIcon,
  SearchIcon,
  XIcon,
  FilterIcon,
  BookOpenIcon,
  CalendarIcon,
  EyeIcon,
  SparklesIcon,
  EllipsisVerticalIcon,
  ExternalLinkIcon,
  BookmarkIcon,
  ShareIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ZapIcon,
  BellIcon,
  FileTextIcon,
  DownloadIcon,
  ChartColumnIcon,
  TriangleAlertIcon,
} from '@animateicons/react/lucide';
import SubjectTopicFilter from './SubjectTopicFilter';
import ResourceLeaderboard from './ResourceLeaderboard';
import ResourceSearchSuggestions from '../components/ResourceSearchSuggestions';
import ActionOverflowMenu from '../components/ActionOverflowMenu';
import SMFeedbackModal from '../materials/SMFeedbackModal';
import SignInNotice from '../components/SignInNotice';
import Ads from '../components/ads/Ads';
import ImageLoader from '../components/ImageLoader';
import './styles/WorkSearchInterface.css';
import { authFetch } from '@/lib/clientAuth';
import { toggleLearnLaterClient, checkLearnLaterStatusClient, isItemInLearnLaterStorage } from '@/lib/clientLearnLater';
import { formatViews, formatExactViews } from '../utils/formatViews';

// LocalStorage key for saved topics (same as in /resources/[id])
const SAVED_TOPICS_KEY = 'learnix_saved_topics';
const RESOURCE_REPORT_ISSUES = [
  'A resource is incorrect or outdated',
  'A file is missing or will not open',
  'A download is failing',
  'A resource link or video is broken',
  'Search or filters are not working',
  'A folder or topic is difficult to find',
  'Saved topics are not working',
  'The page is slow or displaying incorrectly',
  'Other Resources issue',
];

// Helper functions for localStorage
const getSavedTopics = () => {
  if (typeof window === 'undefined') return [];
  try {
    const saved = localStorage.getItem(SAVED_TOPICS_KEY);
    if (!saved) return [];
    const topics = JSON.parse(saved);
    const metadata = topics.map(({ topic, subject, user, savedAt }) => ({
      topic: { _id: topic._id, topic: topic.topic, timestamp: topic.timestamp },
      subject, user, savedAt,
    }));
    const sanitized = JSON.stringify(metadata);
    if (sanitized !== saved) localStorage.setItem(SAVED_TOPICS_KEY, sanitized);
    return metadata;
  } catch {
    return [];
  }
};

const isTopicSaved = (topicId) => {
  const savedTopics = getSavedTopics();
  return savedTopics.some(t => t.topic._id === topicId);
};

const saveTopic = (topic) => {
  if (typeof window === 'undefined' || !topic) return false;
  try {
    const savedTopics = getSavedTopics();
    const existingIndex = savedTopics.findIndex(t => t.topic._id === topic.topicId);

    const topicToSave = {
      topic: {
        _id: topic.topicId,
        topic: topic.topic,
        timestamp: topic.timestamp,
      },
      subject: {
        subject: topic.subjectName,
      },
      user: {
        name: topic.userName,
        usn: topic.usn,
        profileimg: topic.profileimg || '',
      },
      savedAt: new Date().toISOString(),
    };

    if (existingIndex !== -1) {
      savedTopics[existingIndex] = topicToSave;
    } else {
      savedTopics.push(topicToSave);
    }

    localStorage.setItem(SAVED_TOPICS_KEY, JSON.stringify(savedTopics));
    return true;
  } catch (err) {
    console.error('Error saving topic:', err);
    return false;
  }
};

const removeSavedTopic = (topicId) => {
  if (typeof window === 'undefined') return false;
  try {
    const savedTopics = getSavedTopics();
    const filtered = savedTopics.filter(t => t.topic._id !== topicId);
    localStorage.setItem(SAVED_TOPICS_KEY, JSON.stringify(filtered));
    return true;
  } catch (err) {
    console.error('Error removing saved topic:', err);
    return false;
  }
};

const AdSlot = memo(function AdSlot() {
  return (
    <div className="ws-ad-slot">
      <Ads />
    </div>
  );
});

const SkeletonLoader = memo(function SkeletonLoader() {
  return (
    <div className="ws-skeleton-grid">
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="ws-skeleton-card">
          <div className="ws-skeleton-header">
            <div className="ws-skeleton-info">
              <div className="ws-skeleton-title"></div>
              <div className="ws-skeleton-subtitle"></div>
            </div>
            <div className="ws-skeleton-actions">
              <div className="ws-skeleton-btn"></div>
              <div className="ws-skeleton-btn"></div>
            </div>
          </div>
          <div className="ws-skeleton-meta">
            <div className="ws-skeleton-tag"></div>
            <div className="ws-skeleton-tag"></div>
          </div>
          <div className="ws-skeleton-content"></div>
          <div className="ws-skeleton-images">
            <div className="ws-skeleton-image"></div>
            <div className="ws-skeleton-image"></div>
          </div>
        </div>
      ))}
    </div>
  );
});

function normalizeResourceType(type, sourceFile) {
  const t = (type || "").toLowerCase().trim();
  const s = (sourceFile || "").toLowerCase().trim();

  if (
    t === "topic" ||
    t === "topics" ||
    t === "work" ||
    t === "works" ||
    t === "resource" ||
    t === "resources" ||
    s === "resources"
  ) {
    return "resource";
  }

  if (t === "update" || t === "updates" || s === "updates") {
    return "update";
  }

  if (t === "study_material" || t === "materials" || t === "material" || s === "study_materials") {
    return "study_material";
  }

  if (t === "question_paper" || t === "qp" || t === "questionpapers") {
    return "question_paper";
  }

  return t || "resource";
}

const TYPE_CONFIG = {
  resource: {
    label: "Resource",
    icon: FolderIcon,
    badgeClass: "suv-ai-pill--resource",
  },
  update: {
    label: "Update",
    icon: BellIcon,
    badgeClass: "suv-ai-pill--update",
  },
  study_material: {
    label: "Study Material",
    icon: BookOpenIcon,
    badgeClass: "suv-ai-pill--study",
  },
  question_paper: {
    label: "Question Paper",
    icon: FileTextIcon,
    badgeClass: "suv-ai-pill--qp",
  },
};

function getRecItemHref(item) {
  const normType = normalizeResourceType(item.resource_type, item.source_file);
  const cleanId = item.resource_id ? String(item.resource_id).replace(/^["']|["']$/g, "").trim() : "";

  if (normType === "resource") {
    if (cleanId) {
      if (cleanId.startsWith("sub-only-")) {
        return `/resources/subject/${cleanId.replace("sub-only-", "")}`;
      }
      return `/resources/${cleanId}`;
    }
    return item.resource_url || "/resources";
  }

  if (normType === "update") {
    return cleanId ? `/updates/${cleanId}` : item.resource_url || "/updates";
  }

  if (normType === "study_material") {
    if (item.resource_url) return item.resource_url;
    return item.subject_name ? `/materials?q=${encodeURIComponent(item.subject_name)}` : "/materials";
  }

  if (normType === "question_paper") {
    return cleanId ? `/qp/${cleanId}` : "/qp";
  }

  return item.resource_url || (cleanId ? `/resources/${cleanId}` : "/resources");
}

const highlightText = (text, keyword) => {
  if (!keyword || !text) return text;
  const words = String(keyword)
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return text;

  const pattern = words
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  const regex = new RegExp(`(${pattern})`, "gi");
  const testRegex = new RegExp(`^(${pattern})$`, "i");
  const parts = String(text).split(regex);
  return (
    <span>
      {parts.map((part, i) =>
        testRegex.test(part) ? (
          <mark key={i} className="res-highlight">
            {part}
          </mark>
        ) : (
          part
        )
      )}
    </span>
  );
};

const TopicCard = memo(function TopicCard({
  topic,
  index,
  isSaved,
  searchQuery = "",
  onSaveToggle,
  onShare,
  onDownloadAsPDF,
}) {
  const [showAiSuggestions, setShowAiSuggestions] = useState(false);
  const [recommendations, setRecommendations] = useState(null);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [downloadingRecId, setDownloadingRecId] = useState(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isExpanding, setIsExpanding] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setIsMenuOpen(false);
      }
    };
    if (isMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isMenuOpen]);

  const hasImages = topic.images && topic.images.filter(img => img && img.trim() !== '').length > 0;
  const validImages = hasImages ? topic.images.filter(img => img && img.trim() !== '') : [];
  const displayImages = isExpanded ? validImages : validImages.slice(0, 2);

  const toggleImageExpansion = () => {
    if (!isExpanded) {
      setIsExpanding(true);
      setTimeout(() => {
        setIsExpanded(true);
        setIsExpanding(false);
      }, 250);
    } else {
      setIsExpanded(false);
    }
  };

  const fetchRecommendations = async () => {
    if (recommendations !== null || loadingRecs) return;
    setLoadingRecs(true);
    try {
      const combinedQuery = [topic.topic, topic.subjectName].filter(Boolean).join(" ").trim();
      if (!combinedQuery) {
        setRecommendations([]);
        return;
      }
      const res = await fetch("/api/ai-recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: combinedQuery.slice(0, 300), limit: 5 }),
      });
      if (!res.ok) throw new Error("Recommendation fetch failed");
      const data = await res.json();
      const currentId = String(topic.topicId || topic._id || "").replace(/^["']|["']$/g, "").trim();
      const filtered = (data.results || []).filter((item) => {
        const itemCleanId = item.resource_id
          ? String(item.resource_id).replace(/^["']|["']$/g, "").trim()
          : "";
        return itemCleanId !== currentId;
      });
      setRecommendations(filtered.slice(0, 3));
    } catch (err) {
      console.error("AI recommendations error:", err);
      setRecommendations([]);
    } finally {
      setLoadingRecs(false);
    }
  };

  const handleToggleAiSuggestions = () => {
    const nextState = !showAiSuggestions;
    setShowAiSuggestions(nextState);
    if (nextState && recommendations === null) {
      fetchRecommendations();
    }
  };

  const handleRecViewMaterial = (e, item) => {
    e.preventDefault();
    e.stopPropagation();
    const rawUrl = item.resource_url;
    if (rawUrl) {
      const googleViewUrl = `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(rawUrl)}`;
      window.open(googleViewUrl, "_blank", "noopener,noreferrer");
    } else {
      const href = getRecItemHref(item);
      if (href) {
        const targetUrl =
          href.startsWith("http://") || href.startsWith("https://")
            ? href
            : `${typeof window !== "undefined" ? window.location.origin : ""}${href}`;
        window.open(targetUrl, "_blank", "noopener,noreferrer");
      }
    }
  };

  const handleRecDownloadMaterial = async (e, item) => {
    e.preventDefault();
    e.stopPropagation();
    const url = item.resource_url;
    if (!url) {
      handleRecViewMaterial(e, item);
      return;
    }

    const downloadKey = item.resource_id || url;
    setDownloadingRecId(downloadKey);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("Download request failed");
      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      const cleanTitle = (item.title || "study-material").trim();
      a.download = cleanTitle.toLowerCase().endsWith(".pdf") ? cleanTitle : `${cleanTitle}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1000);
    } catch (err) {
      console.warn("Direct blob download failed, opening in new tab:", err);
      window.open(url, "_blank", "noopener,noreferrer");
    } finally {
      setDownloadingRecId(null);
    }
  };

  const handleRecCardClick = (e, item) => {
    if (
      e.target.closest("button.suv-ai-btn--download") ||
      e.target.closest("button.suv-ai-btn--view")
    ) {
      return;
    }

    const normType = normalizeResourceType(item.resource_type, item.source_file);
    if (normType === "study_material" && item.resource_url) {
      const googleViewUrl = `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(item.resource_url)}`;
      window.open(googleViewUrl, "_blank", "noopener,noreferrer");
      return;
    }

    const href = getRecItemHref(item);
    if (href) {
      const targetUrl =
        href.startsWith("http://") || href.startsWith("https://")
          ? href
          : `${typeof window !== "undefined" ? window.location.origin : ""}${href}`;
      window.open(targetUrl, "_blank", "noopener,noreferrer");
    }
  };

  const handleMenuToggle = (e) => {
    e.stopPropagation();
    setIsMenuOpen((prev) => !prev);
  };

  const [isSavedInLearnLater, setIsSavedInLearnLater] = useState(() => isItemInLearnLaterStorage('resource', topic.topicId || topic._id));
  const bookIconRef = useRef(null);
  const calIconRef = useRef(null);
  const viewsIconRef = useRef(null);
  const aiBtnIconRef = useRef(null);
  const moreRef = useRef(null);
  const openRef = useRef(null);
  const bookmarkRef = useRef(null);
  const shareRef = useRef(null);
  const viewMoreRef = useRef(null);

  useEffect(() => {
    let mounted = true;
    const tid = topic.topicId || topic._id;
    if (tid) {
      if (isItemInLearnLaterStorage('resource', tid)) {
        setIsSavedInLearnLater(true);
      }
      checkLearnLaterStatusClient([{ type: "resource", targetId: tid }])
        .then((res) => {
          if (mounted && res) {
            if (res[`resource#${tid}`] || res[`resource:${tid}`] || res[tid]) {
              setIsSavedInLearnLater(true);
            } else if (res[`resource#${tid}`] === false || res[`resource:${tid}`] === false) {
              setIsSavedInLearnLater(false);
            }
          }
        })
        .catch(() => {});
    }
    return () => {
      mounted = false;
    };
  }, [topic.topicId, topic._id]);

  useEffect(() => {
    const handleUpdate = (e) => {
      const tid = topic.topicId || topic._id;
      const eTargetId = e.detail?.item?.targetId || e.detail?.targetId;
      const eItemId = e.detail?.itemId;
      if (
        eTargetId === tid ||
        eItemId === `resource#${tid}` ||
        eItemId === `resource:${tid}`
      ) {
        if (e.detail?.isSaved !== undefined) {
          setIsSavedInLearnLater(e.detail.isSaved);
        }
      }
    };
    window.addEventListener("learnix:learn-later-updated", handleUpdate);
    return () => window.removeEventListener("learnix:learn-later-updated", handleUpdate);
  }, [topic.topicId, topic._id]);

  const handleOpenClick = () => {
    setIsMenuOpen(false);
    window.open(`/resources/${topic.topicId || topic._id}`, "_blank", "noopener,noreferrer");
  };

  const handleShareClick = () => {
    setIsMenuOpen(false);
    onShare(topic);
  };

  const handleLearnLaterClick = async () => {
    setIsMenuOpen(false);
    const res = await toggleLearnLaterClient({
      type: 'resource',
      targetId: topic.topicId || topic._id,
      title: topic.topic,
      subtitle: topic.subjectName,
      description: topic.content,
      url: `/resources/${topic.topicId || topic._id}`,
      metadata: {
        userName: topic.userName,
        usn: topic.usn,
        subjectName: topic.subjectName,
      },
    });
    if (res && res.success) {
      setIsSavedInLearnLater(res.isSaved);
    }
  };

  const matchedLocations = (() => {
    if (!searchQuery || !searchQuery.trim()) return [];
    if (Array.isArray(topic.matchedIn) && topic.matchedIn.length > 0) {
      return topic.matchedIn;
    }
    const qWords = String(searchQuery).toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (qWords.length === 0) return [];

    const locs = [];
    const tLower = String(topic.topic || "").toLowerCase();
    const sLower = String(topic.subjectName || "").toLowerCase();
    const cLower = String(topic.content || "").toLowerCase();
    const uLower = String(topic.userName || "").toLowerCase() + " " + String(topic.usn || "").toLowerCase();

    if (qWords.some((w) => tLower.includes(w))) locs.push("Topic Title");
    if (qWords.some((w) => sLower.includes(w))) locs.push("Subject Name");
    if (qWords.some((w) => cLower.includes(w))) locs.push("Content");
    if (qWords.some((w) => uLower.includes(w))) locs.push("Author");
    return locs;
  })();

  return (
    <div className={`ws-topic-card ${isSaved || isSavedInLearnLater ? 'ws-saved-card' : ''}`} data-topic-index={index}>
      <div className="ws-card-header">
        <div className="ws-topic-info">
          <Link href={`/resources/${topic.topicId || topic._id}`} className="ws-topic-link" target="_blank" rel="noopener noreferrer">
            <h3 className="ws-topic-title">{highlightText(topic.topic, searchQuery)}</h3>
          </Link>
          <Link href={`/users/${topic.usn?.toLowerCase()}`} className="ws-user-link">
            <p className="ws-user-name">
              {highlightText(topic.userName, searchQuery)} ({highlightText(topic.usn, searchQuery)})
            </p>
          </Link>

          {searchQuery && searchQuery.trim() && matchedLocations.length > 0 && (
            <div className="res-match-indicator">
              <span className="res-match-label">
                <SparklesIcon size={12} className="res-match-icon" />
                <span>Matched in:</span>
              </span>
              <div className="res-match-pills">
                {matchedLocations.map((loc, i) => (
                  <span key={i} className="res-match-pill">
                    {loc}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="ws-topic-meta">
            <span
              className="ws-meta-item"
              onMouseEnter={() => bookIconRef.current?.startAnimation?.()}
              onMouseLeave={() => bookIconRef.current?.stopAnimation?.()}
            >
              <BookOpenIcon ref={bookIconRef} size={14} className="ws-meta-icon" />
              {highlightText(topic.subjectName, searchQuery)}
            </span>
            <span
              className="ws-meta-item"
              onMouseEnter={() => calIconRef.current?.startAnimation?.()}
              onMouseLeave={() => calIconRef.current?.stopAnimation?.()}
            >
              <CalendarIcon ref={calIconRef} size={14} className="ws-meta-icon" />
              {new Date(topic.timestamp).toLocaleDateString('en-GB')}
            </span>
            <span
              className="ws-meta-item ws-meta-views"
              title={formatExactViews(topic.views ?? 0)}
              onMouseEnter={() => viewsIconRef.current?.startAnimation?.()}
              onMouseLeave={() => viewsIconRef.current?.stopAnimation?.()}
            >
              <EyeIcon ref={viewsIconRef} size={14} className="ws-meta-icon" />
              <span>{formatViews(topic.views ?? 0)}</span>
            </span>
          </div>
        </div>
        <div className="ws-card-actions">
          {/* AI Suggestion Button */}
          <button
            type="button"
            className={`ws-action-btn ws-ai-btn ${showAiSuggestions ? 'is-active' : ''}`}
            title="AI suggestions"
            aria-label="AI suggestions"
            onMouseEnter={() => aiBtnIconRef.current?.startAnimation?.()}
            onMouseLeave={() => aiBtnIconRef.current?.stopAnimation?.()}
            onClick={(e) => {
              e.stopPropagation();
              handleToggleAiSuggestions();
            }}
          >
            <SparklesIcon ref={aiBtnIconRef} size={16} className="ws-ai-btn-icon" />
          </button>

          <div className="ws-menu-container" ref={isMenuOpen ? menuRef : null}>
            <button
              onClick={handleMenuToggle}
              className={`ws-action-btn ws-more-btn ${isMenuOpen ? 'is-active' : ''}`}
              title="More options"
              onMouseEnter={() => moreRef.current?.startAnimation?.()}
              onMouseLeave={() => moreRef.current?.stopAnimation?.()}
            >
              <EllipsisVerticalIcon ref={moreRef} size={16} />
            </button>
            {isMenuOpen && (
              <div className="ws-dropdown-menu">
                <button
                  className="ws-menu-item"
                  onClick={handleOpenClick}
                  onMouseEnter={() => openRef.current?.startAnimation?.()}
                  onMouseLeave={() => openRef.current?.stopAnimation?.()}
                >
                  <ExternalLinkIcon ref={openRef} size={15} className="ws-menu-icon" />
                  <span>Open</span>
                </button>
                <button
                  className={`ws-menu-item ${isSavedInLearnLater ? 'ws-item-saved' : ''}`}
                  onClick={handleLearnLaterClick}
                  onMouseEnter={() => bookmarkRef.current?.startAnimation?.()}
                  onMouseLeave={() => bookmarkRef.current?.stopAnimation?.()}
                >
                  <BookmarkIcon ref={bookmarkRef} size={15} color={isSavedInLearnLater ? "#8b5cf6" : "currentColor"} className={`ws-menu-icon ${isSavedInLearnLater ? 'ws-item-saved' : ''}`} />
                  <span>{isSavedInLearnLater ? 'Saved in Learn Later' : 'Learn Later'}</span>
                </button>
                <button
                  className="ws-menu-item"
                  onClick={handleShareClick}
                  onMouseEnter={() => shareRef.current?.startAnimation?.()}
                  onMouseLeave={() => shareRef.current?.stopAnimation?.()}
                >
                  <ShareIcon ref={shareRef} size={15} className="ws-menu-icon" />
                  <span>Share</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {topic.content && <p className="ws-topic-content">{highlightText(topic.content, searchQuery)}</p>}

      {hasImages && (
        <div className="ws-images-section">
          <div className="ws-images-grid">
            {displayImages.map((imageUrl, imgIndex) => (
              <Link key={imgIndex} href={`/resources/${topic.topicId || topic._id}`} className="ws-image-link" target="_blank" rel="noopener noreferrer">
                <div className="ws-image-container">
                  <div className="ws-image-wrapper">
                    <ImageLoader
                      src={imageUrl}
                      alt={`${topic.topic} - Image ${imgIndex + 1}`}
                      className="ws-topic-image"
                      loading="lazy"
                    />
                  </div>
                </div>
              </Link>
            ))}
          </div>
          {validImages.length > 2 && (
            <button
              onClick={toggleImageExpansion}
              className={`ws-view-more-btn ${isExpanding ? 'is-expanding' : ''}`}
              disabled={isExpanding}
              onMouseEnter={() => viewMoreRef.current?.startAnimation?.()}
              onMouseLeave={() => viewMoreRef.current?.stopAnimation?.()}
            >
              {isExpanding ? (
                <span className="ws-mini-spinner" />
              ) : isExpanded ? (
                <>
                  <EyeIcon ref={viewMoreRef} size={15} />
                  <span>Show Less</span>
                  <ChevronDownIcon size={15} className="ws-chevron ws-rotated" />
                </>
              ) : (
                <>
                  <EyeIcon ref={viewMoreRef} size={15} />
                  <span>View More ({validImages.length - 2} more)</span>
                  <ChevronDownIcon size={15} className="ws-chevron" />
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Inline AI suggestions section */}
      {showAiSuggestions && (
        <div className="ws-ai-inline-section">
          <div className="upd-ai-inline-header">
            <div className="upd-ai-inline-title-wrap">
              <SparklesIcon size={14} className="upd-ai-inline-sparkle" />
              <span className="upd-ai-inline-title">AI suggestions on this resource</span>
            </div>
            <span className="upd-ai-inline-count">
              {loadingRecs
                ? "Finding suggestions..."
                : recommendations && recommendations.length > 0
                ? `${recommendations.length} recommended`
                : "No suggestions"}
            </span>
          </div>

          {loadingRecs ? (
            <div className="suv-ai-skeleton-list">
              {[1, 2, 3].map((k) => (
                <div key={k} className="suv-ai-skeleton-card">
                  <div className="suv-ai-skel-line suv-ai-skel-pill" />
                  <div className="suv-ai-skel-line suv-ai-skel-title" />
                  <div className="suv-ai-skel-line suv-ai-skel-meta" />
                </div>
              ))}
            </div>
          ) : recommendations && recommendations.length > 0 ? (
            <div className="suv-ai-cards-list">
              {recommendations.map((item, idx) => {
                const normType = normalizeResourceType(item.resource_type, item.source_file);
                const config = TYPE_CONFIG[normType] || TYPE_CONFIG.resource;
                const Icon = config.icon;
                const isStudyMaterial = normType === "study_material";
                const hasUrl = !!item.resource_url;

                return (
                  <div
                    key={item.resource_id || `rec-${idx}`}
                    className="suv-ai-card"
                    onClick={(e) => handleRecCardClick(e, item)}
                    role="button"
                    tabIndex={0}
                    title="Click to open in new tab"
                    onKeyDown={(e) => e.key === "Enter" && handleRecCardClick(e, item)}
                  >
                    <div className="suv-ai-card-main">
                      <div className="suv-ai-card-meta-top">
                        <span className={`suv-ai-type-pill ${config.badgeClass}`}>
                          <Icon size={12} />
                          <span>{config.label}</span>
                        </span>
                        {item.similarity && (
                          <span className="suv-ai-similarity-badge">
                            {Math.round(item.similarity * 100)}% match
                          </span>
                        )}
                      </div>

                      <div className="suv-ai-card-title">{item.title}</div>

                      {(item.subject_name || item.course_name || item.semester_number) && (
                        <div className="suv-ai-card-details">
                          {item.subject_name && (
                            <span className="suv-ai-card-subject">{item.subject_name}</span>
                          )}
                          {item.semester_number && (
                            <span className="suv-ai-card-sem">Sem {item.semester_number}</span>
                          )}
                          {item.course_name && (
                            <span className="suv-ai-card-course">{item.course_name}</span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="suv-ai-card-actions">
                      {isStudyMaterial && hasUrl ? (
                        <div className="suv-ai-actions-group">
                          <button
                            type="button"
                            className="suv-ai-btn suv-ai-btn--view"
                            onClick={(e) => handleRecViewMaterial(e, item)}
                            title="View in Google Docs viewer"
                          >
                            <EyeIcon size={12} />
                            <span>View</span>
                          </button>
                          <button
                            type="button"
                            className="suv-ai-btn suv-ai-btn--download"
                            onClick={(e) => handleRecDownloadMaterial(e, item)}
                            disabled={downloadingRecId === (item.resource_id || item.resource_url)}
                            title="Download file directly"
                          >
                            <DownloadIcon size={12} />
                            <span>
                              {downloadingRecId === (item.resource_id || item.resource_url)
                                ? "..."
                                : "Download"}
                            </span>
                          </button>
                        </div>
                      ) : (
                        <span className="suv-ai-card-arrow" title="Open in new tab">
                          <ChevronRightIcon size={18} />
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="upd-ai-inline-empty">
              No matching recommendations found for this resource.
            </div>
          )}
        </div>
      )}
    </div>
  );
});

const WorkSearchInterface = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const signInRedirect = searchParams.toString() ? `${pathname}?${searchParams.toString()}` : pathname || "/resources";

  // Restore state from URL params so refresh keeps the search/filter state
  const initialQuery = searchParams.get('q') || '';
  const initialSubjects = useMemo(() => {
    return searchParams.get('subjects')
      ? searchParams.get('subjects').split(',').filter(Boolean)
      : [];
  }, [searchParams]);
  const initialTopics = useMemo(() => {
    return searchParams.get('topics')
      ? searchParams.get('topics').split(',').filter(Boolean)
      : [];
  }, [searchParams]);

  const [searchInput, setSearchInput] = useState(initialQuery);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [searchSubmission, setSearchSubmission] = useState(0);
  const suggestionQuery = searchQuery.trim();
  const [searchResults, setSearchResults] = useState([]);
  const [displayedTopics, setDisplayedTopics] = useState([]);
  const [allTopics, setAllTopics] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [selectedSubjects, setSelectedSubjects] = useState(initialSubjects);
  const [selectedTopics, setSelectedTopics] = useState(initialTopics);
  const [savedTopicIds, setSavedTopicIds] = useState([]);
  const [cachedSavedTopics, setCachedSavedTopics] = useState([]);
  const [showFilterPopup, setShowFilterPopup] = useState(false);
  const [sortOrder, setSortOrder] = useState('latest'); // 'latest' or 'oldest'
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const filterRef = useRef(null);
  const initialLoadedRef = useRef(false);
  const isFirstRender = useRef(true);
  const titleFolderRef = useRef(null);
  const uploadPlusRef = useRef(null);
  const searchInputRef = useRef(null);
  const searchSubmitRef = useRef(null);
  const filterIconRef = useRef(null);
  const searchQueryRef = useRef(searchQuery);
  searchQueryRef.current = searchQuery;

  const ITEMS_PER_LOAD = 10;
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchPage, setSearchPage] = useState(1);
  const [searchTotalPages, setSearchTotalPages] = useState(1);
  const [searchTotal, setSearchTotal] = useState(0); // real total count from API

  // Relevant (AI) results state
  const [relevantResults, setRelevantResults] = useState([]);
  const [relevantPage, setRelevantPage] = useState(1);
  const [relevantTotalPages, setRelevantTotalPages] = useState(1);
  const [relevantTotal, setRelevantTotal] = useState(0);
  const [relevantKeywords, setRelevantKeywords] = useState([]);
  const [isLoadingRelevant, setIsLoadingRelevant] = useState(false);
  const [isLoadingMoreRelevant, setIsLoadingMoreRelevant] = useState(false);
  const [showRelevant, setShowRelevant] = useState(false);

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsLoggedIn(!!(localStorage.getItem('token') || localStorage.getItem('usn')));
    }
    setAuthReady(true);
  }, []);

  // Close filter popup when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (filterRef.current && !filterRef.current.contains(event.target)) {
        setShowFilterPopup(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Load saved topics from localStorage immediately on mount (before server data)
  useEffect(() => {
    const saved = getSavedTopics();
    setSavedTopicIds(saved.map(t => t.topic._id));

    // Convert saved topics to display format for immediate rendering
    const savedForDisplay = saved.map(s => ({
      ...s.topic,
      topic: s.topic.topic,
      content: s.topic.content || '',
      images: s.topic.images || [],
      timestamp: s.topic.timestamp,
      topicId: s.topic._id,
      userName: s.user?.name || 'Unknown',
      usn: s.user?.usn || '',
      profileimg: s.user?.profileimg || '',
      subjectName: s.subject?.subject || 'Unknown Subject',
      userId: s.user?._id || '',
      isCached: true, // Mark as cached for visual indicator
    })).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    setCachedSavedTopics(savedForDisplay);
  }, []);

  useEffect(() => {
    if (initialLoadedRef.current) return;
    initialLoadedRef.current = true;

    if (initialQuery || initialSubjects.length > 0 || initialTopics.length > 0) {
      // Restore search from URL params
      handleSearch(initialQuery, 1, initialSubjects, initialTopics);
    } else {
      fetchResources(1, true, "");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchResources = async (pageToFetch = 1, reset = false, searchParam = "") => {
    // Only show the full-page skeleton when doing an initial/reset load.
    if (reset) setIsLoading(true);
    else setIsLoadingMore(true);
    try {
      const searchVal = searchParam && searchParam.trim() ? encodeURIComponent(searchParam.trim()) : '""';
      let queryStr = `page=${pageToFetch}&size=${ITEMS_PER_LOAD}&search=${searchVal}`;
      if (sortOrder === 'oldest') queryStr += '&sort=oldest';

      const response = await authFetch(`/api/resources?${queryStr}`);
      const data = await response.json();
      if (data && Array.isArray(data.topics)) {
        const newTopics = data.topics.map(topic => ({
          ...topic,
          topicId: topic._id,
          subjectName: topic.subject,
          userName: topic.userName,
          usn: topic.usn,
          profileimg: topic.profileimg,
          userId: topic.userId,
        }));
        if (reset) {
          setAllTopics(newTopics);
          setDisplayedTopics(newTopics);
          setCurrentIndex(newTopics.length);
        } else {
          setAllTopics(prev => {
            const existingIds = new Set(prev.map(t => t.topicId || t._id));
            const unique = newTopics.filter(t => !existingIds.has(t.topicId || t._id));
            return [...prev, ...unique];
          });
          setDisplayedTopics(prev => {
            const existingIds = new Set(prev.map(t => t.topicId || t._id));
            const unique = newTopics.filter(t => !existingIds.has(t.topicId || t._id));
            return [...prev, ...unique];
          });
          setCurrentIndex(prev => prev + newTopics.length);
        }
        setPage(data.page);
        setTotalPages(data.totalPages);
        setHasMore(data.page < data.totalPages);
      }
    } catch (error) {
      console.error('Error fetching resources:', error);
    } finally {
      if (reset) setIsLoading(false);
      else setIsLoadingMore(false);
    }
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setSearchQuery('');
    setSearchResults([]);
    setSearchPage(1);
    setSearchTotalPages(1);
    setSearchTotal(0);
    setShowRelevant(false);
    setRelevantResults([]);
    fetchResources(1, true, "");
    window.history.replaceState({}, '', pathname);
  };

  const handleSearch = async (query, pageNum = 1, subjectsOverride, topicsOverride) => {
    // Use overrides (from URL restore on mount) or current state
    const activeSubjects = subjectsOverride !== undefined ? subjectsOverride : selectedSubjects;
    const activeTopics   = topicsOverride   !== undefined ? topicsOverride   : selectedTopics;

    const targetQuery = query !== undefined ? query : searchInput;
    setSearchQuery(targetQuery);
    setSearchInput(targetQuery);

    if (!targetQuery.trim() && activeSubjects.length === 0 && activeTopics.length === 0) {
      setSearchResults([]);
      setSearchPage(1);
      setSearchTotalPages(1);
      setSearchTotal(0);
      const filteredTopics = getFilteredTopics(allTopics);
      const firstBatch = filteredTopics.slice(0, ITEMS_PER_LOAD);
      setDisplayedTopics(firstBatch);
      setCurrentIndex(ITEMS_PER_LOAD);
      setHasMore(filteredTopics.length > ITEMS_PER_LOAD);
      window.history.replaceState({}, '', pathname);
      return;
    }
    // Page 1 = full skeleton; page > 1 = only button loading state (no skeleton)
    if (pageNum === 1) {
      setIsLoading(true);
      // Reset relevant section whenever the user triggers a fresh search
      setShowRelevant(false);
      setRelevantResults([]);
      setRelevantPage(1);
      setRelevantTotalPages(1);
      setRelevantTotal(0);
      setRelevantKeywords([]);
    } else setIsLoadingMore(true);
    try {
      // Build URL with query, subjects, and topics params
      const searchVal = targetQuery && targetQuery.trim() ? encodeURIComponent(targetQuery.trim()) : '""';
      let queryStr = `page=${pageNum}&size=${ITEMS_PER_LOAD}&search=${searchVal}`;
      if (activeSubjects.length > 0) queryStr += `&subjects=${encodeURIComponent(activeSubjects.join(','))}`;
      if (activeTopics.length > 0) queryStr += `&topics=${encodeURIComponent(activeTopics.join(','))}`;
      if (sortOrder === 'oldest') queryStr += '&sort=oldest';

      const browserUrlParams = new globalThis.URLSearchParams();
      if (targetQuery.trim()) browserUrlParams.set('q', targetQuery);
      if (activeSubjects.length > 0) browserUrlParams.set('subjects', activeSubjects.join(','));
      if (activeTopics.length > 0) browserUrlParams.set('topics', activeTopics.join(','));
      const browserUrl = browserUrlParams.toString() ? `${pathname}?${browserUrlParams.toString()}` : pathname;
      window.history.replaceState({}, '', browserUrl);

      const response = await authFetch(`/api/resources?${queryStr}`);
      const data = await response.json();
      if (data && Array.isArray(data.topics)) {
        const newTopics = data.topics.map(topic => ({
          ...topic,
          topicId: topic._id,
          subjectName: topic.subject,
          userName: topic.userName,
          usn: topic.usn,
          profileimg: topic.profileimg,
          userId: topic.userId,
        }));
        if (pageNum === 1) {
          setSearchResults(newTopics);
          setDisplayedTopics(newTopics);
          setSearchTotal(data.totalResults ?? data.total ?? newTopics.length);
          // Auto-load relevant if normal search returned nothing
          if (newTopics.length === 0 && targetQuery.trim()) {
            fetchRelevant(1, targetQuery);
          }
        } else {
          // Append for subsequent pages (View More)
          setSearchResults(prev => {
            const existingIds = new Set(prev.map(t => t.topicId || t._id));
            const unique = newTopics.filter(t => !existingIds.has(t.topicId || t._id));
            return [...prev, ...unique];
          });
          setDisplayedTopics(prev => {
            const existingIds = new Set(prev.map(t => t.topicId || t._id));
            const unique = newTopics.filter(t => !existingIds.has(t.topicId || t._id));
            return [...prev, ...unique];
          });
        }
        setSearchPage(data.page);
        setSearchTotalPages(data.totalPages);
        setHasMore(data.page < data.totalPages);
      }
    } catch (error) {
      console.error('Error searching:', error);
    } finally {
      if (pageNum === 1) setIsLoading(false);
      else setIsLoadingMore(false);
    }
  };

  const loadMoreTopics = useCallback(() => {
    if (isLoadingMore || !hasMore) return;
    if (searchQuery.trim() || selectedSubjects.length > 0 || selectedTopics.length > 0) {
      handleSearch(searchQuery, searchPage + 1);
    } else {
      fetchResources(page + 1, false, "");
    }
  }, [hasMore, isLoadingMore, page, searchPage, searchQuery, selectedSubjects, selectedTopics]);

  const fetchRelevant = async (pageNum = 1, queryOverride) => {
    const query = queryOverride || searchParams.get('q') || searchQuery;
    if (!query.trim()) return;
    if (pageNum === 1) setIsLoadingRelevant(true);
    else setIsLoadingMoreRelevant(true);
    try {
      const res = await authFetch(`/api/work/relevant?q=${encodeURIComponent(query)}&page=${pageNum}`);
      const data = await res.json();
      if (data && Array.isArray(data.topics)) {
        const mapped = data.topics.map(topic => ({
          ...topic,
          topicId: topic._id,
          subjectName: topic.subject,
          userName: topic.userName,
          usn: topic.usn,
          profileimg: topic.profileimg,
          userId: topic.userId,
        }));
        if (pageNum === 1) {
          setRelevantResults(mapped);
          setRelevantTotal(data.totalResults ?? data.total ?? mapped.length);
          setRelevantKeywords(data.keywords || []);
        } else {
          setRelevantResults(prev => {
            const existingIds = new Set(prev.map(t => t.topicId || t._id));
            const unique = mapped.filter(t => !existingIds.has(t.topicId || t._id));
            return [...prev, ...unique];
          });
        }
        setRelevantPage(data.page);
        setRelevantTotalPages(data.totalPages);
        setShowRelevant(true);
      }
    } catch (err) {
      console.error('Relevant fetch error:', err);
    } finally {
      if (pageNum === 1) setIsLoadingRelevant(false);
      else setIsLoadingMoreRelevant(false);
    }
  };


  const getFilteredTopics = (topics) => {
    let filtered = topics.filter(topic => {
      // Filter by saved if showSavedOnly is enabled
      if (showSavedOnly) {
        const topicId = topic.topicId || topic._id;
        if (!savedTopicIds.includes(topicId)) {
          return false;
        }
      }

      // If no subjects selected, show all
      if (selectedSubjects.length === 0) {
        return true;
      }

      // OR logic for subjects - if topic matches any selected subject
      const subjectMatch = selectedSubjects.includes(topic.subjectName);
      if (!subjectMatch) {
        return false;
      }

      // OR logic for topics - if no topics selected, show all from matched subjects
      if (selectedTopics.length === 0) {
        return true;
      }

      // If topics are selected, topic must match any selected topic
      return selectedTopics.includes(topic.topic);
    });

    // Apply sorting based on sortOrder
    filtered = filtered.sort((a, b) => {
      if (sortOrder === 'oldest') {
        return new Date(a.timestamp) - new Date(b.timestamp);
      }
      return new Date(b.timestamp) - new Date(a.timestamp); // latest by default
    });

    return filtered;
  };

  const handleFilterChange = useCallback((filters) => {
    const newSubjects = filters.subjects || [];
    const newTopics = filters.topics || [];
    setSelectedSubjects(newSubjects);
    setSelectedTopics(newTopics);

    // Immediately sync the URL so deselecting a chip removes it from the address bar
    const urlParams = new globalThis.URLSearchParams();
    const currentQ = searchQueryRef.current;
    if (currentQ && currentQ.trim()) urlParams.set('q', currentQ);
    if (newSubjects.length > 0) urlParams.set('subjects', newSubjects.join(','));
    if (newTopics.length > 0) urlParams.set('topics', newTopics.join(','));
    const newUrl = urlParams.toString() ? `${pathname}?${urlParams.toString()}` : pathname;
    window.history.replaceState({}, '', newUrl);
  }, [pathname]);

  // Apply filters when they change (subject/topic filters trigger search immediately)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    // Skip initial mount so only ONE request fires
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    // If subject or topic filters are applied, trigger search with current query
    if (selectedSubjects.length > 0 || selectedTopics.length > 0) {
      handleSearch(searchQuery, 1);
    } else if (showSavedOnly) {
      // Show saved only - client-side filter
      const filteredTopics = getFilteredTopics(allTopics);
      const initialTopics = filteredTopics.slice(0, ITEMS_PER_LOAD);
      setDisplayedTopics(initialTopics);
      setCurrentIndex(ITEMS_PER_LOAD);
      setHasMore(filteredTopics.length > ITEMS_PER_LOAD);
    } else if (!searchQuery) {
      // No filters and no search query - fetch fresh from backend based on sortOrder
      setPage(1);
      fetchResources(1, true, "");
    }
  }, [selectedSubjects, selectedTopics, sortOrder, showSavedOnly]);

  const downloadTopicAsPDF = useCallback(async (topic, index) => {
    if (!topic.images || topic.images.length === 0) {
      alert('No images available for this topic');
      return;
    }

    try {
      // Show loading state
      const downloadBtn = document.querySelector(`[data-topic-index="${index}"] .ws-download-btn`);
      if (downloadBtn) {
        downloadBtn.disabled = true;
        downloadBtn.innerHTML = '<span>Generating...</span>';
      }

      // Call the API to generate PDF with template
      const response = await authFetch('/api/work/download-pdf', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          topicId: topic._id || topic.topicId,
          user: {
            name: topic.userName,
            usn: topic.usn,
            profileimg: topic.userProfileImg || topic.profileimg || '',
          },
          subject: {
            subject: topic.subjectName,
          },
          topic: {
            topic: topic.topic,
            timestamp: topic.timestamp,
            images: topic.images,
            content: topic.content || '',
          },
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to generate PDF');
      }

      // Get the PDF blob
      const blob = await response.blob();

      // Create download link
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${topic.topic}_${topic.subjectName}_${topic.userName}`.replace(/[^a-zA-Z0-9]/g, '_') + '.pdf';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      // Restore button state
      if (downloadBtn) {
        downloadBtn.disabled = false;
        downloadBtn.innerHTML = '<span>Download</span>';
      }
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Error generating PDF. Please try again.');

      // Restore button state
      const downloadBtn = document.querySelector(`[data-topic-index="${index}"] .ws-download-btn`);
      if (downloadBtn) {
        downloadBtn.disabled = false;
        downloadBtn.innerHTML = '<span>Download</span>';
      }
    }
  }, []);

  const handleShare = useCallback((topic) => {
    const url = `${window.location.origin}/resources/${topic.topicId || topic._id}`;
    const title = `${topic.topic} - ${topic.subjectName}`;
    const text = `Check out "${topic.topic}" uploaded by ${topic.userName} on Learnix`;

    if (navigator.share) {
      navigator.share({ title, text, url }).catch(err => console.log(err));
    } else {
      navigator.clipboard.writeText(`${text}\n${url}`)
        .then(() => alert('Link copied to clipboard!'))
        .catch(() => alert('Failed to copy link'));
    }
  }, []);

  const handleSaveToggle = useCallback((topic) => {
    const topicId = topic.topicId || topic._id;
    setSavedTopicIds(prev => {
      const isSaved = prev.includes(topicId);
      if (isSaved) {
        removeSavedTopic(topicId);
        return prev.filter(id => id !== topicId);
      } else {
        saveTopic(topic);
        return [...prev, topicId];
      }
    });
  }, []);

  const renderTopicCard = useCallback((topic, index) => {
    const topicId = topic.topicId || topic._id;
    const isSaved = savedTopicIds.includes(topicId);

    return (
      <TopicCard
        key={topicId || `${topic.userId || ''}-${topic.subjectName || ''}-${topic.topic || ''}-${index}`}
        topic={topic}
        index={index}
        isSaved={isSaved}
        searchQuery={searchQuery}
        onSaveToggle={handleSaveToggle}
        onShare={handleShare}
        onDownloadAsPDF={downloadTopicAsPDF}
      />
    );
  }, [savedTopicIds, searchQuery, handleSaveToggle, handleShare, downloadTopicAsPDF]);

  const renderTopicsWithAds = useCallback((topics) => {
    const elements = [];
    topics.forEach((topic, index) => {
      elements.push(renderTopicCard(topic, index));
      // After every 2 topics, insert an ad (after index 1, 3, 5, etc.)
      if ((index + 1) % 2 === 0) {
        const adKey = `ad-after-${topic.topicId || topic._id || index}`;
        elements.push(<AdSlot key={adKey} />);
      }
    });
    return elements;
  }, [renderTopicCard]);

  return (
    <div className="ws-container">
      {/* Integrated Header Card (Updates Page Style) */}
      <div className="res-intro-card">
        <div className="res-intro-header">
          <h1
            className="res-intro-title"
            onMouseEnter={() => titleFolderRef.current?.startAnimation?.()}
            onMouseLeave={() => titleFolderRef.current?.stopAnimation?.()}
          >
            <FolderIcon ref={titleFolderRef} size={24} className="res-title-icon" />
            Resources
          </h1>

          <div className="res-intro-actions">
            {isLoggedIn && (
              <Link
                href="/resources/upload"
                className="res-upload-btn"
                title="Upload new resource"
                onMouseEnter={() => uploadPlusRef.current?.startAnimation?.()}
                onMouseLeave={() => uploadPlusRef.current?.stopAnimation?.()}
              >
                <PlusIcon ref={uploadPlusRef} size={16} className="res-upload-btn-icon" />
                <span className="res-upload-btn-text">Upload Resource</span>
              </Link>
            )}
            <ActionOverflowMenu
              label="Resources options"
              actions={[
                { label: showLeaderboard ? 'Hide leaderboard' : 'Leaderboard', Icon: ChartColumnIcon, onClick: () => setShowLeaderboard((value) => !value) },
                { label: 'Report an issue', Icon: TriangleAlertIcon, onClick: () => setShowReportModal(true) },
              ]}
            />
          </div>
        </div>

        {/* Searchbar inside the same card */}
        <form 
          className="res-search-form"
          onSubmit={(e) => {
            e.preventDefault();
            setSearchSubmission((submission) => submission + 1);
            handleSearch(searchInput, 1);
          }}
        >
          <div
            className="res-search-wrap"
            onMouseEnter={() => searchInputRef.current?.startAnimation?.()}
          >
            <SearchIcon ref={searchInputRef} size={18} className="res-search-icon" />
            <input
              type="text"
              placeholder="Search notes, materials, USN, subject, or topic..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="res-search-input"
              aria-label="Search resources"
            />
            {searchInput && (
              <button
                type="button"
                className="res-search-clear-inline"
                onClick={handleClearSearch}
                aria-label="Clear search"
              >
                <XIcon size={14} />
              </button>
            )}
          </div>
          <button 
            type="submit"
            className="res-search-submit-btn"
            disabled={!searchInput.trim()}
            aria-label="Search resources"
            onMouseEnter={() => searchSubmitRef.current?.startAnimation?.()}
            onMouseLeave={() => searchSubmitRef.current?.stopAnimation?.()}
          >
            <SearchIcon ref={searchSubmitRef} size={16} className="res-search-btn-icon" />
            <span className="res-search-btn-text">Search</span>
          </button>
        </form>

        {/* Expandable Leaderboard Below Searchbar */}
        <ResourceLeaderboard 
          isOpen={showLeaderboard} 
          onClose={() => setShowLeaderboard(false)} 
        />
      </div>
      {suggestionQuery && (
        <ResourceSearchSuggestions
          key={searchSubmission}
          query={suggestionQuery}
          excludeCategory="works"
        />
      )}
      {authReady && !isLoggedIn && (
        <SignInNotice
          className="learnix-signin-notice--normal-spacing"
          message="Sign in to access resources and download shared files."
          redirectTo={signInRedirect}
        />
      )}
      <SMFeedbackModal
        open={showReportModal}
        onClose={() => setShowReportModal(false)}
        pageName="resources"
        pageLabel="Resources"
        issueOptions={RESOURCE_REPORT_ISSUES}
        description="Choose the issues you noticed in Resources and add any details that may help us fix them."
      />

      <div className="ws-header">
        <SubjectTopicFilter
          onFilterChange={handleFilterChange}
          initialSubjects={initialSubjects}
          initialTopics={initialTopics}
        />
      </div>

      <div className="ws-content">

        {/* Show cached saved topics immediately while loading */}
        {isLoggedIn && isLoading && cachedSavedTopics.length > 0 && (
          <div className="ws-saved-section">
            <h2 className="ws-section-title ws-saved-title">
              <BookmarkIcon size={18} className="ws-saved-icon" />
              Your Saved Topics
            </h2>
            <div className="ws-topics-grid">
              {cachedSavedTopics.map((topic, index) => renderTopicCard(topic, index))}
            </div>
          </div>
        )}

        {/* Show skeleton loader below cached topics or alone if no cached */}
        {isLoading && <SkeletonLoader />}

        {!searchQuery && selectedSubjects.length === 0 && selectedTopics.length === 0 && !isLoading && (
          <div className="ws-latest-section">
            <div className="ws-section-header">
              <h2 className="ws-section-title">
                {showSavedOnly ? 'Saved Topics' : (sortOrder === 'oldest' ? 'Oldest Topics' : 'Latest Topics')}
              </h2>
              <div className="ws-filter-container" ref={filterRef}>
                <button
                  className={`ws-filter-btn ${(sortOrder !== 'latest' || showSavedOnly) ? 'ws-filter-active' : ''}`}
                  onClick={() => setShowFilterPopup(!showFilterPopup)}
                  title="Filter & Sort"
                  onMouseEnter={() => filterIconRef.current?.startAnimation?.()}
                  onMouseLeave={() => filterIconRef.current?.stopAnimation?.()}
                >
                  <FilterIcon ref={filterIconRef} size={16} />
                </button>
                {showFilterPopup && (
                  <div className="ws-filter-popup">
                    <div className="ws-filter-section">
                      <h4 className="ws-filter-label">Sort by</h4>
                      <button
                        className={`ws-filter-option ${sortOrder === 'latest' ? 'ws-filter-selected' : ''}`}
                        onClick={() => setSortOrder('latest')}
                      >
                        <span>Latest</span>
                        {sortOrder === 'latest' && <FiCheck className="ws-filter-check" />}
                      </button>
                      <button
                        className={`ws-filter-option ${sortOrder === 'oldest' ? 'ws-filter-selected' : ''}`}
                        onClick={() => setSortOrder('oldest')}
                      >
                        <span>Oldest</span>
                        {sortOrder === 'oldest' && <FiCheck className="ws-filter-check" />}
                      </button>
                    </div>
                    <div className="ws-filter-divider"></div>
                    <div className="ws-filter-section">
                      <h4 className="ws-filter-label">Filter</h4>
                      <button
                        className={`ws-filter-option ${showSavedOnly ? 'ws-filter-selected' : ''}`}
                        onClick={() => setShowSavedOnly(!showSavedOnly)}
                      >
                        <span>Saved Only</span>
                        {showSavedOnly && <FiCheck className="ws-filter-check" />}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="ws-topics-grid">{renderTopicsWithAds(displayedTopics)}</div>

            {hasMore && (
              <div className="ws-load-more-section">
                <button
                  onClick={loadMoreTopics}
                  className={`ws-load-more-btn ${isLoadingMore ? 'is-loading' : ''}`}
                  disabled={isLoadingMore}
                >
                  {isLoadingMore ? (
                    <>
                      <span className="ws-spinner" />
                      <span>Loading...</span>
                    </>
                  ) : (
                    <>
                      <span>View More</span>
                      <ChevronDownIcon size={16} className="ws-btn-icon" />
                    </>
                  )}
                </button>
              </div>
            )}

            {!hasMore && displayedTopics.length > 0 && (
              <div className="ws-end-message">🎉 All topics loaded.</div>
            )}
          </div>
        )}

        {(searchQuery || selectedSubjects.length > 0 || selectedTopics.length > 0) && !isLoading && (
          <div className="ws-results-section">
            <h2 className="ws-section-title">Search Results ({searchTotal} found)</h2>
            {searchResults.length > 0 ? (
              <>
                <div className="ws-topics-grid">{renderTopicsWithAds(searchResults)}</div>
                {hasMore && (
                  <div className="ws-load-more-section">
                    <button
                      onClick={() => handleSearch(searchQuery, searchPage + 1)}
                      className={`ws-load-more-btn ${isLoadingMore ? 'is-loading' : ''}`}
                      disabled={isLoadingMore}
                    >
                      {isLoadingMore ? (
                        <>
                          <span className="ws-spinner" />
                          <span>Loading...</span>
                        </>
                      ) : (
                        <>
                          <span>View More</span>
                          <ChevronRightIcon size={16} className="ws-btn-icon" />
                        </>
                      )}
                    </button>
                  </div>
                )}
                {!hasMore && searchResults.length > 0 && (
                  <div className="ws-end-message">✅ All matching results loaded.</div>
                )}

                {/* Show Relevant button — only after all exact results are exhausted */}
                {!hasMore && !showRelevant && (
                  <div className="ws-relevant-trigger">
                    <button
                      className="ws-relevant-btn"
                      onClick={() => fetchRelevant(1)}
                      disabled={isLoadingRelevant}
                    >
                      {isLoadingRelevant ? (
                        <span className="ws-load-more-dots"><span /><span /><span /></span>
                      ) : (
                        <><ZapIcon size={14} className="ws-relevant-btn-icon" /> Show Relevant</>)
                      }
                    </button>
                    <p className="ws-relevant-hint">Find related topics using AI</p>
                  </div>
                )}
              </>
            ) : (
              /* No exact results — show relevant inline (auto-loaded) */
              <div className="ws-relevant-inline">
                {isLoadingRelevant ? (
                  <div className="ws-relevant-inline-loading">
                    <span className="ws-load-more-dots"><span /><span /><span /></span>
                    <p className="ws-relevant-auto-hint">
                      <ZapIcon size={14} className="ws-relevant-auto-hint-icon" /> Finding relevant topics…
                    </p>
                  </div>
                ) : relevantResults.length > 0 ? (
                  <>
                    <div className="ws-relevant-header">
                      <h3 className="ws-relevant-inline-title">
                        <ZapIcon size={16} className="ws-relevant-title-icon" /> Relevant Results
                        <span className="ws-relevant-count">({relevantTotal} found)</span>
                      </h3>
                      {relevantKeywords.length > 0 && (
                        <div className="ws-relevant-keywords">
                          <span className="ws-relevant-keywords-label">Related to:</span>
                          {relevantKeywords.map((kw, i) => (
                            <span key={i} className="ws-relevant-keyword-chip">{kw}</span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="ws-topics-grid">{renderTopicsWithAds(relevantResults)}</div>
                    {relevantPage < relevantTotalPages && (
                      <div className="ws-load-more-section">
                        <button
                          className={`ws-load-more-btn ws-relevant-more-btn ${isLoadingMoreRelevant ? 'is-loading' : ''}`}
                          onClick={() => fetchRelevant(relevantPage + 1)}
                          disabled={isLoadingMoreRelevant}
                        >
                          {isLoadingMoreRelevant ? (
                            <>
                              <span className="ws-spinner" />
                              <span>Loading...</span>
                            </>
                          ) : (
                            <>
                              <span>View More Relevant</span>
                              <ChevronRightIcon size={16} className="ws-btn-icon" />
                            </>
                          )}
                        </button>
                      </div>
                    )}
                    {relevantPage >= relevantTotalPages && (
                      <div className="ws-end-message">✅ All relevant results loaded.</div>
                    )}
                  </>
                ) : showRelevant ? (
                  /* AI ran but found nothing */
                  <div className="ws-no-results">
                    <ZapIcon size={32} className="ws-no-results-icon" />
                    <h3>No relevant results found</h3>
                    <p>The AI could not find related topics for this query</p>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        )}

        {/* ── Relevant section below normal results (only when normal results existed) ── */}
        {showRelevant && searchResults.length > 0 && (
          <div className="ws-relevant-section">
            <div className="ws-relevant-header">
              <h2 className="ws-section-title">
                <ZapIcon size={16} className="ws-relevant-title-icon" />
                Relevant Results
                <span className="ws-relevant-count">({relevantTotal} found)</span>
              </h2>
              {relevantKeywords.length > 0 && (
                <div className="ws-relevant-keywords">
                  <span className="ws-relevant-keywords-label">Related to:</span>
                  {relevantKeywords.map((kw, i) => (
                    <span key={i} className="ws-relevant-keyword-chip">{kw}</span>
                  ))}
                </div>
              )}
            </div>
            {relevantResults.length > 0 ? (
              <>
                <div className="ws-topics-grid">{renderTopicsWithAds(relevantResults)}</div>
                {relevantPage < relevantTotalPages && (
                  <div className="ws-load-more-section">
                    <button
                      className={`ws-load-more-btn ws-relevant-more-btn ${isLoadingMoreRelevant ? 'is-loading' : ''}`}
                      onClick={() => fetchRelevant(relevantPage + 1)}
                      disabled={isLoadingMoreRelevant}
                    >
                      {isLoadingMoreRelevant ? (
                        <>
                          <span className="ws-spinner" />
                          <span>Loading...</span>
                        </>
                      ) : (
                        <>
                          <span>View More Relevant</span>
                          <ChevronRightIcon size={16} className="ws-btn-icon" />
                        </>
                      )}
                    </button>
                  </div>
                )}
                {relevantPage >= relevantTotalPages && (
                  <div className="ws-end-message">✅ All relevant results loaded.</div>
                )}
              </>
            ) : (
              <div className="ws-no-results">
                <ZapIcon size={32} className="ws-no-results-icon" />
                <h3>No relevant results found</h3>
                <p>The AI could not find related topics for this query</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default WorkSearchInterface;
