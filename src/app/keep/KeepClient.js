"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  CheckIcon, ChevronDownIcon, DownloadIcon, ExternalLinkIcon,
  EyeIcon, FileIcon, FolderLockIcon, FolderIcon, TriangleAlertIcon,
  LockIcon, PencilIcon, PinIcon, PinOffIcon, PlusIcon, SearchIcon,
  Trash2Icon, XIcon,
} from "@animateicons/react/lucide";
import { authFetch } from "@/lib/clientAuth";
import { uploadFileViaWebSocket } from "@/lib/websocketUploader";
import { KEEP_PAGE_SIZE, keepPageNumber, keepWebUrl, keepYouTubeId } from "@/lib/keepFields";
import MarkdownRenderer from "../components/MarkdownRenderer";
import ExpandableDescription from "../components/ExpandableDescription";
import YouTubeEmbed from "../components/YouTubeEmbed";
import { KeepButton } from "./keepIcons";
import KeepEditor from "./KeepEditor";
import "./keep.css";

const shortcuts = [
  ["N", "Create an item"],
  ["/", "Focus Keep search"],
  ["?", "Show keyboard shortcuts"],
  ["Ctrl / ⌘ + Enter", "Save the item you’re editing"],
  ["Ctrl / ⌘ + Z", "Undo an edit"],
  ["Ctrl / ⌘ + Shift + Z", "Redo an edit (Ctrl + Y also works)"],
  ["Esc", "Close the dialog"],
];
const itemPath = (id) => `/api/keep/${encodeURIComponent(id)}`;
const json = (method, body) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

function ItemContent({ item, full, onDownload, onPreview, busy }) {
  const links = item.links || (item.url ? [item.url] : []);
  const files = item.files || (item.file ? [item.file] : []);

  return (
    <>
      {links.map((rawUrl, index) => {
        const url = keepWebUrl(typeof rawUrl === "string" ? rawUrl : rawUrl.url);
        if (!url) return null;
        const videoId = full && keepYouTubeId(url.href);
        return <div className="keep-link-block" key={`${url.href}-${index}`}>
          {videoId && <YouTubeEmbed key={videoId} ytId={videoId} wrapperClass="keep-video" />}
          <a href={url.href} target="_blank" rel="noreferrer" className="keep-url"><span>{url.href}</span><ExternalLinkIcon size={15} aria-hidden="true" /></a>
        </div>;
      })}
      {files.map((file, index) => <div className="keep-file-block" key={`${file.publicId || file.name}-${index}`}>
        <button type="button" className="keep-file-open" disabled={busy}
          aria-label={`Open ${file.name} in preview`} title={`Open ${file.name}`}
          onClick={() => onPreview(item, index)}>
          <span className="keep-file-icon"><FileIcon size={18} aria-hidden="true" /></span>
          <span className="keep-file-info"><strong title={file.name}>{file.name}</strong><span>{Math.ceil((file.size || 0) / 1024)} KB</span></span>
        </button>
        <KeepButton icon={EyeIcon} className="keep-download" disabled={busy} title="Preview" aria-label={`Preview ${file.name}`} onClick={() => onPreview(item, index)} />
        <KeepButton icon={DownloadIcon} className="keep-download" disabled={busy} title="Download" aria-label={`Download ${file.name}`} onClick={() => onDownload(item, index)} />
      </div>)}
      {item.content && (
        full ? (
          <div className="keep-markdown"><MarkdownRenderer content={item.content} /></div>
        ) : (
          <ExpandableDescription content={item.content} maxHeight={220} className="keep-markdown" />
        )
      )}
    </>
  );
}

export default function KeepClient() {
  const searchRef = useRef(null);
  const searchButtonRef = useRef(null);
  const dialogRef = useRef(null);
  const formRef = useRef(null);
  const pendingActionsRef = useRef(new Set());
  const appendPageRef = useRef(false);
  const [signedIn, setSignedIn] = useState(null);
  const [entry, setEntry] = useState("");
  const [loginPath, setLoginPath] = useState("/keep");
  const [result, setResult] = useState({ items: [], total: 0, pages: 0, page: 1 });
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(KEEP_PAGE_SIZE);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [dialogError, setDialogError] = useState("");
  const [modal, setModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [activeItem, setActiveItem] = useState(null);
  const [pendingActions, setPendingActions] = useState({});
  const [toast, setToast] = useState("");
  const [uploadProgress, setUploadProgress] = useState(null);
  const [previewContent, setPreviewContent] = useState(null);

  const request = useCallback(async (url, init) => {
    const response = await authFetch(url, init);
    init?.signal?.throwIfAborted();
    if (response.status === 401) {
      setSignedIn(false);
      setModal(null);
      setActiveItem(null);
      setResult({ items: [], total: 0, pages: 0, page: 1 });
    }
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || "Could not complete the request. Try again.");
    }
    return response;
  }, []);

  const isPending = (key) => Boolean(pendingActions[key]);

  useEffect(() => {
    function readLocation() {
      const params = new window.URLSearchParams(window.location.search);
      const item = params.get("item");
      setEntry(item || (params.get("new") === "1" ? "new" : ""));
      setLoginPath(window.location.pathname + window.location.search);
      setPage(keepPageNumber(params.get("page")));
      setSize(Math.min(50, keepPageNumber(params.get("size"), KEEP_PAGE_SIZE)));
      const query = (params.get("search") || "").slice(0, 200);
      setSearchInput(query);
      setSearch(query.trim());
    }
    readLocation();
    setSignedIn(Boolean(localStorage.getItem("token")));
    window.addEventListener("popstate", readLocation);
    return () => window.removeEventListener("popstate", readLocation);
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    const path = search ? `/keep?${new window.URLSearchParams({ search })}` : "/keep";
    if (window.location.pathname + window.location.search !== path) {
      window.history.replaceState(window.history.state, "", path);
    }
  }, [search, signedIn]);

  useEffect(() => {
    if (!signedIn) return;
    const controller = new window.AbortController();
    const appendPage = page > 1 && appendPageRef.current;
    if (page === 1) appendPageRef.current = false;
    const params = new window.URLSearchParams({ page, size, search });
    setLoading(true);
    setLoadError("");
    request(`/api/keep?${params}`, { signal: controller.signal })
      .then((response) => response.json())
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult((previous) => appendPage
            ? { ...data, items: [...previous.items, ...data.items.filter((item) => !previous.items.some((loaded) => loaded.itemId === item.itemId))] }
            : data);
          if (appendPage) appendPageRef.current = false;
          if (data.page !== page) setPage(data.page);
        }
      })
      .catch((error) => { if (!controller.signal.aborted) setLoadError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page, size, search, signedIn, revision, request]);

  useEffect(() => {
    if (searchInput.trim() === search) return;
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const openEditor = useCallback((item = null) => {
    setActiveItem(item);
    setDialogError("");
    setModal("editor");
  }, []);

  const openItem = useCallback((item) => {
    setActiveItem(item);
    setDialogError("");
    setModal("view");
  }, []);

  useEffect(() => {
    if (!entry || !signedIn) return;
    const controller = new window.AbortController();
    if (entry === "new") {
      openEditor();
      setEntry("");
    } else {
      request(`${itemPath(entry)}?view=1`, { signal: controller.signal })
        .then((response) => response.json())
        .then(({ item }) => { if (!controller.signal.aborted) openItem(item); })
        .catch((error) => { if (!controller.signal.aborted) setActionError(error.message); })
        .finally(() => { if (!controller.signal.aborted) setEntry(""); });
    }
    return () => controller.abort();
  }, [entry, signedIn, openEditor, openItem, request]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!modal) {
      if (dialog.open) dialog.close();
      return;
    }
    if (!dialog.open) dialog.showModal();
    dialog.querySelector(modal === "editor" ? "#keep-title" : ".keep-dialog-close")?.focus();
  }, [modal, signedIn]);

  useEffect(() => {
    if (!signedIn) return;
    function onKeyDown(event) {
      if (event.defaultPrevented || event.isComposing || event.repeat) return;
      if (modal === "editor" && (event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        if (!pendingActionsRef.current.has("save")) formRef.current?.requestSubmit();
        return;
      }
      if (modal || event.ctrlKey || event.metaKey || event.altKey ||
          document.querySelector("dialog[open], [aria-modal='true']") ||
          event.target.closest?.("input, textarea, select, [contenteditable], [role='textbox']")) return;
      if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        openEditor();
      } else if (event.key === "/") {
        event.preventDefault();
        searchRef.current?.focus();
      } else if (event.key === "?") {
        event.preventDefault();
        setModal("shortcuts");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modal, openEditor, signedIn]);

  function closeDialog() {
    setModal(null);
    setDialogError("");
    setPreviewContent(null);
  }

  async function runAction(key, action, reportError) {
    if (pendingActionsRef.current.has(key)) return;
    pendingActionsRef.current.add(key);
    setPendingActions((current) => ({ ...current, [key]: true }));
    reportError("");
    try {
      await action();
    } catch (error) {
      reportError(error.message);
    } finally {
      pendingActionsRef.current.delete(key);
      setPendingActions((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    }
  }

  function save(draft, uploads) {
    runAction("save", async () => {
      const links = draft.links.map((url) => url.trim()).filter(Boolean).map((url) => {
        const parsed = keepWebUrl(url);
        if (!parsed) throw new Error("Enter a valid HTTP or HTTPS link for each link.");
        return parsed.href;
      });
      const files = [];
      for (const source of draft.files) {
        if (!(source instanceof File)) { files.push(source); continue; }
        let file = uploads.get(source);
        if (!file) {
          const token = localStorage.getItem("token") || "";
          const upload = await uploadFileViaWebSocket(source, {
            token, scope: "keep", folder: "", wsInfoUrl: "/api/updates/upload/ws-info",
            signatureUrl: "/api/keep/upload/signature",
            onProgress: (progress) => setUploadProgress({ filename: source.name, ...progress }),
            onStatus: (statusText) => setUploadProgress((current) => ({ filename: source.name, percent: current?.percent || 0, statusText })),
          });
          file = { name: source.name, size: upload.file.size || source.size, mimeType: source.type || "application/octet-stream", publicId: upload.file.publicId, resourceType: "raw" };
          uploads.set(source, file);
        }
        files.push(file);
      }
      const { title, content } = draft;
      const payload = { title, content, links, files };
      const response = await request(activeItem ? itemPath(activeItem.itemId) : "/api/keep", json(activeItem ? "PATCH" : "POST", payload));
      const { item: savedItem } = await response.json();
      setActiveItem(savedItem);
      if (!activeItem) {
        setSearchInput("");
        setSearch("");
        setPage(1);
        if (!search) setResult((previous) => ({ ...previous, page: 1, items: [savedItem, ...previous.items.filter((item) => item.itemId !== savedItem.itemId)].slice(0, size), total: previous.total + 1, pages: Math.ceil((previous.total + 1) / size) }));
      } else {
        setResult((previous) => ({ ...previous, items: previous.items.map((item) => item.itemId === savedItem.itemId ? savedItem : item) }));
      }
      setToast(activeItem ? "Changes saved" : "Added to Keep");
    }, setDialogError).finally(() => setUploadProgress(null));
  }

  function togglePin(item) {
    runAction(item.itemId, async () => {
      const response = await request(itemPath(item.itemId), json("PATCH", { pinned: !item.pinned }));
      const { item: updatedItem } = await response.json();
      setResult((previous) => ({ ...previous, items: previous.items.map((entry) => entry.itemId === item.itemId ? updatedItem : entry)
        .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt)) }));
      setToast(item.pinned ? "Unpinned" : "Pinned to top");
    }, setActionError);
  }

  function remove(item) {
    setDeleteTarget(item);
  }

  function confirmRemove() {
    if (!deleteTarget) return;
    const item = deleteTarget;
    setDeleteTarget(null);
    runAction(item.itemId, async () => {
      await request(itemPath(item.itemId), { method: "DELETE" });
      const nextPageCount = Math.ceil(Math.max(0, total - 1) / size);
      setPage((current) => Math.max(1, Math.min(current, nextPageCount || 1)));
      setResult((previous) => {
        const total = Math.max(0, previous.total - 1);
        return { ...previous, items: previous.items.filter((entry) => entry.itemId !== item.itemId), total, pages: Math.ceil(total / size), page: Math.max(1, Math.min(previous.page, Math.ceil(total / size) || 1)) };
      });
      setToast("Item deleted");
    }, setActionError);
  }

  function download(item, index = item.fileIndex ?? 0) {
    const file = item.fileIndex != null ? item.file : (item.files || (item.file ? [item.file] : []))[index];
    runAction(item.itemId, async () => {
      const response = await request(`${itemPath(item.itemId)}?file=${index}`);
      const objectUrl = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = file?.name || "saved-file";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    }, modal === "view" ? setDialogError : setActionError);
  }

  function preview(item, index = 0) {
    const file = (item.files || (item.file ? [item.file] : []))[index];
    const fileItem = { ...item, file, fileIndex: index };
    const filename = file?.name || "";
    const isImage = /\.(jpe?g|png|gif|webp|svg|bmp|ico|avif|heic|heif|tiff?)$/i.test(filename) || /^image\//i.test(file?.mimeType || "");
    const isArchive = /\.(zip|rar|7z|tar|gz)$/i.test(filename);

    if (!isImage) {
      if (pendingActionsRef.current.has(item.itemId)) return;
      const viewerWindow = window.open("about:blank", "_blank");
      if (!viewerWindow) {
        setActionError("Allow pop-ups to open this file in the document viewer.");
        return;
      }
      viewerWindow.opener = null;
      runAction(item.itemId, async () => {
        try {
          const response = await request(`${itemPath(item.itemId)}?file=${index}&signed=1`);
          const { url } = await response.json();
          const destination = isArchive ? url : `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(url)}`;
          viewerWindow.location.replace(destination);
        } catch (error) {
          viewerWindow.close();
          throw error;
        }
      }, setActionError);
      return;
    }

    runAction(item.itemId, async () => {
      const response = await request(`${itemPath(item.itemId)}?preview=1&file=${index}`);
      const blob = await response.blob();
      const mimeType = file?.mimeType || "application/octet-stream";
      const imageMimeByExtension = {
        jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp",
        svg: "image/svg+xml", bmp: "image/bmp", ico: "image/x-icon", avif: "image/avif", tif: "image/tiff", tiff: "image/tiff",
      };
      const extension = filename.split(".").pop()?.toLowerCase();
      const imageMime = mimeType.startsWith("image/") ? mimeType : imageMimeByExtension[extension] || "image/jpeg";
      const imageUrl = window.URL.createObjectURL(new window.Blob([blob], { type: imageMime }));
      setPreviewContent({ kind: "image", url: imageUrl });
      setActiveItem(fileItem);
      setDialogError("");
      setModal("preview");
    }, setActionError);
  }

  useEffect(() => () => {
    if (previewContent?.url) URL.revokeObjectURL(previewContent.url);
  }, [previewContent]);

  if (signedIn === null) return <main className="keep-shell"><div className="keep-loading" role="status" aria-label="Loading Keep" /></main>;
  if (!signedIn) return (
    <main className="keep-shell">
      <section className="keep-auth-card">
        <span className="keep-lock-icon"><LockIcon aria-hidden="true" /></span>
        <h1>Keep</h1>
        <p>Sign in to access your private notes, links, and files.</p>
        <Link href={`/login?redirect=${encodeURIComponent(loginPath)}`} className="keep-primary-btn">Sign in to Keep</Link>
      </section>
    </main>
  );

  const { items, total, pages } = result;
  const filtered = Boolean(search);
  return (
    <main className="keep-shell">
      {toast && <div className="keep-toast" role="status"><CheckIcon size={17} aria-hidden="true" />{toast}</div>}
      <header className="keep-heading">
        <div className="keep-intro-header">
          <h1><FolderLockIcon size={24} className="keep-title-icon" aria-hidden="true" />Keep</h1>
          <div className="keep-heading-actions">
            <KeepButton icon={PlusIcon} className="keep-action-btn keep-action-btn-primary" onClick={() => openEditor()} aria-keyshortcuts="N" aria-label="New item">
              <span className="keep-action-text">New item</span>
            </KeepButton>
          </div>
        </div>
        <form className="keep-search-form" role="search" onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setSearch(searchInput.trim());
        }}>
          <div className="keep-search-wrap">
            <SearchIcon className="keep-search-icon" size={16} aria-hidden="true" />
            <input ref={searchRef} type="text" value={searchInput} maxLength={200}
              onChange={(event) => setSearchInput(event.target.value)} placeholder="Search your Keep..."
              aria-label="Search your Keep" aria-keyshortcuts="/" />
            {searchInput && <button type="button" className="keep-search-clear" onClick={() => {
              setSearchInput(""); setSearch(""); setPage(1); searchRef.current?.focus();
            }} aria-label="Clear search"><XIcon size={14} /></button>}
          </div>
          <button type="submit" className="keep-search-submit" disabled={!searchInput.trim()}
            onMouseEnter={() => searchButtonRef.current?.startAnimation?.()}
            onMouseLeave={() => searchButtonRef.current?.stopAnimation?.()}>
            <SearchIcon ref={searchButtonRef} className="keep-search-submit-icon" size={16} aria-hidden="true" />
            <span className="keep-search-submit-text">Search</span>
          </button>
        </form>
      </header>

      <div className="keep-library-heading">
        <h2>{search ? "Search results" : "Your collection"}</h2>
        {!loading && !loadError && <span>{total} {total === 1 ? "item" : "items"}</span>}
      </div>
      {actionError && <p className="keep-inline-error" role="alert">{actionError}</p>}
      {loadError && !items.length ? (
        <section className="keep-empty">
          <h2>Your collection couldn’t load</h2>
          <p role="alert">{loadError}</p>
          <button type="button" className="keep-secondary-btn" onClick={() => setRevision((value) => value + 1)}>Try again</button>
        </section>
      ) : loading && !items.length ? (
        <div className="keep-loading" role="status" aria-label="Loading Keep" />
      ) : items.length ? (
        <>
          {loadError && <div className="keep-load-more-error" role="alert">Couldn’t load more items. <button type="button" onClick={() => setRevision((value) => value + 1)}>Try again</button></div>}
          <section className="keep-grid" aria-label="Saved items" aria-busy={loading && !appendPageRef.current}>
            {items.map((item) => {
              return (
                <article className="keep-card" key={item.itemId}>
                  <div className="keep-card-title-row">
                    <h2><button type="button" className="keep-item-title" onClick={() => openItem(item)}>{item.title}</button></h2>
                    <div className="keep-card-actions">
                      <KeepButton icon={item.pinned ? PinOffIcon : PinIcon} title={item.pinned ? "Unpin" : "Pin to top"}
                        aria-label={item.pinned ? `Unpin ${item.title}` : `Pin ${item.title} to top`}
                        className={item.pinned ? "is-pinned" : ""} disabled={isPending(item.itemId)} onClick={() => togglePin(item)} />
                      <KeepButton icon={PencilIcon} title="Edit" aria-label={`Edit ${item.title}`}
                        disabled={isPending(item.itemId)} onClick={() => openEditor(item)} />
                      <KeepButton icon={Trash2Icon} title="Delete" aria-label={`Delete ${item.title}`}
                        disabled={isPending(item.itemId)} onClick={() => remove(item)} />
                    </div>
                  </div>
                  <ItemContent item={item} onDownload={download} onPreview={preview} busy={isPending(item.itemId)} />
                  <footer className="keep-card-footer">
                    <time dateTime={item.updatedAt || item.createdAt}>
                      {new Date(item.updatedAt || item.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                    </time>
                    {item.pinned && <span className="keep-pin-label"><PinIcon size={13} aria-hidden="true" /> Pinned</span>}
                  </footer>
                </article>
              );
            })}
          </section>
          <div className="keep-pagination">
            <span role="status">Showing {items.length} of {total} {total === 1 ? "item" : "items"}</span>
          </div>
          {result.page < pages && <div className="keep-load-more-container">
            <button type="button" className="keep-load-more-btn" disabled={loading} onClick={() => {
              appendPageRef.current = true;
              setPage(result.page + 1);
            }}>
              {loading ? <><span className="keep-load-spinner" aria-hidden="true" />Loading…</> : <>View More <ChevronDownIcon size={17} aria-hidden="true" /></>}
            </button>
          </div>}
        </>
      ) : (
        <section className="keep-empty">
          <span><FolderIcon aria-hidden="true" /></span>
          <h2>{filtered ? "No matching items" : "Save your first item"}</h2>
          <p>{filtered ? "Try a different search or filter." : "Save a note, link, or file to find it here later."}</p>
          {filtered ? (
            <button type="button" className="keep-secondary-btn" onClick={() => {
              setSearchInput(""); setSearch(""); setPage(1);
            }}>Clear filters</button>
          ) : (
            <div className="keep-quick-add">
              <KeepButton icon={PlusIcon} className="keep-quick-tile keep-quick-text" onClick={() => openEditor()}>Create a Keep item</KeepButton>
            </div>
          )}
        </section>
      )}

      <dialog ref={dialogRef} className={`keep-modal${modal === "view" ? " keep-modal-view" : ""}${modal === "editor" ? " keep-modal-editor" : ""}`}
        aria-labelledby="keep-dialog-title" onCancel={(event) => { event.preventDefault(); }}>
        {modal && (
          <>
            <header className="keep-modal-header">
              <h2 id="keep-dialog-title">
                {modal === "shortcuts" ? "Keyboard shortcuts" : modal === "preview" ? `Preview · ${activeItem?.file?.name || "File"}` : modal === "view" ? activeItem?.title : activeItem ? "Edit item" : "New item"}
              </h2>
              <KeepButton icon={XIcon} className="keep-dialog-close" onClick={closeDialog} aria-label="Close dialog" />
            </header>
            {modal === "shortcuts" && (
              <dl className="keep-shortcuts">{shortcuts.map(([key, description]) => (
                <div key={key}><dt><kbd>{key}</kbd></dt><dd>{description}</dd></div>
              ))}</dl>
            )}
            {modal === "view" && activeItem && (
              <>
                <ItemContent item={activeItem} full onDownload={download} onPreview={preview} busy={isPending(activeItem.itemId)} />
                {dialogError && <p className="keep-form-error" role="alert">{dialogError}</p>}
                <footer className="keep-editor-footer">
                  <KeepButton icon={PencilIcon} className="keep-secondary-btn" onClick={() => openEditor(activeItem)} disabled={isPending(activeItem.itemId)}>Edit item</KeepButton>
                </footer>
              </>
            )}
            {modal === "preview" && activeItem && (
              <div className="keep-file-preview">
                {previewContent?.kind === "image" && <Image src={previewContent.url} alt={activeItem.file?.name || "Saved file preview"}
                  width={1200} height={800} unoptimized />}
                {previewContent?.kind === "pdf" && <iframe src={previewContent.url} title={`Preview ${activeItem.file?.name || "PDF"}`} />}
                {previewContent?.kind === "text" && <pre>{previewContent.text}</pre>}
                {previewContent?.kind === "unsupported" && <p>This file type can’t be previewed here. You can download it instead.</p>}
                {!previewContent && <div className="keep-loading" role="status" aria-label="Loading preview" />}
                {dialogError && <p className="keep-form-error" role="alert">{dialogError}</p>}
                <footer className="keep-editor-footer">
                  <KeepButton icon={DownloadIcon} className="keep-secondary-btn" onClick={() => download(activeItem)} disabled={isPending(activeItem.itemId)}>Download file</KeepButton>
                </footer>
              </div>
            )}
            {modal === "editor" && (
              <KeepEditor activeItem={activeItem} formRef={formRef} busy={isPending("save")}
                dialogError={dialogError} setDialogError={setDialogError} onSave={save} uploadProgress={uploadProgress}
              />
            )}
          </>
        )}
      </dialog>
      {deleteTarget && (
        <div className="keep-delete-overlay" onClick={() => !isPending(deleteTarget.itemId) && setDeleteTarget(null)}>
          <section className="keep-delete-modal" role="alertdialog" aria-modal="true" aria-labelledby="keep-delete-title" aria-describedby="keep-delete-description" onClick={(event) => event.stopPropagation()}>
            <header className="keep-delete-header">
              <div className="keep-delete-heading">
                <span className="keep-delete-icon"><TriangleAlertIcon size={21} aria-hidden="true" /></span>
                <h2 id="keep-delete-title">Delete Keep item</h2>
              </div>
              <KeepButton icon={XIcon} className="keep-delete-close" onClick={() => setDeleteTarget(null)} aria-label="Close delete dialog" disabled={isPending(deleteTarget.itemId)} />
            </header>
            <div className="keep-delete-body">
              <p id="keep-delete-description">Are you sure you want to delete <strong>“{deleteTarget.title}”</strong>?</p>
              <p className="keep-delete-note">This action cannot be undone.</p>
            </div>
            <footer className="keep-delete-actions">
              <button type="button" className="keep-delete-cancel" onClick={() => setDeleteTarget(null)} disabled={isPending(deleteTarget.itemId)}><XIcon size={16} aria-hidden="true" />Cancel</button>
              <button type="button" className="keep-delete-confirm" onClick={confirmRemove} disabled={isPending(deleteTarget.itemId)}><Trash2Icon size={16} aria-hidden="true" />{isPending(deleteTarget.itemId) ? "Deleting…" : "Delete"}</button>
            </footer>
          </section>
        </div>
      )}
    </main>
  );
}
