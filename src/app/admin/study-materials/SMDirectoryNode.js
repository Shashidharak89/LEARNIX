"use client";

import { authFetch } from "@/lib/clientAuth";
import { reportHref } from "@/lib/content-report.mjs";
import React, { useState, useEffect, useRef } from "react";
import { 
    ChevronRightIcon, 
    ChevronDownIcon, 
    FolderIcon, 
    FolderOpenIcon, 
    FileTextIcon, 
    DownloadIcon, 
    PinIcon,
    EllipsisIcon,
    ShareIcon,
    ExternalLinkIcon,
    BookmarkIcon,
} from "@animateicons/react/lucide";
import { useMaterialsAuthGuard } from "@/app/materials/useMaterialsAuthGuard";
import { checkLearnLaterStatusClient, isItemInLearnLaterStorage, toggleLearnLaterClient } from "@/lib/clientLearnLater";

const hasMatchingDescendant = (node, type, query) => {
    if (!query) return false;
    const term = query.toLowerCase();

    const matchesNode = (n, t) => {
        let name = n.name || "";
        if (t === "semester") name = `Semester ${n.sem}`;
        if (t === "batch") name = `Batch ${n.startyear}-${n.endyear}`;
        if (t === "file") {
            const raw = n.name || n.fileurl.split("/").pop().split("?")[0];
            name = decodeURIComponent(raw);
        }
        return name.toLowerCase().includes(term);
    };

    if (!node.children || node.children.length === 0) return false;

    let nextType = "file";
    if (type === "university") nextType = "college";
    else if (type === "college") nextType = "course";
    else if (type === "course") nextType = "semester";
    else if (type === "semester") nextType = "batch";
    else if (type === "batch") nextType = "subject";

    for (const child of node.children) {
        if (matchesNode(child, nextType)) {
            return true;
        }
        if (hasMatchingDescendant(child, nextType, query)) {
            return true;
        }
    }
    return false;
};

function SMNodeActions({ type, displayName, isPinned, onTogglePin, onOpen, onShare, onReport, onDownload, onToggleLearnLater, isSavedInLearnLater, learnLaterLoading }) {
    const [menuOpen, setMenuOpen] = useState(false);
    const menuRef = useRef(null);
    const moreRef = useRef(null);

    useEffect(() => {
        if (!menuOpen) return undefined;
        const closeOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
        };
        const closeOnEscape = (event) => {
            if (event.key === "Escape") setMenuOpen(false);
        };
        document.addEventListener("mousedown", closeOutside);
        document.addEventListener("keydown", closeOnEscape);
        return () => {
            document.removeEventListener("mousedown", closeOutside);
            document.removeEventListener("keydown", closeOnEscape);
        };
    }, [menuOpen]);

    const handleShare = async (event) => {
        event.stopPropagation();
        setMenuOpen(false);
        await onShare();
    };

    return (
        <div className="sm-node-actions" ref={menuRef} onClick={(event) => event.stopPropagation()}>
            {type !== "file" && (
                <button
                    type="button"
                    className={`sm-tree-pref-btn sm-tree-pin-icon-btn ${isPinned ? "active" : ""}`}
                    onClick={onTogglePin}
                    aria-pressed={isPinned}
                    aria-label={isPinned ? `Unpin ${displayName}` : `Pin ${displayName}`}
                    title={isPinned ? "Unpin folder" : "Pin folder"}
                >
                    <PinIcon size={15} fill={isPinned ? "#f59e0b" : "none"} color={isPinned ? "#f59e0b" : "#9ca3af"} />
                </button>
            )}
            <button
                type="button"
                className="sm-tree-more-btn"
                onClick={() => setMenuOpen((open) => !open)}
                onMouseEnter={() => moreRef.current?.startAnimation?.()}
                onMouseLeave={() => moreRef.current?.stopAnimation?.()}
                aria-label={`More options for ${displayName}`}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                title="More options"
            >
                <EllipsisIcon ref={moreRef} size={19} />
            </button>
            {menuOpen && (
                <div className="sm-tree-node-menu" role="menu">
                    {type === "file" && <button type="button" role="menuitem" onClick={onReport}>Report Content</button>}
                    <button type="button" role="menuitem" onClick={(event) => { event.stopPropagation(); setMenuOpen(false); onOpen(); }}>
                        <ExternalLinkIcon size={15} /> <span>Open</span>
                    </button>
                    <button type="button" role="menuitem" onClick={handleShare}>
                        <ShareIcon size={15} /> <span>Share</span>
                    </button>
                    <button type="button" className={`sm-tree-menu-learn-later ${isSavedInLearnLater ? "sm-tree-menu-learn-later-saved" : ""}`} role="menuitem" onClick={(event) => { event.stopPropagation(); setMenuOpen(false); onToggleLearnLater(event); }} disabled={learnLaterLoading}>
                        <BookmarkIcon size={15} fill={isSavedInLearnLater ? "#8b5cf6" : "none"} color={isSavedInLearnLater ? "#8b5cf6" : "currentColor"} />
                        <span>{isSavedInLearnLater ? "Saved in Learn Later" : "Add to Learn Later"}</span>
                    </button>
                    {type === "file" && (
                        <button type="button" className="sm-tree-menu-download" role="menuitem" onClick={(event) => { event.stopPropagation(); setMenuOpen(false); onDownload(); }}>
                            <DownloadIcon size={15} /> <span>Download</span>
                        </button>
                    )}
                    {type !== "file" && (
                        <button type="button" className="sm-tree-menu-pin" role="menuitem" onClick={(event) => { event.stopPropagation(); setMenuOpen(false); onTogglePin(event); }}>
                            <PinIcon size={15} fill={isPinned ? "#f59e0b" : "none"} color={isPinned ? "#f59e0b" : "#64748b"} />
                            <span>{isPinned ? "Unpin folder" : "Pin to top"}</span>
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}

export default function SMDirectoryNode({ 
    level = 0, 
    type = "university", 
    data, 
    parentParams = {},
    searchActive = false,
    highlightKeyword = "",
    autoExpand = false,
}) {
    const [expanded, setExpanded] = useState(autoExpand);
    const [externalExpanded, setExternalExpanded] = useState(true);
    const [children, setChildren] = useState(data.children || []);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(false);
    const [loadError, setLoadError] = useState("");
    const { requireAuth } = useMaterialsAuthGuard();
    const learnLaterTargetId = String(data._id || "");
    const learnLaterStatusType = "study-material";
    const learnLaterStatusId = type === "file" ? learnLaterTargetId : `directory:${type}:${learnLaterTargetId}`;
    const [isSavedInLearnLater, setIsSavedInLearnLater] = useState(() => isItemInLearnLaterStorage(learnLaterStatusType, learnLaterStatusId));
    const [learnLaterLoading, setLearnLaterLoading] = useState(false);

    const prefId = `${type}_${data._id}`;
    const [isPinned, setIsPinned] = useState(false);

    const folderIconRef = useRef(null);
    const fileIconRef = useRef(null);
    const downloadIconRef = useRef(null);

    const checkPreferenceState = () => {
        if (typeof window !== "undefined") {
            try {
                const list = JSON.parse(localStorage.getItem("sm_user_preferences") || "[]");
                setIsPinned(list.some(p => p.id === prefId));
            } catch (e) {
                setIsPinned(false);
            }
        }
    };

    useEffect(() => {
        checkPreferenceState();
        const handleUpdate = () => checkPreferenceState();
        window.addEventListener("sm_preference_updated", handleUpdate);
        return () => window.removeEventListener("sm_preference_updated", handleUpdate);
    }, [prefId]);

    useEffect(() => {
        if (!learnLaterTargetId) return undefined;
        let mounted = true;
        checkLearnLaterStatusClient([{ type: learnLaterStatusType, targetId: learnLaterStatusId }]).then((result) => {
            if (!mounted || !result) return;
            const saved = result[`${learnLaterStatusType}#${learnLaterStatusId}`] ?? result[`${learnLaterStatusType}:${learnLaterStatusId}`] ?? result[learnLaterStatusId];
            if (typeof saved === "boolean") setIsSavedInLearnLater(saved);
        }).catch(() => {});
        const onUpdate = (event) => {
            const eventTarget = event.detail?.item?.targetId || event.detail?.targetId;
            if (eventTarget === learnLaterStatusId && typeof event.detail?.isSaved === "boolean") setIsSavedInLearnLater(event.detail.isSaved);
        };
        window.addEventListener("learnix:learn-later-updated", onUpdate);
        return () => { mounted = false; window.removeEventListener("learnix:learn-later-updated", onUpdate); };
    }, [learnLaterTargetId, learnLaterStatusId]);

    const handleTogglePreference = (e) => {
        e?.stopPropagation?.();
        if (typeof window !== "undefined") {
            try {
                let list = JSON.parse(localStorage.getItem("sm_user_preferences") || "[]");
                const index = list.findIndex(p => p.id === prefId);
                if (index > -1) {
                    list.splice(index, 1);
                } else {
                    let displayName = data.name;
                    if (type === "semester") displayName = `Semester ${data.sem}`;
                    if (type === "batch") displayName = `Batch ${data.startyear}-${data.endyear}`;
                    
                    let subtitle = type.toUpperCase();
                    if (type === "subject") subtitle = "SUBJECT";

                    const newPref = {
                        id: prefId,
                        type,
                        data,
                        parentParams,
                        title: displayName,
                        subtitle
                    };
                    list.unshift(newPref);
                }
                localStorage.setItem("sm_user_preferences", JSON.stringify(list));
                window.dispatchEvent(new window.Event("sm_preference_updated"));
            } catch (err) {
                console.error("Failed to update preference", err);
            }
        }
    };

    React.useEffect(() => {
        if (searchActive) {
            const exp = hasMatchingDescendant(data, type, highlightKeyword);
            setExpanded(exp);
        } else {
            setExpanded(false);
        }
    }, [searchActive, data, highlightKeyword]);

    React.useEffect(() => {
        if (data.children) {
            setChildren(data.children);
        } else if (!searchActive) {
            setChildren([]);
        }
    }, [data.children, searchActive]);

    const fetchChildren = async (pageNum, append = false) => {
        setLoading(true);
        setLoadError("");
        try {
            let endpoint = "";
            if (type === "university") {
                endpoint = `/api/sm/v1/colleges/by-university?universityId=${data._id}&page=${pageNum}&limit=20`;
            } else if (type === "college") {
                endpoint = `/api/sm/v1/courses/by-college?collegeId=${data._id}&page=${pageNum}&limit=20`;
            } else if (type === "course") {
                endpoint = `/api/sm/v1/semesters/by-course?courseId=${data._id}&page=${pageNum}&limit=20`;
            } else if (type === "semester") {
                endpoint = `/api/sm/v1/batches/by-semester?semesterId=${data._id}&page=${pageNum}&limit=20`;
            } else if (type === "batch") {
                endpoint = `/api/sm/v1/subjects/by-batch?batchId=${data._id}&page=${pageNum}&limit=20`;
            } else if (type === "subject") {
                endpoint = `/api/sm/v1/files/by-subject?subjectId=${data._id}&page=${pageNum}&limit=20`;
            }

            const url = new URL(endpoint, window.location.origin);
            for (const key of ["collegeId", "courseId", "semesterId"]) {
                if (parentParams[key] && !url.searchParams.has(key)) url.searchParams.set(key, parentParams[key]);
            }
            const res = await authFetch(url, { cache: "no-store" });
            const json = await res.json();
            
            if (!res.ok || !json.success) throw new Error(json.error || "Directory request failed");
            if (append) {
                setChildren(prev => [...prev, ...json.data]);
            } else {
                setChildren(json.data);
            }
            setPage(pageNum);
            setTotalPages(json.pagination.totalPages);
        } catch (err) {
            setLoadError("Could not load this folder.");
        }
        setLoading(false);
    };

    const handleToggle = () => {
        const wasExpanded = expanded;
        if (!expanded && children.length === 0) {
            fetchChildren(1);
        }
        setExpanded(!expanded);
    };

    // Auto-expand: fetch children on mount when autoExpand is true
    useEffect(() => {
        if (autoExpand && children.length === 0) {
            fetchChildren(1);
        }
    }, [autoExpand]);

    const handleLoadMore = () => {
        if (page < totalPages) {
            const nextPage = page + 1;
            fetchChildren(nextPage, true);
        }
    };

    const handleShare = async () => {
        const shareParams = { ...parentParams };
        const queryKey = {
            university: "universityId",
            college: "collegeId",
            course: "courseId",
            semester: "semesterId",
            batch: "batchId",
            subject: "subjectId",
            file: "fileId",
        }[type];
        shareParams[queryKey] = data._id;

        const params = new window.URLSearchParams();
        ["universityId", "collegeId", "courseId", "semesterId", "batchId", "subjectId", "fileId"].forEach((key) => {
            if (shareParams[key]) params.set(key.replace(/Id$/, ""), shareParams[key]);
        });
        const url = `${window.location.origin}/materials/share?${params.toString()}`;
        const title = `${displayName} | LEARNIX Study Materials`;

        try {
            if (navigator.share) {
                await navigator.share({ title, text: `Open ${displayName} in LEARNIX Study Materials`, url });
            } else {
                await navigator.clipboard.writeText(url);
                window.alert("Study materials link copied to clipboard.");
            }
        } catch (error) {
            if (error?.name !== "AbortError") {
                try {
                    await navigator.clipboard.writeText(url);
                    window.alert("Study materials link copied to clipboard.");
                } catch {
                    window.prompt("Copy this study materials link", url);
                }
            }
        }
    };

    let nextType = "";
    if (type === "university") nextType = "college";
    if (type === "college") nextType = "course";
    if (type === "course") nextType = "semester";
    if (type === "semester") nextType = "batch";
    if (type === "batch") nextType = "subject";

    const nextParams = { ...parentParams };
    if (type === "university") nextParams.universityId = data._id;
    if (type === "college") nextParams.collegeId = data._id;
    if (type === "course") nextParams.courseId = data._id;
    if (type === "semester") nextParams.semesterId = data._id;
    if (type === "batch") nextParams.batchId = data._id;

    // Display names
    let displayName = data.name;
    if (type === "semester") displayName = `Semester ${data.sem}`;
    if (type === "batch") displayName = `Batch ${data.startyear}-${data.endyear}`;
    if (type === "file") {
        const raw = data.name || data.fileurl.split("/").pop().split("?")[0];
        displayName = decodeURIComponent(raw);
    }

    const handleToggleLearnLater = async (event) => {
        event?.stopPropagation?.();
        if (learnLaterLoading || !learnLaterTargetId) return;
        setLearnLaterLoading(true);
        try {
            const shareParams = { ...parentParams };
            const queryKey = {
                university: "universityId",
                college: "collegeId",
                course: "courseId",
                semester: "semesterId",
                batch: "batchId",
                subject: "subjectId",
                file: "fileId",
            }[type];
            shareParams[queryKey] = data._id;
            const params = new window.URLSearchParams();
            ["universityId", "collegeId", "courseId", "semesterId", "batchId", "subjectId", "fileId"].forEach((key) => {
                if (shareParams[key]) params.set(key.replace(/Id$/, ""), shareParams[key]);
            });
            const locationUrl = `/materials/share?${params.toString()}`;
            const result = await toggleLearnLaterClient({
                type: learnLaterStatusType,
                targetId: learnLaterStatusId,
                title: displayName,
                subtitle: type === "file" ? "Study Material" : `${type[0].toUpperCase()}${type.slice(1)} · Study Materials`,
                description: type === "file" ? `Format: ${data.format || "PDF"} | Type: ${data.type || "material"}` : `Study Materials directory: ${displayName}`,
                url: type === "file" ? `/materials/share?file=${encodeURIComponent(learnLaterTargetId)}` : locationUrl,
                metadata: type === "file"
                    ? { fileurl: data.fileurl, format: data.format, sourceType: data.type }
                    : { directoryType: type, directoryId: learnLaterTargetId, parentParams },
            });
            if (result?.success) setIsSavedInLearnLater(Boolean(result.isSaved));
        } finally {
            setLearnLaterLoading(false);
        }
    };

    const highlightText = (text, keyword) => {
        if (!keyword || !text) return <span>{text}</span>;
        const words = String(keyword).trim().split(/\s+/).filter(Boolean);
        if (words.length === 0) return <span>{text}</span>;
        const escapedWords = words.map(word => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
        const regex = new RegExp(`(${escapedWords.join("|")})`, "gi");
        const matchedWords = new Set(words.map(word => word.toLowerCase()));
        const parts = String(text).split(regex);
        return (
            <span>
                {parts.map((part, i) => 
                    matchedWords.has(part.toLowerCase()) ? (
                        <mark key={i} style={{ background: "#fef08a", color: "#854d0e" }}>
                            {part}
                        </mark>
                    ) : (
                        part
                    )
                )}
            </span>
        );
    };

    const retry = loadError && (
        <div role="alert">{loadError} <button type="button" onClick={() => fetchChildren(children.length ? page + 1 : 1, children.length > 0)}>Retry</button></div>
    );

    // If autoExpand, skip rendering the folder header and show children directly
    if (autoExpand && type !== "file") {
        return (
            <div style={{ marginTop: "4px" }}>
                {retry}
                {loading && children.length === 0 && (
                    <div style={{ padding: "8px", color: "#94a3b8", fontSize: "13px" }}>Loading...</div>
                )}
                {!loading && !loadError && children.length === 0 && (
                    <div style={{ padding: "8px", color: "#94a3b8", fontSize: "13px" }}>No items found.</div>
                )}
                {type === "subject" ? (
                    <>
                        {children.some(child => child.type === "external") && (
                            <div className="sm-tree-ext-group" style={{ marginTop: "10px", marginBottom: "10px" }}>
                                <button
                                    type="button"
                                    onClick={() => setExternalExpanded((expanded) => !expanded)}
                                    className="sm-tree-ext-btn"
                                    aria-expanded={externalExpanded}
                                    style={{
                                        display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px",
                                        width: "100%", border: "1.5px solid #fbbf24", background: "#fffbeb",
                                        borderRadius: "14px", padding: "14px 18px", minHeight: "52px", cursor: "pointer",
                                        color: "#92400e", fontWeight: "600", fontSize: "14px",
                                    }}
                                >
                                    <span style={{ display: "inline-flex", alignItems: "center", gap: "10px" }}>
                                        {externalExpanded ? <FolderOpenIcon size={18} /> : <FolderIcon size={18} />}
                                        <span>External Resources</span>
                                        <span style={{ background: "#fbbf24", color: "#78350f", fontSize: "11px", padding: "4px 10px", borderRadius: "9999px" }}>
                                            {children.filter(child => child.type === "external").length} files
                                        </span>
                                    </span>
                                    {externalExpanded ? <ChevronDownIcon size={16} /> : <ChevronRightIcon size={16} />}
                                </button>
                                {externalExpanded && (
                                    <div className="sm-tree-ext-children" style={{ marginLeft: "12px", marginTop: "6px" }}>
                                        {children.filter(child => child.type === "external").map(child => (
                                            <SMDirectoryNode key={child._id} level={1} type="file" data={child} parentParams={nextParams} searchActive={searchActive} highlightKeyword={highlightKeyword} />
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                        {children.filter(child => child.type !== "external").map(child => (
                            <SMDirectoryNode key={child._id} level={1} type="file" data={child} parentParams={nextParams} searchActive={searchActive} highlightKeyword={highlightKeyword} />
                        ))}
                    </>
                ) : children.map(child => (
                    <SMDirectoryNode
                        key={child._id}
                        level={0}
                        type={nextType || "file"}
                        data={child}
                        parentParams={nextParams}
                        searchActive={searchActive}
                        highlightKeyword={highlightKeyword}
                    />
                ))}
                {page < totalPages && (
                    <button 
                        onClick={handleLoadMore}
                        disabled={loading}
                        style={{
                            marginTop: "10px", background: "none", border: "none",
                            color: "#0ea5e9", fontWeight: "600", cursor: "pointer", fontSize: "13px",
                            textDecoration: "underline"
                        }}
                    >
                        {loading ? "Loading..." : "Load More"}
                    </button>
                )}
            </div>
        );
    }

    return (
        <div className="sm-tree-node" style={{ marginLeft: level > 0 ? undefined : "0", marginTop: "10px" }}>
            {type !== "file" ? (
                <>
                    <div 
                        onClick={handleToggle}
                        onMouseEnter={() => folderIconRef.current?.startAnimation?.()}
                        onMouseLeave={() => folderIconRef.current?.stopAnimation?.()}
                        className="sm-tree-card"
                        style={{ 
                            display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", cursor: "pointer", 
                            padding: "14px 18px", minHeight: "56px", background: expanded ? "#f0f9ff" : "#ffffff", 
                            border: expanded ? "1.5px solid #7dd3fc" : "1px solid #e0f2fe",
                            borderRadius: "14px",
                            transition: "all 0.25s cubic-bezier(0.16, 1, 0.3, 1)",
                            fontWeight: expanded ? "700" : "650", color: "#1e293b",
                            boxShadow: expanded ? "0 4px 16px rgba(14, 165, 233, 0.12)" : "0 2px 6px rgba(15, 23, 42, 0.02)",
                            fontSize: "15px"
                        }}
                    >
                        <div style={{ display: "flex", alignItems: "center", gap: "10px", overflow: "hidden" }}>
                            {expanded ? <ChevronDownIcon size={18} color="#0ea5e9" /> : <ChevronRightIcon size={18} color="#94a3b8" />}
                            {expanded ? (
                                <FolderOpenIcon ref={folderIconRef} size={20} color="#0ea5e9" />
                            ) : (
                                <FolderIcon ref={folderIconRef} size={20} color="#7dd3fc" />
                            )}
                            <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                {highlightText(displayName, highlightKeyword)}
                            </span>
                        </div>

                        <SMNodeActions
                            type={type}
                            displayName={displayName}
                            isPinned={isPinned}
                            onTogglePin={handleTogglePreference}
                            onOpen={handleToggle}
                            onShare={handleShare}
                            onToggleLearnLater={handleToggleLearnLater}
                            isSavedInLearnLater={isSavedInLearnLater}
                            learnLaterLoading={learnLaterLoading}
                        />
                    </div>

                    {expanded && (
                        <div className="sm-tree-children" style={{ marginLeft: level > 0 ? "16px" : "8px", marginTop: "6px" }}>
                            {retry}
                            {loading && page === 1 && (
                                <div style={{ padding: "12px", color: "#64748b", fontSize: "14px" }}>Loading...</div>
                            )}
                            
                            {!loading && !loadError && children.length === 0 && (
                                <div style={{ padding: "12px", color: "#64748b", fontSize: "14px" }}>No items found.</div>
                            )}

                            {type === "subject" ? (
                                <>
                                    {/* ── Unofficial Resources (External Files Group) ── */}
                            {children.some(c => c.type === "external") && (
                                        <div className="sm-tree-ext-group" style={{ marginTop: "10px", marginBottom: "10px" }}>
                                            <button
                                                aria-expanded={externalExpanded}
                                                onClick={() => setExternalExpanded(open => !open)}
                                                className="sm-tree-ext-btn"
                                                style={{
                                                    display: "flex", alignItems: "center", justifyContent: "space-between",
                                                    width: "100%", border: "1.5px solid #fbbf24", background: "#fffbeb",
                                                    borderRadius: "14px", padding: "14px 18px", minHeight: "52px", cursor: "pointer",
                                                    color: "#92400e", fontWeight: "600", fontSize: "14px",
                                                    transition: "all 0.25s cubic-bezier(0.16, 1, 0.3, 1)",
                                                    boxShadow: "0 2px 8px rgba(251, 191, 36, 0.12)"
                                                }}
                                            >
                                                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                                    <FolderIcon size={17} />
                                                    <span style={{ fontSize: "12px", fontWeight: "bold", textTransform: "uppercase", letterSpacing: "0.5px" }}>External Resources</span>
                                                    <span style={{
                                                        background: "#fbbf24", color: "#78350f", fontSize: "11px", fontWeight: "700",
                                                        padding: "4px 10px", borderRadius: "9999px"
                                                    }}>
                                                        {children.filter(c => c.type === "external").length} files
                                                    </span>
                                                </div>
                                                <div style={{ display: "flex", alignItems: "center" }}>
                                                    {externalExpanded ? (
                                                        <ChevronDownIcon size={16} />
                                                    ) : (
                                                        <ChevronRightIcon size={16} />
                                                    )}
                                                </div>
                                            </button>

                                            {externalExpanded && (
                                                <div className="sm-tree-ext-children" style={{ marginLeft: "12px", marginTop: "6px" }}>
                                                    {children.filter(c => c.type === "external").map(child => (
                                                        <SMDirectoryNode
                                                            key={child._id}
                                                            level={level + 2}
                                                            type="file"
                                                            data={child}
                                                            parentParams={nextParams}
                                                            searchActive={searchActive}
                                                            highlightKeyword={highlightKeyword}
                                                        />
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* ── Official (Default) Files ── */}
                                    {children.filter(c => c.type !== "external").map(child => (
                                        <SMDirectoryNode
                                            key={child._id}
                                            level={level + 1}
                                            type="file"
                                            data={child}
                                            parentParams={nextParams}
                                            searchActive={searchActive}
                                            highlightKeyword={highlightKeyword}
                                        />
                                    ))}
                                </>
                            ) : (
                                children.map(child => (
                                    <SMDirectoryNode
                                        key={child._id}
                                        level={level + 1}
                                        type={nextType || "file"}
                                        data={child}
                                        parentParams={nextParams}
                                        searchActive={searchActive}
                                        highlightKeyword={highlightKeyword}
                                    />
                                ))
                            )}

                            {page < totalPages && (
                                <button 
                                    onClick={handleLoadMore}
                                    disabled={loading}
                                    style={{
                                        marginTop: "12px", marginLeft: "16px", background: "#f0f9ff", border: "1px solid #7dd3fc",
                                        color: "#0ea5e9", fontWeight: "600", cursor: "pointer", fontSize: "13px",
                                        padding: "8px 16px", borderRadius: "10px", transition: "all 0.2s ease"
                                    }}
                                >
                                    {loading ? "Loading..." : "Load More"}
                                </button>
                            )}
                        </div>
                    )}
                </>
            ) : (
                <div className="sm-tree-file-item" style={{ marginTop: "8px", marginBottom: "8px", marginLeft: level > 0 ? "16px" : "0" }}>
                    <div 
                        onClick={(e) => {
                            if (!requireAuth(e)) return;
                            const viewUrl = `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(data.fileurl)}`;
                            window.open(viewUrl, "_blank", "noopener,noreferrer");
                        }}
                        className={`sm-tree-file-card ${data.type === "external" ? "is-external" : ""}`}
                        style={{ 
                            display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", 
                            textDecoration: "none", color: "#1e293b", fontWeight: "500", 
                            padding: "14px 18px", minHeight: "54px", background: data.type === "external" ? "#fffbeb" : "#ffffff", borderRadius: "14px",
                            border: data.type === "external" ? "1px solid #fde68a" : "1px solid #e2e8f0", fontSize: "15px", transition: "all 0.25s cubic-bezier(0.16, 1, 0.3, 1)",
                            cursor: "pointer", width: "100%", boxSizing: "border-box",
                            boxShadow: "0 2px 6px rgba(15, 23, 42, 0.02)"
                        }}
                        onMouseOver={(e) => { 
                            e.currentTarget.style.borderColor = data.type === "external" ? "#fbbf24" : "#0ea5e9";
                            e.currentTarget.style.background = data.type === "external" ? "#fef3c7" : "#f0f9ff";
                            e.currentTarget.style.boxShadow = "0 4px 14px rgba(14, 165, 233, 0.12)";
                        }} 
                        onMouseOut={(e) => { 
                            e.currentTarget.style.borderColor = data.type === "external" ? "#fde68a" : "#e2e8f0";
                            e.currentTarget.style.background = data.type === "external" ? "#fffbeb" : "#ffffff";
                            e.currentTarget.style.boxShadow = "0 2px 6px rgba(15, 23, 42, 0.02)";
                        }}
                        onMouseEnter={() => fileIconRef.current?.startAnimation?.()}
                        onMouseLeave={() => fileIconRef.current?.stopAnimation?.()}
                    >
                        <div style={{ display: "flex", alignItems: "center", gap: "10px", overflow: "hidden" }}>
                            <FileTextIcon ref={fileIconRef} size={20} style={{ flexShrink: 0, color: "#0ea5e9" }} /> 
                            <span style={{ 
                                textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap",
                                color: "#334155"
                            }}>
                                {highlightText(displayName, highlightKeyword)}
                            </span>
                            {data.type === "external" && (
                                <span className="sm-tree-external-tag" style={{
                                    fontSize: "11px",
                                    padding: "3px 8px",
                                    background: "#fee2e2",
                                    color: "#b91c1c",
                                    borderRadius: "9999px",
                                    marginLeft: "6px",
                                    border: "1px solid #fecaca",
                                    fontWeight: "600",
                                    textTransform: "capitalize",
                                    flexShrink: 0
                                }}>
                                    {data.type}
                                </span>
                            )}
                        </div>
                        <div className="sm-file-actions">
                        <button
                            type="button"
                            className="sm-tree-file-download-btn"
                            onClick={(e) => {
                                e.stopPropagation();
                                if (!requireAuth(e)) return;
                                window.open(data.fileurl, "_blank", "noopener,noreferrer");
                            }}
                            onMouseEnter={() => downloadIconRef.current?.startAnimation?.()}
                            onMouseLeave={() => downloadIconRef.current?.stopAnimation?.()}
                            title="Download File"
                            style={{
                                display: "inline-flex", alignItems: "center", justifyContent: "center",
                                background: "transparent", border: "none",
                                color: "#2563eb", borderRadius: "10px", width: "34px", height: "34px",
                                cursor: "pointer", transition: "all 0.2s ease", flexShrink: 0
                            }}
                            onMouseOver={(e) => { e.currentTarget.style.background = "#eff6ff"; e.currentTarget.style.color = "#1d4ed8"; }}
                            onMouseOut={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#2563eb"; }}
                        >
                            <DownloadIcon ref={downloadIconRef} size={16} />
                        </button>
                        <SMNodeActions
                            type="file"
                            displayName={displayName}
                            isPinned={false}
                            onToggleLearnLater={handleToggleLearnLater}
                            isSavedInLearnLater={isSavedInLearnLater}
                            learnLaterLoading={learnLaterLoading}
                            onOpen={() => {
                                if (!requireAuth()) return;
                                const viewUrl = `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(data.fileurl)}`;
                                window.open(viewUrl, "_blank", "noopener,noreferrer");
                            }}
                            onShare={handleShare}
                            onReport={() => window.location.assign(reportHref(`/materials/share?file=${encodeURIComponent(data._id)}`))}
                            onDownload={() => {
                                if (!requireAuth()) return;
                                window.open(data.fileurl, "_blank", "noopener,noreferrer");
                            }}
                        />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
