"use client";
import { useState, useRef, useEffect } from "react";
import { FiSearch, FiX } from "react-icons/fi";
import CatalogResults, { NavbarSearchSkeleton } from "./CatalogResults";
import { authFetch } from "@/lib/clientAuth";
import "./styles/NavbarSearch.css";

export default function NavbarSearch() {
  const [searchTerm, setSearchTerm] = useState("");
  const [submittedTerm, setSubmittedTerm] = useState("");

  // Direct catalog search state
  const [loadingDirect, setLoadingDirect] = useState(false);
  const [directResults, setDirectResults] = useState(null);

  const [error, setError] = useState("");
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);

  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [isMobileInputOpen, setIsMobileInputOpen] = useState(false);

  const inputRef = useRef(null);
  const mobileInputRef = useRef(null);
  const popupInputRef = useRef(null);
  const containerRef = useRef(null);

  const handleSearch = async (queryText) => {
    const cleanQ = (queryText !== undefined ? queryText : searchTerm).trim();
    if (!cleanQ) return;

    setSubmittedTerm(cleanQ);
    setLoadingDirect(true);
    setError("");
    setDirectResults(null);
    setIsPopupOpen(true);
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    try {
      const response = await authFetch(`/api/hero-search?q=${encodeURIComponent(cleanQ)}&from=navbar`, { signal: controller.signal });
      if (!response.ok) throw new Error("Search failed");
      const data = await response.json();
      if (!controller.signal.aborted) setDirectResults(data);
    } catch {
      if (!controller.signal.aborted) setError("Search couldn’t load. Please try again.");
    } finally {
      if (!controller.signal.aborted) setLoadingDirect(false);
    }
  };

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    handleSearch();
  };

  const handleClear = () => {
    setSearchTerm("");
    setSubmittedTerm("");
    setDirectResults(null);
    request.current?.abort();
    setLoadingDirect(false);
    setIsPopupOpen(false);
    setIsMobileInputOpen(false);
  };

  const closePopup = () => {
    setIsPopupOpen(false);
  };

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        closePopup();
        setIsMobileInputOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Auto-focus in-popup search bar when popup opens
  useEffect(() => {
    if (isPopupOpen) {
      const timer = setTimeout(() => {
        popupInputRef.current?.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isPopupOpen]);

  return (
    <div className="lnx-nav-search-root" ref={containerRef}>
      {/* Desktop Search Form (Navbar header) */}
      <form className="lnx-nav-search-form-desktop" onSubmit={handleSubmit}>
        <div className="lnx-nav-search-ai-icon-wrap" title="Search Learnix">
          <FiSearch size={17} aria-hidden="true" />
        </div>
        <input
          ref={inputRef}
          type="text"
          className="lnx-nav-search-input"
          placeholder={"Search notes, question papers, syllabus..."}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          aria-label="Search Learnix"
        />
        {searchTerm && (
          <button
            type="button"
            className="lnx-nav-search-clear-btn"
            onClick={handleClear}
            aria-label="Clear search"
          >
            <FiX size={15} />
          </button>
        )}
        <button
          type="submit"
          className="lnx-nav-search-submit-btn"
          aria-label="Submit search"
          disabled={loadingDirect}
        >
          {loadingDirect ? (
            <span className="lnx-nav-search-spinner" />
          ) : (
            <FiSearch size={13} />
          )}
        </button>
      </form>

      {/* Mobile Search Toggle Icon */}
      <button
        type="button"
        className={`lnx-nav-search-toggle-mobile${isMobileInputOpen ? " lnx-nav-search-toggle-mobile--active" : ""}`}
        onClick={() => {
          setIsMobileInputOpen(!isMobileInputOpen);
          setTimeout(() => mobileInputRef.current?.focus(), 100);
        }}
        aria-label="Open navbar search"
      >
        <FiSearch size={20} />
      </button>

      {/* Mobile Drawer Search Bar */}
      {isMobileInputOpen && (
        <div className="lnx-nav-search-mobile-bar-wrap">
          <form className="lnx-nav-search-form-mobile" onSubmit={handleSubmit}>
            <div className="lnx-nav-search-ai-icon-wrap" title="Search Learnix">
              <FiSearch size={17} aria-hidden="true" />
            </div>
            <input
              ref={mobileInputRef}
              type="text"
              className="lnx-nav-search-input"
              placeholder={"Search notes, question papers, syllabus..."}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Search Learnix"
            />
            {searchTerm && (
              <button
                type="button"
                className="lnx-nav-search-clear-btn"
                onClick={handleClear}
                aria-label="Clear search"
              >
                <FiX size={15} />
              </button>
            )}
            <button
              type="submit"
              className="lnx-nav-search-submit-btn"
              disabled={loadingDirect}
              aria-label="Search"
            >
              {loadingDirect ? (
                <span className="lnx-nav-search-spinner" />
              ) : (
                <FiSearch size={13} />
              )}
            </button>
          </form>
          <button
            type="button"
            className="lnx-nav-search-close-mobile-btn"
            onClick={() => setIsMobileInputOpen(false)}
            aria-label="Close search input"
          >
            <FiX size={18} />
          </button>
        </div>
      )}

      {/* Results Popup Modal */}
      {isPopupOpen && (
        <>
          <div className="lnx-nav-search-backdrop" onClick={closePopup} />
          <div className="lnx-nav-search-popup">
            {/* Popup Header with Title + Close */}
            <div className="lnx-nav-search-popup-header">
              <div className="lnx-nav-search-popup-title">
                Search Results for &ldquo;<span>{submittedTerm}</span>&rdquo;
              </div>
              <button
                type="button"
                className="lnx-nav-search-popup-close"
                onClick={closePopup}
                aria-label="Close search popup"
              >
                <FiX size={18} />
              </button>
            </div>

            {/* In-Popup Search Bar (Search keywords dynamically from inside popup) */}
            <form className="lnx-popup-search-bar" onSubmit={handleSubmit}>
              <FiSearch className="lnx-popup-search-icon" />
              <input
                ref={popupInputRef}
                type="text"
                className="lnx-popup-search-input"
                placeholder="Search Learnix..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                aria-label="Search within popup"
              />
              {searchTerm && (
                <button
                  type="button"
                  className="lnx-popup-search-clear"
                  onClick={() => setSearchTerm("")}
                  aria-label="Clear popup input"
                >
                  <FiX size={16} />
                </button>
              )}
              <button
                type="submit"
                className="lnx-popup-search-submit"
                disabled={loadingDirect}
                aria-label="Search"
              >
                {loadingDirect ? (
                  <span className="lnx-nav-search-spinner" />
                ) : (
                  <FiSearch size={14} />
                )}
              </button>
            </form>

            <div className="lnx-nav-search-popup-body lrf navbar-catalog" aria-busy={loadingDirect}>
              {loadingDirect && <NavbarSearchSkeleton term={submittedTerm} />}
              {error && <div className="lrf-state" role="alert">{error} <button onClick={() => handleSearch(submittedTerm)}>Retry</button></div>}
              {directResults && <CatalogResults navbar results={directResults} searchTerm={submittedTerm} onNavigate={() => {
                closePopup();
                setIsMobileInputOpen(false);
              }} />}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
