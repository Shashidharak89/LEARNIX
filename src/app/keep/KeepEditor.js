"use client";

import { useReducer, useRef, useState } from "react";
import { Columns3, Redo2, Rows3, Trash2, Undo2 } from "lucide-react";
import { BoldIcon, ExternalLinkIcon, FileIcon, FileSpreadsheetIcon, HeadingIcon, ImageIcon, LinkIcon } from "@animateicons/react/lucide";
import { KEEP_CONTENT_LIMIT, KEEP_FILE_LIMIT, keepContentError } from "@/lib/keepFields";
import MarkdownRenderer from "../components/MarkdownRenderer";
import { KeepButton } from "./keepIcons";
import { editDraft, initialDraft } from "./keepDraft";

const markdownTools = [
  { label: "Heading", icon: HeadingIcon, before: "\n\n## ", fallback: "Heading" },
  { label: "Bold", icon: BoldIcon, before: "**", after: "**", fallback: "text" },
  { label: "Add link", icon: LinkIcon, before: "[", after: "](https://example.com)", fallback: "Link text" },
  { label: "Add image URL", icon: ImageIcon, before: "![Image description](", after: ")", fallback: "https://example.com/image.png" },
  { label: "Add table", icon: FileSpreadsheetIcon, snippet: "\n\n| Column 1 | Column 2 |\n| --- | --- |\n| Value | Value |\n\n" },
  { label: "Add YouTube link", icon: ExternalLinkIcon, before: "[Watch on YouTube](", after: ")", fallback: "https://www.youtube.com/watch?v=" },
];

function htmlToMarkdown(root) {
  if (!root) return "";

  const render = (node) => {
    if (node.nodeType === 3) return node.nodeValue || "";
    if (node.nodeType !== 1) return "";
    const tag = node.tagName.toLowerCase();
    const children = Array.from(node.childNodes).map(render).join("");
    if (tag === "br") return "\n";
    if (tag === "strong" || tag === "b") return `**${children}**`;
    if (tag === "em" || tag === "i") return `*${children}*`;
    if (tag === "del" || tag === "s" || tag === "strike") return `~~${children}~~`;
    if (/^h[1-6]$/.test(tag)) return `${"#".repeat(Number(tag[1]))} ${children.trim()}\n\n`;
    if (tag === "p") return `${children.trim()}\n\n`;
    if (tag === "a") {
      const href = node.getAttribute("href") || "";
      return href ? `[${children.trim() || href}](${href})` : children;
    }
    if (tag === "img") {
      const src = node.getAttribute("src") || "";
      return src ? `![${node.getAttribute("alt") || "Image"}](${src})` : "";
    }
    if (tag === "pre") {
      const code = node.querySelector("code");
      return `\n\n\`\`\`\n${(code?.textContent || node.textContent || "").replace(/\n+$/, "")}\n\`\`\`\n\n`;
    }
    if (tag === "code") return `\`${children}\``;
    if (tag === "blockquote") return `${children.trim().split("\n").map((line) => `> ${line}`).join("\n")}\n\n`;
    if (tag === "ul" || tag === "ol") {
      const items = Array.from(node.children).filter((child) => child.tagName?.toLowerCase() === "li");
      return `${items.map((item, index) => `${tag === "ol" ? `${index + 1}.` : "-"} ${Array.from(item.childNodes).map(render).join("").trim()}`).join("\n")}\n\n`;
    }
    if (tag === "table") {
      const rows = Array.from(node.querySelectorAll("tr")).map((row) => Array.from(row.children)
        .filter((cell) => ["th", "td"].includes(cell.tagName.toLowerCase()))
        .map((cell) => Array.from(cell.childNodes).map(render).join("").replace(/\|/g, "\\|").trim()));
      if (!rows.length) return "";
      const line = (cells) => `| ${cells.join(" | ")} |`;
      const header = rows[0];
      return `\n\n${line(header)}\n${line(header.map(() => "---"))}${rows.slice(1).map((row) => `\n${line(row)}`).join("")}\n\n`;
    }
    if (tag === "hr") return "\n\n---\n\n";
    if (tag === "div" || tag === "section") {
      const codeBlock = node.classList.contains("code-block-container") ? node.querySelector("pre") : null;
      if (codeBlock) return render(codeBlock);
      return `${children}\n\n`;
    }
    return children;
  };

  return Array.from(root.childNodes).map(render).join("")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export default function KeepEditor({ activeItem, kind, formRef, busy, dialogError, setDialogError, onSave, uploadProgress }) {
  const [history, dispatch] = useReducer(editDraft, { item: activeItem, kind }, initialDraft);
  const draft = history.present;
  const [preview, setPreview] = useState(true);
  const [richContent, setRichContent] = useState(() => draft.content);
  const textareaRef = useRef(null);
  const previewRef = useRef(null);
  const activeTableRef = useRef(null);
  const fileInputRef = useRef(null);
  const uploads = useRef(new WeakMap());
  const [tableSelected, setTableSelected] = useState(false);
  const validation = keepContentError({
    ...draft,
    content: preview ? richContent : draft.content,
    links: draft.links,
    files: draft.files,
  });

  function setField(field, value) {
    setDialogError("");
    if (field === "content") setRichContent(value);
    dispatch({ type: "change", field, value });
  }

  function applyHistory(actionType) {
    if (actionType === "undo" && history.past.length) setRichContent(history.past.at(-1).content);
    if (actionType === "redo" && history.future.length) setRichContent(history.future[0].content);
    dispatch({ type: actionType });
  }

  function handleHistoryKey(event) {
    if ((!event.ctrlKey && !event.metaKey) || event.altKey || event.nativeEvent.isComposing || busy) return;
    const key = event.key.toLowerCase();
    if (key !== "z" && key !== "y") return;
    if (preview && previewRef.current?.contains(event.target)) return;
    event.preventDefault();
    applyHistory(key === "y" || event.shiftKey ? "redo" : "undo");
  }

  function submit(event) {
    event.preventDefault();
    const nextDraft = preview && previewRef.current
      ? { ...draft, content: htmlToMarkdown(previewRef.current) }
      : draft;
    const nextValidation = keepContentError(nextDraft);
    if (nextValidation) {
      setDialogError(nextValidation);
      return;
    }
    onSave(nextDraft, uploads.current);
  }

  function commitRichDraft() {
    if (!previewRef.current) return;
    const content = htmlToMarkdown(previewRef.current);
    if (content !== draft.content) setField("content", content);
  }

  function applyPreviewTool(tool) {
    const editor = previewRef.current;
    if (!editor) return;
    editor.focus();
    const selection = window.getSelection();
    const selectedText = selection?.toString() || "";
    const safe = (value) => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
    const insert = (html) => document.execCommand("insertHTML", false, html);

    switch (tool.label) {
      case "Heading":
        document.execCommand("formatBlock", false, "h2");
        break;
      case "Bold":
        document.execCommand("bold");
        break;
      case "Add link":
        if (selectedText) document.execCommand("createLink", false, "https://example.com");
        else insert('<a href="https://example.com">Link text</a>');
        break;
      case "Add image URL":
        insert('<img src="https://example.com/image.png" alt="Image description" />');
        break;
      case "Add table":
        insert("<table><thead><tr><th>Column 1</th><th>Column 2</th></tr></thead><tbody><tr><td>Value</td><td>Value</td></tr></tbody></table><p><br /></p>");
        break;
      case "Add YouTube link":
        insert(`<a href="https://www.youtube.com/watch?v=">${safe(selectedText || "Watch on YouTube")}</a>`);
        break;
      default:
        break;
    }
    if (tool.label === "Add table") {
      const tables = editor.querySelectorAll("table");
      activeTableRef.current = tables[tables.length - 1] || null;
      activeTableRef.current?.classList.add("keep-table-is-active");
      setTableSelected(Boolean(activeTableRef.current));
    }
    setRichContent(htmlToMarkdown(editor));
    setDialogError("");
  }

  function getActiveTable() {
    const editor = previewRef.current;
    const table = activeTableRef.current;
    if (editor && table && editor.contains(table)) return table;
    const selection = window.getSelection();
    const node = selection?.anchorNode;
    const element = node?.nodeType === 1 ? node : node?.parentElement;
    const selected = element?.closest("table");
    return editor?.contains(selected) ? selected : null;
  }

  function getActiveCell(table) {
    const selection = window.getSelection();
    const node = selection?.anchorNode;
    const element = node?.nodeType === 1 ? node : node?.parentElement;
    const cell = element?.closest("td, th");
    return cell && table.contains(cell) ? cell : null;
  }

  function updateTable(action) {
    const table = getActiveTable();
    if (!table || busy) return;
    const cell = getActiveCell(table);
    const row = cell?.parentElement;
    const rowIndex = row ? Array.from(table.rows).indexOf(row) : Math.max(0, table.rows.length - 1);
    const columnIndex = cell ? cell.cellIndex : Math.max(0, (table.rows[0]?.cells.length || 1) - 1);

    if (action === "add-row") {
      const body = table.tBodies[0] || table.createTBody();
      const newRow = body.insertRow(row?.parentElement === body ? Array.from(body.rows).indexOf(row) + 1 : -1);
      const columnCount = Math.max(1, ...Array.from(table.rows).map((tableRow) => tableRow.cells.length));
      for (let index = 0; index < columnCount; index += 1) {
        const newCell = newRow.insertCell();
        newCell.textContent = "Value";
      }
    } else if (action === "remove-row") {
      if (table.rows.length <= 1) return;
      table.deleteRow(rowIndex);
    } else if (action === "add-column") {
      const insertIndex = columnIndex + 1;
      Array.from(table.rows).forEach((tableRow, index) => {
        const newCell = document.createElement(index === 0 ? "th" : "td");
        newCell.textContent = index === 0 ? "Column" : "Value";
        tableRow.insertBefore(newCell, tableRow.cells[insertIndex] || null);
      });
    } else if (action === "remove-column") {
      const columnCount = Math.max(0, ...Array.from(table.rows).map((tableRow) => tableRow.cells.length));
      if (columnCount <= 1) return;
      Array.from(table.rows).forEach((tableRow) => tableRow.cells[columnIndex]?.remove());
    } else if (action === "remove-table") {
      (table.closest(".markdown-table-wrapper") || table).remove();
      activeTableRef.current = null;
      setTableSelected(false);
    }

    if (action !== "remove-table") {
      activeTableRef.current = table;
      setTableSelected(true);
    }
    setRichContent(htmlToMarkdown(previewRef.current));
    setDialogError("");
  }

  function selectFile(file) {
    if (!file || busy) return;
    if (file.size === 0) {
      setDialogError("Choose a file that isn’t empty.");
      return;
    }
    if (file.size > KEEP_FILE_LIMIT) {
      setDialogError("Choose a file that is 20 MB or smaller.");
      return;
    }
    setDialogError("");
    setField("files", [...draft.files, file]);
  }

  function insertMarkdown({ before = "", after = "", fallback = "", snippet }) {
    const field = textareaRef.current;
    if (!field) return;
    const { selectionStart: start, selectionEnd: end } = field;
    const selected = draft.content.slice(start, end) || fallback;
    const text = snippet || before + selected + after;
    const content = draft.content.slice(0, start) + text + draft.content.slice(end);
    if (content.length > KEEP_CONTENT_LIMIT) return;
    setField("content", content);
    window.requestAnimationFrame(() => {
      field.focus();
      const selection = snippet ? start + text.length : start + before.length;
      field.setSelectionRange(selection, snippet ? selection : selection + selected.length);
    });
  }

  return (
    <form ref={formRef} onSubmit={submit} onKeyDown={handleHistoryKey} className="keep-editor-form">
      <fieldset disabled={busy}>
        <label htmlFor="keep-title">Title <span>Optional</span></label>
        <input id="keep-title" value={draft.title} onChange={(event) => setField("title", event.target.value)}
          placeholder="Untitled" maxLength={180} />
        <section className="keep-attachments keep-attachment-section" aria-label="Links">
          <div className="keep-section-label"><label>Links <span>Optional</span></label>
            <button type="button" className="keep-attachment-add" onClick={() => setField("links", [...draft.links, ""])}>Add link</button>
          </div>
          {draft.links.map((link, index) => <div className="keep-link-input-row" key={`link-${index}`}>
            <input aria-label={`Link ${index + 1}`} type="url" value={link} maxLength={2048} autoComplete="off"
              onChange={(event) => setField("links", draft.links.map((value, linkIndex) => linkIndex === index ? event.target.value : value))} placeholder="https://…" />
            <button type="button" className="keep-attachment-remove" onClick={() => setField("links", draft.links.filter((_, linkIndex) => linkIndex !== index))} aria-label={`Remove link ${index + 1}`}>×</button>
          </div>)}
        </section>
        <section className="keep-attachments keep-attachment-section" aria-label="Files">
          <div className="keep-section-label"><label>Files <span>Optional · up to 20 MB each</span></label>
            <button type="button" className="keep-attachment-add" onClick={() => fileInputRef.current?.click()}>Add file</button>
          </div>
          {draft.files.map((file, index) => <div className="keep-file-edit-row" key={`${file.publicId || file.name}-${index}`}>
            <FileIcon size={16} aria-hidden="true" /><span title={file.name}>{file.name}</span>
            <button type="button" className="keep-attachment-remove" onClick={() => setField("files", draft.files.filter((_, fileIndex) => fileIndex !== index))} aria-label={`Remove ${file.name}`}>×</button>
          </div>)}
            <input ref={fileInputRef} type="file" hidden onChange={(event) => {
              selectFile(event.target.files?.[0]);
              event.target.value = "";
            }} />
            {uploadProgress && (
              <div className="keep-upload-progress" role="status" aria-live="polite">
                <div className="keep-upload-progress-heading">
                  <strong title={uploadProgress.filename}>{uploadProgress.filename}</strong>
                  <span>{uploadProgress.percent || 0}%</span>
                </div>
                <div className="keep-upload-progress-track" role="progressbar" aria-label={`Uploading ${uploadProgress.filename}`}
                  aria-valuemin="0" aria-valuemax="100" aria-valuenow={uploadProgress.percent || 0}>
                  <span style={{ width: `${Math.max(2, uploadProgress.percent || 0)}%` }} />
                </div>
                <small>{uploadProgress.statusText || "Uploading securely…"}</small>
              </div>
            )}
        </section>
        <div className="keep-note-label">
          <label id="keep-content-label" htmlFor={preview ? undefined : "keep-content"}>Note <span>Optional</span></label>
          <>
            <div className="keep-note-modes" role="tablist" aria-label="Note editor mode">
              <button type="button" role="tab" aria-selected={preview} className={preview ? "is-active" : ""}
                onClick={() => { commitRichDraft(); setPreview(true); }}>Preview</button>
              <button type="button" role="tab" aria-selected={!preview} className={!preview ? "is-active" : ""}
                onClick={() => { commitRichDraft(); setPreview(false); }}>Markdown</button>
            </div>
          </>
        </div>
        <>
          <div className="keep-md-toolbar" role="group" aria-label="Formatting tools">
            {markdownTools.map((tool) => <KeepButton key={tool.label} icon={tool.icon} aria-label={tool.label}
              title={tool.label} onMouseDown={(event) => { if (preview) event.preventDefault(); }}
              onClick={() => preview ? applyPreviewTool(tool) : insertMarkdown(tool)} />)}
          </div>
        </>
        {preview ? (
          <div ref={previewRef} className="keep-note-preview keep-markdown keep-rich-editor" contentEditable={!busy}
            suppressContentEditableWarning role="textbox" aria-multiline="true" aria-labelledby="keep-content-label"
            aria-label="Formatted note editor" data-placeholder="Start writing your note…"
            onInput={(event) => { setRichContent(htmlToMarkdown(event.currentTarget)); setDialogError(""); }}
            onClick={(event) => {
              if (event.target.closest("a")) event.preventDefault();
              const table = event.target.closest("table");
              activeTableRef.current?.classList.remove("keep-table-is-active");
              activeTableRef.current = table;
              table?.classList.add("keep-table-is-active");
              setTableSelected(Boolean(table));
            }}
            onBlur={() => {
              commitRichDraft();
              activeTableRef.current?.classList.remove("keep-table-is-active");
              activeTableRef.current = null;
              setTableSelected(false);
            }}>
            {draft.content ? <MarkdownRenderer content={draft.content} /> : null}
          </div>
        ) : (
          <>
            <textarea id="keep-content" ref={textareaRef} rows={4}
              maxLength={KEEP_CONTENT_LIMIT} value={draft.content} onChange={(event) => setField("content", event.target.value)}
              placeholder="Write a note in plain text or Markdown…" />
          </>
        )}
        {preview && (
          <div className={`keep-table-tools ${tableSelected ? "has-table" : ""}`} role="toolbar" aria-label="Table editing controls">
            <span className="keep-table-tools-label">Table</span>
            <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => updateTable("add-row")} disabled={!tableSelected || busy} title="Add row">
              <Rows3 size={15} aria-hidden="true" /><span>Add row</span>
            </button>
            <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => updateTable("remove-row")} disabled={!tableSelected || busy} title="Delete selected row">
              <Rows3 size={15} aria-hidden="true" /><span>Delete row</span>
            </button>
            <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => updateTable("add-column")} disabled={!tableSelected || busy} title="Add column">
              <Columns3 size={15} aria-hidden="true" /><span>Add column</span>
            </button>
            <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => updateTable("remove-column")} disabled={!tableSelected || busy} title="Delete selected column">
              <Columns3 size={15} aria-hidden="true" /><span>Delete column</span>
            </button>
            <button type="button" className="keep-table-remove" onMouseDown={(event) => event.preventDefault()} onClick={() => updateTable("remove-table")} disabled={!tableSelected || busy} title="Delete table">
              <Trash2 size={15} aria-hidden="true" /><span>Delete table</span>
            </button>
            {!tableSelected && <span className="keep-table-hint">Click a table to edit its rows and columns.</span>}
          </div>
        )}
      </fieldset>
      {!dialogError && validation && <p className="keep-validation">{validation}</p>}
      {dialogError && <p className="keep-form-error" role="alert">{dialogError}</p>}
      <footer className="keep-editor-footer">
        <div className="keep-history-actions" role="group" aria-label="Edit history">
          <KeepButton icon={Undo2} title="Undo (Ctrl or ⌘ + Z)" aria-label="Undo" disabled={!history.past.length || busy}
            onMouseDown={(event) => { if (preview) event.preventDefault(); }} onClick={() => applyHistory("undo")} />
          <KeepButton icon={Redo2} title="Redo (Ctrl or ⌘ + Shift + Z)" aria-label="Redo" disabled={!history.future.length || busy}
            onMouseDown={(event) => { if (preview) event.preventDefault(); }} onClick={() => applyHistory("redo")} />
        </div>
        <button type="submit" className="keep-primary-btn" disabled={busy || Boolean(validation)} aria-keyshortcuts="Control+Enter Meta+Enter">
          {busy ? "Saving…" : activeItem ? "Save changes" : "Save to Keep"}
        </button>
      </footer>
    </form>
  );
}
