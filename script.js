const rowsBody = document.getElementById("rowsBody");
const addRowBtn = document.getElementById("addRowBtn");
const clearBtn = document.getElementById("clearBtn");
const notebookTitle = document.getElementById("notebookTitle");
const savedNotebooks = document.getElementById("savedNotebooks");
const saveBtn = document.getElementById("saveBtn");
const deleteBtn = document.getElementById("deleteBtn");
const printBtn = document.getElementById("printBtn");
const exportBtn = document.getElementById("exportBtn");
const importBtn = document.getElementById("importBtn");
const importFile = document.getElementById("importFile");
const clearStorageBtn = document.getElementById("clearStorageBtn");
const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const searchClearBtn = document.getElementById("searchClearBtn");
const expandAllNotesBtn = document.getElementById("expandAllNotesBtn");
const imageModal = document.getElementById("imageModal");
const imageModalImg = document.getElementById("imageModalImg");
const imageModalClose = document.getElementById("imageModalClose");
const imageModalBackdrop = document.getElementById("imageModalBackdrop");

const STORAGE_KEY = "notesApp";
let currentQuery = "";

const ROW_COUNT = 3;

function formatDate(value) {
  if (!value) {
    return "-";
  }
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    return iso[2] + "/" + iso[3] + "/" + iso[1];
  }
  return value;
}

function toFileUrl(winPath) {
  return "file:///" + String(winPath).replace(/\\/g, "/").replace(/ /g, "%20");
}

function fromFileUrl(url) {
  try {
    let p = String(url || "");
    if (p.toLowerCase().startsWith("file:///")) p = p.slice(8);
    else if (p.toLowerCase().startsWith("file://")) p = p.slice(7);
    try { p = decodeURIComponent(p); } catch (e) {}
    if (/^[A-Za-z]:\//.test(p)) return p.replace(/\//g, "\\");
    if (p.startsWith("//")) return "\\\\" + p.slice(2).replace(/\//g, "\\");
    return p.replace(/\//g, "\\");
  } catch (e) {
    return String(url || "");
  }
}

function showPathToast(message) {
  let el = document.getElementById("path-toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "path-toast";
    el.style.position = "fixed";
    el.style.bottom = "16px";
    el.style.right = "16px";
    el.style.maxWidth = "420px";
    el.style.padding = "10px 14px";
    el.style.background = "#1f2937";
    el.style.color = "#fff";
    el.style.borderRadius = "6px";
    el.style.fontSize = "13px";
    el.style.boxShadow = "0 4px 12px rgba(0,0,0,0.2)";
    el.style.zIndex = "9999";
    el.style.whiteSpace = "pre-wrap";
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.style.display = "block";
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.style.display = "none"; }, 3200);
}

function openLocalPath(rawPath) {
  const winPath = String(rawPath || "").trim();
  if (!winPath) return;
  // Uses a custom URL protocol registered by register-open-folder-protocol.cmd
  // which launches Explorer via open-in-explorer.vbs.
  const url = "openfolder:" + encodeURIComponent(winPath);
  try {
    // Use a hidden iframe to avoid navigating the notes app page.
    const iframe = document.createElement("iframe");
    iframe.style.display = "none";
    iframe.src = url;
    document.body.appendChild(iframe);
    setTimeout(() => { iframe.remove(); }, 1500);
    showPathToast("Opening in File Explorer:\n" + winPath);
  } catch (e) {
    // Fallback: copy path for manual paste into File Explorer / Win+R
    try {
      navigator.clipboard.writeText(winPath);
      showPathToast("Path copied:\n" + winPath + "\n\nPaste in File Explorer address bar (or Win+R) to open.");
    } catch (e2) {
      window.prompt("Copy this path and paste it in File Explorer (or Win+R):", winPath);
    }
  }
}

function linkify(text) {
  const escaped = String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  const placeholders = [];
  const ph = (html) => {
    const token = "@@LINK" + placeholders.length + "@@";
    placeholders.push(html);
    return token;
  };

  // Markdown images: ![alt](data:image/... or http...)
  let out = escaped.replace(
    /!\[([^\]]*)\]\(((?:data:image\/|https?:\/\/)[^)]+)\)/g,
    (_, alt, src) => ph('<img src="' + src.replace(/"/g, "&quot;") + '" alt="' + alt.replace(/"/g, "&quot;") + '" class="note-image">')
  );

  // Markdown-style file links: [label](file:///...)
  out = out.replace(
    /\[([^\]]+)\]\((file:\/\/\/[^\s)]+)\)/g,
    (_, label, url) => {
      const win = fromFileUrl(url);
      return ph('<a href="' + url + '" class="file-link" data-win-path="' + win.replace(/"/g, "&quot;") + '" title="Click to copy path for File Explorer" style="color:#2563eb;text-decoration:underline;">' + label + "</a>");
    }
  );

  // Plain Windows absolute paths (C:\... or \\server\share\...)
  out = out.replace(
    /(^|[\s(>])((?:[A-Za-z]:\\|\\\\)[^\n<"]+)/gm,
    (m, prefix, rawPath) => {
      let clean = rawPath.trimEnd();
      let trailing = "";
      while (/[),.;\]]$/.test(clean)) {
        trailing = clean.slice(-1) + trailing;
        clean = clean.slice(0, -1);
      }
      if (!clean) return m;
      const fileUrl = toFileUrl(clean);
      return prefix + ph('<a href="' + fileUrl + '" class="file-link" data-win-path="' + clean.replace(/"/g, "&quot;") + '" title="Click to copy path for File Explorer" style="color:#2563eb;text-decoration:underline;">' + clean + "</a>") + trailing;
    }
  );

  // Plain file:/// links
  out = out.replace(
    /(file:\/\/\/[^\s<]+)/g,
    (url) => {
      const win = fromFileUrl(url);
      return ph('<a href="' + url + '" class="file-link" data-win-path="' + win.replace(/"/g, "&quot;") + '" title="Click to copy path for File Explorer" style="color:#2563eb;text-decoration:underline;">' + url + "</a>");
    }
  );

  // http(s) links
  out = out.replace(
    /(https?:\/\/[^\s<]+)/g,
    (url) => ph('<a href="' + url + '" target="_blank" rel="noopener noreferrer" style="color:#2563eb;text-decoration:underline;">' + url + "</a>")
  );

  // Bare data image URLs (in case pasted as plain data URL)
  out = out.replace(
    /(data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+)/g,
    (url) => ph('<img src="' + url + '" alt="pasted image" class="note-image">')
  );

  out = out.replace(/@@LINK(\d+)@@/g, (_, i) => placeholders[Number(i)]);
  return out;
}


function renderNoteView(el, text, q) {
  if (!el) return;
  let html = linkify(text).replace(/\n/g, "<br>");
  if (q) {
    const escapedQ = q.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const safe = escapedQ.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp("(" + safe + ")(?![^<]*>)", "gi");
    html = html.replace(re, '<span style="background:#fde047;">$1</span>');
  }
  if (!text || !String(text).trim()) {
    el.innerHTML = "<span style=\"color:#9ca3af;font-style:italic;\">Click to add note...</span>";
  } else {
    el.innerHTML = html;
  }
}
function getTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return (
    "" +
    d.getFullYear() +
    pad(d.getMonth() + 1) +
    pad(d.getDate()) +
    pad(d.getHours()) +
    pad(d.getMinutes())
  );
}

function createRow(index) {
  const tr = document.createElement("tr");
  tr.dataset.index = index;

  const tdDate = document.createElement("td");
  tdDate.className = "date-col";
  const dateWrap = document.createElement("div");
  dateWrap.className = "date-wrap";
  const dateInput = document.createElement("input");
  dateInput.type = "text";
  dateInput.className = "date-input";
  dateInput.placeholder = "MM/DD/YYYY";
  const today = new Date();
  dateInput.value = [
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
    today.getFullYear()
  ].join("/");
  const picker = document.createElement("input");
  picker.type = "date";
  picker.className = "date-picker";
  picker.tabIndex = -1;
  picker.addEventListener("change", () => {
    if (!picker.value) return;
    const parts = picker.value.split("-");
    if (parts.length === 3) {
      dateInput.value = parts[1] + "/" + parts[2] + "/" + parts[0];
    }
  });
  const calBtn = document.createElement("button");
  calBtn.type = "button";
  calBtn.className = "cal-btn";
  calBtn.textContent = "\uD83D\uDCC5";
  calBtn.title = "Pick date";
  calBtn.addEventListener("click", () => {
    try { picker.showPicker(); } catch (e) { picker.click(); }
  });
  function isValidDateStr(s) {
    const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!m) return false;
    const mm = Number(m[1]);
    const dd = Number(m[2]);
    const yyyy = Number(m[3]);
    if (mm < 1 || mm > 12) return false;
    const d = new Date(yyyy, mm - 1, dd);
    return (
      d.getFullYear() === yyyy &&
      d.getMonth() === mm - 1 &&
      d.getDate() === dd
    );
  }
  dateInput.addEventListener("blur", () => {
    const v = dateInput.value.trim();
    if (v === "") return;
    let m = v.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (m) {
      const mm = m[1].padStart(2, "0");
      const dd = m[2].padStart(2, "0");
      const yyyy = m[3];
      const cand = mm + "/" + dd + "/" + yyyy;
      if (isValidDateStr(cand)) {
        dateInput.value = cand;
      } else {
        dateInput.value = "";
        alert("Invalid date. Please enter a valid date as MM/DD/YYYY.");
        dateInput.focus();
      }
      return;
    }
    m = v.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
    if (m) {
      const mm = m[2].padStart(2, "0");
      const dd = m[3].padStart(2, "0");
      const yyyy = m[1];
      const cand = mm + "/" + dd + "/" + yyyy;
      if (isValidDateStr(cand)) {
        dateInput.value = cand;
      } else {
        dateInput.value = "";
        alert("Invalid date. Please enter a valid date as MM/DD/YYYY.");
        dateInput.focus();
      }
      return;
    }
    dateInput.value = "";
    alert("Invalid date format. Use MM/DD/YYYY.");
    dateInput.focus();
  });
  dateWrap.appendChild(dateInput);
  dateWrap.appendChild(calBtn);
  dateWrap.appendChild(picker);
  tdDate.appendChild(dateWrap);

  const tdSubject = document.createElement("td");
  tdSubject.className = "subject-col";
  const subjectInput = document.createElement("input");
  subjectInput.type = "text";
  subjectInput.className = "subject-input";
  subjectInput.placeholder = "Subject";
  tdSubject.appendChild(subjectInput);

  const tdNote = document.createElement("td");
  tdNote.className = "note-col";
  const noteView = document.createElement("div");
  noteView.className = "note-view";
  const noteInput = document.createElement("textarea");
  noteInput.className = "note-input";
  noteInput.rows = "5";
  noteInput.placeholder = "Note body...";
  noteInput.style.display = "none";
  noteInput.addEventListener("input", () => {
    noteInput.style.height = "auto";
    if (!noteInput.classList.contains("expanded")) { noteInput.style.height = Math.min(noteInput.scrollHeight, 90) + "px"; }
    renderNoteView(noteView, noteInput.value, currentQuery);
  });

  // Paste image from clipboard into note as a markdown data-image.
  noteInput.addEventListener("paste", (e) => {
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    const imageItems = Array.from(items).filter((it) => it.type && it.type.startsWith("image/"));
    if (imageItems.length === 0) return;
    e.preventDefault();
    imageItems.forEach((item) => {
      const file = item.getAsFile();
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        if (!dataUrl.startsWith("data:image/")) return;
        const md = `\n![pasted image](${dataUrl})\n`;
        const start = noteInput.selectionStart ?? noteInput.value.length;
        const end = noteInput.selectionEnd ?? noteInput.value.length;
        noteInput.value = noteInput.value.slice(0, start) + md + noteInput.value.slice(end);
        const pos = start + md.length;
        noteInput.selectionStart = noteInput.selectionEnd = pos;
        noteInput.dispatchEvent(new Event("input", { bubbles: true }));
      };
      reader.readAsDataURL(file);
    });
  });
  noteInput.addEventListener("blur", () => {
    renderNoteView(noteView, noteInput.value, currentQuery);
    noteInput.style.display = "none";
    noteView.style.display = "";
  });
  tdNote.appendChild(noteView);
  tdNote.appendChild(noteInput);

  const tdBtn = document.createElement("td");
  noteView.addEventListener("click", (e) => {
    const img = e.target && e.target.closest ? e.target.closest("img.note-image") : null;
    if (img) {
      e.preventDefault();
      e.stopPropagation();
      openImageModal(img.getAttribute("src") || "");
      return;
    }
    const link = e.target && e.target.closest ? e.target.closest("a") : null;
    if (link) {
      const href = link.getAttribute("href") || "";
      const winPath = link.dataset.winPath || "";
      if (winPath || href.toLowerCase().startsWith("file:")) {
        e.preventDefault();
        e.stopPropagation();
        openLocalPath(winPath || fromFileUrl(href));
      }
      return;
    }
    noteView.style.display = "none";
    noteInput.style.display = "";
    noteInput.focus();
  });
  const editBtn = document.createElement("button");
  editBtn.className = "edit-btn";
  editBtn.textContent = "\u270E";
  editBtn.title = "Edit note";
  editBtn.addEventListener("click", () => {
    noteView.style.display = "none";
    noteInput.style.display = "";
    noteInput.focus();
  });

  const expandBtn = document.createElement("button");
  expandBtn.className = "expand-btn";
  expandBtn.textContent = "\u2935";
  expandBtn.title = "Expand note";
  function setNoteExpanded(expanded) {
    noteView.classList.toggle("expanded", expanded);
    noteInput.classList.toggle("expanded", expanded);
    if (expanded) {
      noteInput.style.height = "auto";
      noteView.style.maxHeight = "none";
      noteView.style.height = "auto";
      noteView.style.overflow = "visible";
      expandBtn.textContent = "\u2934";
      expandBtn.title = "Shorten note";
    } else {
      noteInput.style.height = "";
      noteView.style.maxHeight = "6.5em";
      noteView.style.height = "";
      noteView.style.overflow = "auto";
      expandBtn.textContent = "\u2935";
      expandBtn.title = "Expand note";
    }
  }
  tr._setNoteExpanded = setNoteExpanded;

  expandBtn.addEventListener("click", () => {
    const expanded = !noteView.classList.contains("expanded");
    setNoteExpanded(expanded);
    syncExpandAllNotesBtn();
  });
  const removeBtn = document.createElement("button");
  removeBtn.className = "remove-btn";
  removeBtn.textContent = "-";
  removeBtn.title = "Remove Note";
  removeBtn.addEventListener("click", () => {
    tr.remove();
    renumber();
    applyFilter();
  });
  tdBtn.appendChild(editBtn);
  tdBtn.appendChild(expandBtn);
  tdBtn.appendChild(removeBtn);

  tr.appendChild(tdDate);
  tr.appendChild(tdSubject);
  tr.appendChild(tdNote);
  tr.appendChild(tdBtn);
  rowsBody.appendChild(tr);
}

function renumber() {
  Array.from(rowsBody.querySelectorAll("tr")).forEach((tr, i) => {
    tr.dataset.index = i;
  });
}

function resetRows() {
  rowsBody.innerHTML = "";
  for (let i = 0; i < ROW_COUNT; i++) {
    createRow(i);
  }
}

function rowValue(row, key) {
  if (key === "date") {
    const v = row.querySelector(".date-input").value || "";
    const m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) {
      return m[3] + "-" + m[1].padStart(2, "0") + "-" + m[2].padStart(2, "0");
    }
    return v;
  }
  if (key === "subject") {
    return row.querySelector(".subject-input").value.trim().toLowerCase();
  }
  if (key === "note") {
    return row.querySelector(".note-input").value.trim().toLowerCase();
  }
  return "";
}

const sortableThs = Array.from(document.querySelectorAll(".sheet th[data-sort]"));
let sortDirection = {};

function updateSortIndicators() {
  sortableThs.forEach((th) => {
    const dir = sortDirection[th.dataset.sort];
    th.classList.remove("sorted-asc", "sorted-desc");
    if (dir) {
      th.classList.add(dir === "asc" ? "sorted-asc" : "sorted-desc");
    }
  });
}

sortableThs.forEach((th) => {
  th.addEventListener("click", (e) => {
    if (e.target && e.target.closest && e.target.closest("button")) return;
    const key = th.dataset.sort;
    const nextDir = sortDirection[key] === "asc" ? "desc" : "asc";
    sortDirection = {};
    sortDirection[key] = nextDir;

    const rows = Array.from(rowsBody.querySelectorAll("tr"));
    rows.sort((a, b) => {
      const va = rowValue(a, key);
      const vb = rowValue(b, key);
      const cmp =
        typeof va === "number" ? va - vb : String(va).localeCompare(String(vb));
      return nextDir === "asc" ? cmp : -cmp;
    });
    rows.forEach((row) => rowsBody.appendChild(row));
    renumber();
    updateSortIndicators();
    applyFilter();
  });
});

function syncExpandAllNotesBtn() {
  if (!expandAllNotesBtn) return;
  const rows = Array.from(rowsBody.querySelectorAll("tr"));
  const allExpanded = rows.length > 0 && rows.every((row) => row.querySelector(".note-view")?.classList.contains("expanded"));
  expandAllNotesBtn.textContent = allExpanded ? "\u2934" : "\u2935";
  expandAllNotesBtn.title = allExpanded ? "Collapse all notes" : "Expand all notes";
}

function applyFilter() {
  const q = (searchInput.value || "").trim();
  const ql = q.toLowerCase();
  currentQuery = q;
  Array.from(rowsBody.querySelectorAll("tr")).forEach((row) => {
    const dateVal = row.querySelector(".date-input").value || "";
    const subjectVal = row.querySelector(".subject-input").value || "";
    const noteVal = row.querySelector(".note-input").value || "";
    const text = (dateVal + " " + subjectVal + " " + noteVal).toLowerCase();
    const match = !ql || text.includes(ql);
    row.style.display = match ? "" : "none";
    row.style.color = "";
    if (addRowBtn) { addRowBtn.disabled = !!ql; }
    const dateInput = row.querySelector(".date-input");
    const subjectInput = row.querySelector(".subject-input");
    dateInput.style.backgroundColor = (ql && dateVal.toLowerCase().includes(ql)) ? "#fde047" : "";
    subjectInput.style.backgroundColor = (ql && subjectVal.toLowerCase().includes(ql)) ? "#fde047" : "";
    renderNoteView(row.querySelector(".note-view"), noteVal, q);
  });
  syncExpandAllNotesBtn();
}

function syncSearchClear() {
  const wrap = searchInput ? searchInput.closest(".search-wrap") : null;
  if (wrap) wrap.classList.toggle("has-text", !!(searchInput.value || "").trim());
}

searchInput.addEventListener("input", () => { syncSearchClear(); applyFilter(); });
searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    applyFilter();
  }
});
if (searchBtn) {
  searchBtn.addEventListener("click", applyFilter);
}
if (searchClearBtn) {
  searchClearBtn.addEventListener("click", () => {
    searchInput.value = "";
    syncSearchClear();
    applyFilter();
    searchInput.focus();
  });
}
function openImageModal(src) {
  if (!imageModal || !imageModalImg || !src) return;
  imageModalImg.src = src;
  imageModal.classList.add("open");
  imageModal.setAttribute("aria-hidden", "false");
}

function closeImageModal() {
  if (!imageModal || !imageModalImg) return;
  imageModal.classList.remove("open");
  imageModal.setAttribute("aria-hidden", "true");
  imageModalImg.removeAttribute("src");
}

if (imageModalClose) imageModalClose.addEventListener("click", closeImageModal);
if (imageModalBackdrop) imageModalBackdrop.addEventListener("click", closeImageModal);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && imageModal && imageModal.classList.contains("open")) {
    closeImageModal();
  }
});

syncSearchClear();

if (expandAllNotesBtn) {
  expandAllNotesBtn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const rows = Array.from(rowsBody.querySelectorAll("tr"));
    const allExpanded = rows.length > 0 && rows.every((row) => row.querySelector(".note-view")?.classList.contains("expanded"));
    const next = !allExpanded;
    rows.forEach((row) => {
      if (typeof row._setNoteExpanded === "function") row._setNoteExpanded(next);
    });
    syncExpandAllNotesBtn();
  });
}
syncExpandAllNotesBtn();

addRowBtn.addEventListener("click", () => {
  createRow(rowsBody.children.length);
  applyFilter();
});

clearBtn.addEventListener("click", () => {
  notebookTitle.value = "";
  savedNotebooks.value = "";
  resetRows();
  applyFilter();
});

function getSavedNotebooks() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch (error) {
    return [];
  }
}

function readRowsFromDom() {
  return Array.from(rowsBody.querySelectorAll("tr")).map((row) => ({
    date: row.querySelector(".date-input").value,
    subject: row.querySelector(".subject-input").value,
    note: row.querySelector(".note-input").value
  }));
}

function updateSavedNotebooksList(selectedIndex) {
  const notebooks = getSavedNotebooks();
  savedNotebooks.innerHTML = '<option value="">Load a saved notebook...</option>';
  notebooks.forEach((nb, i) => {
    const opt = document.createElement("option");
    opt.value = String(i);
    opt.textContent = nb.name;
    if (i === selectedIndex) {
      opt.selected = true;
    }
    savedNotebooks.appendChild(opt);
  });
}

function normalizeNotebooks(data) {
  if (!Array.isArray(data)) {
    return [];
  }
  return data
    .filter((s) => s && typeof s === "object" && s.name)
    .map((s) => ({
      name: String(s.name),
      title: typeof s.title === "string" ? s.title : String(s.name),
      rows: Array.isArray(s.rows) ? s.rows : [],
      savedAt: s.savedAt || new Date().toISOString()
    }));
}

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

if (printBtn) {
  printBtn.addEventListener("click", () => {
    const title = (notebookTitle.value || "Notes").trim() || "Notes";
    const rows = Array.from(rowsBody.querySelectorAll("tr"))
      .filter((row) => row.style.display !== "none")
      .map((row) => ({
        date: row.querySelector(".date-input").value || "",
        subject: row.querySelector(".subject-input").value || "",
        note: row.querySelector(".note-input").value || ""
      }));

    if (rows.length === 0) {
      alert("No notes to print.");
      return;
    }

    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}-${pad(now.getMinutes())}`;
    const safeTitle = title.replace(/[\\/:*?"<>|]+/g, "_").trim() || "Notes";
    const pdfName = `${safeTitle}_${stamp}`;

    const printedAt = now.toLocaleString();
    const rowsHtml = rows.map((r, i) => {
      const noteHtml = linkify(r.note).replace(/\n/g, "<br>");
      return `
        <tr>
          <td class="col-idx">${i + 1}</td>
          <td class="col-date">${escapeHtml(r.date)}</td>
          <td class="col-subject">${escapeHtml(r.subject)}</td>
          <td class="col-note">${noteHtml || '<span class="empty">-</span>'}</td>
        </tr>`;
    }).join("");

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(pdfName)}</title>
  <style>
    @page { size: auto; margin: 0.6in; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #1f2937; margin: 0; padding: 0; font-size: 12px; line-height: 1.4; }
    .header { margin-bottom: 18px; padding-bottom: 10px; border-bottom: 2px solid #2563eb; }
    .header h1 { margin: 0 0 4px 0; font-size: 22px; color: #111827; }
    .header .meta { color: #6b7280; font-size: 11px; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    th, td { border: 1px solid #d1d5db; padding: 8px 10px; vertical-align: top; text-align: left; word-wrap: break-word; }
    th { background: #f3f4f6; color: #374151; font-size: 11px; text-transform: uppercase; letter-spacing: 0.03em; }
    .col-idx { width: 36px; text-align: center; color: #6b7280; }
    .col-date { width: 110px; white-space: nowrap; }
    .col-subject { width: 180px; }
    .col-note { width: auto; }
    .empty { color: #9ca3af; }
    a { color: #2563eb; text-decoration: underline; }
    .note-image { display: block; max-width: 100%; max-height: 320px; height: auto; margin: 6px 0; border-radius: 4px; border: 1px solid #e5e7eb; object-fit: contain; }
    .footer { margin-top: 14px; font-size: 10px; color: #9ca3af; text-align: right; }
    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      tr { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>${escapeHtml(title)}</h1>
    <div class="meta">Printed ${escapeHtml(printedAt)} &bull; ${rows.length} note${rows.length === 1 ? "" : "s"}</div>
  </div>
  <table>
    <thead>
      <tr>
        <th class="col-idx">#</th>
        <th class="col-date">Date</th>
        <th class="col-subject">Subject</th>
        <th class="col-note">Notes</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
  <div class="footer">${escapeHtml(title)}</div>
</body>
</html>`;

    const frame = document.createElement("iframe");
    frame.style.position = "fixed";
    frame.style.right = "0";
    frame.style.bottom = "0";
    frame.style.width = "0";
    frame.style.height = "0";
    frame.style.border = "0";
    frame.style.visibility = "hidden";
    document.body.appendChild(frame);

    const doc = frame.contentWindow || frame.contentDocument;
    const win = frame.contentWindow;
    const d = win.document;
    d.open();
    d.write(html);
    d.close();

    const cleanup = () => { if (frame.isConnected) frame.remove(); };
    win.onafterprint = cleanup;
    setTimeout(cleanup, 60000);

    // Wait a moment for layout/fonts, then print.
    const prevTitle = document.title;
    document.title = pdfName;
    setTimeout(() => {
      win.focus();
      win.print();
      setTimeout(() => { document.title = prevTitle; }, 500);
    }, 250);
  });
}

exportBtn.addEventListener("click", () => {
  const notebooks = getSavedNotebooks();
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const stamp =
    "" +
    d.getFullYear() +
    pad(d.getMonth() + 1) +
    pad(d.getDate()) +
    pad(d.getHours()) +
    pad(d.getMinutes());
  const blob = new Blob([JSON.stringify(notebooks, null, 2)], {
    type: "application/json"
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "notes_" + stamp + ".json";
  a.click();
  URL.revokeObjectURL(url);
});

importBtn.addEventListener("click", () => {
  notebookTitle.value = "";
  savedNotebooks.value = "";
  resetRows();
  applyFilter();
  importFile.click();
});

importFile.addEventListener("change", () => {
  const file = importFile.files[0];
  if (!file) {
    return;
  }
  const name = (file.name || "").toLowerCase();
  if (!name.startsWith("notes_") || !name.endsWith(".json")) {
    alert("Please select a Notes export file (name must start with \"notes_\" and end with \".json\").");
    importFile.value = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const imported = normalizeNotebooks(JSON.parse(reader.result));
      if (imported.length === 0) {
        alert("No saved notebooks found in the file.");
        return;
      }
      const notebooks = getSavedNotebooks();
      let added = 0;
      let updated = 0;
      imported.forEach((nb) => {
        const idx = notebooks.findIndex((s) => s.name === nb.name);
        if (idx >= 0) {
          notebooks[idx] = nb;
          updated++;
        } else {
          notebooks.push(nb);
          added++;
        }
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notebooks));
      updateSavedNotebooksList();
      alert(
        "Imported from " +
          file.name +
          ": " +
          added +
          " added, " +
          updated +
          " updated."
      );
    } catch (error) {
      alert("Invalid file. Could not import.");
    }
  };
  reader.readAsText(file);
  importFile.value = "";
});

clearStorageBtn.addEventListener("click", () => {
  const notebooks = getSavedNotebooks();
  if (notebooks.length === 0) {
    alert("No saved data to clear in Notes.");
    return;
  }
  const ok = confirm(
    "Clear all saved notebooks from local storage? This cannot be undone."
  );
  if (!ok) {
    return;
  }
  localStorage.removeItem(STORAGE_KEY);
  notebookTitle.value = "";
  savedNotebooks.value = "";
  resetRows();
  applyFilter();
  updateSavedNotebooksList();
  alert("Notes local storage cleared.");
});

saveBtn.addEventListener("click", () => {
  const bad = Array.from(rowsBody.querySelectorAll("tr")).find((row) => {
    const v = row.querySelector(".date-input").value.trim();
    if (v === "") return false;
    const m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!m) return true;
    const d = new Date(Number(m[3]), Number(m[1]) - 1, Number(m[2]));
    return !(
      d.getFullYear() === Number(m[3]) &&
      d.getMonth() === Number(m[1]) - 1 &&
      d.getDate() === Number(m[2])
    );
  });
  if (bad) {
    alert("Please fix invalid dates before saving.");
    bad.querySelector(".date-input").focus();
    return;
  }
  const cleanTitle = notebookTitle.value.trim();
  const name = cleanTitle || "Notes Tracking";
  const notebooks = getSavedNotebooks();
  const data = {
    name,
    title: cleanTitle,
    rows: readRowsFromDom(),
    savedAt: new Date().toISOString()
  };

  const existing = notebooks.findIndex((s) => s.name === name);
  if (existing >= 0) {
    const ok = confirm('A notebook named "' + name + '" already exists. Update it?');
    if (!ok) {
      return;
    }
    notebooks[existing] = data;
  } else {
    notebooks.push(data);
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notebooks));
  updateSavedNotebooksList(notebooks.findIndex((s) => s.name === name));
  alert("Notebook saved: " + name);
});

savedNotebooks.addEventListener("change", () => {
  const idx = Number(savedNotebooks.value);
  if (savedNotebooks.value === "") {
    return;
  }
  const notebooks = getSavedNotebooks();
  const nb = notebooks[idx];
  if (!nb) {
    return;
  }
  notebookTitle.value = nb.title || "";

  if (!nb.rows || nb.rows.length === 0) {
    resetRows();
  } else {
    rowsBody.innerHTML = "";
    nb.rows.forEach((r, i) => {
      createRow(i);
      const row = rowsBody.children[i];
      row.querySelector(".date-input").value = r.date || "";
      row.querySelector(".subject-input").value = r.subject || "";
      row.querySelector(".note-input").value = r.note || "";
      const nv = row.querySelector(".note-view");
      if (nv) { nv.style.display = ""; }
      renderNoteView(nv, r.note || "", currentQuery);
      row.querySelector(".note-input").style.display = "none";
    });
  }
  searchInput.value = "";
  applyFilter();
});

updateSavedNotebooksList();
const _nbs = getSavedNotebooks();
if (_nbs.length > 0) {
  savedNotebooks.value = "0";
  savedNotebooks.dispatchEvent(new Event("change"));
}

deleteBtn.addEventListener("click", () => {
  if (savedNotebooks.value === "") {
    alert("No saved notebook is selected to delete.");
    return;
  }
  const idx = Number(savedNotebooks.value);
  const notebooks = getSavedNotebooks();
  const nb = notebooks[idx];
  if (!nb) {
    return;
  }
  const ok = confirm('Delete notebook "' + nb.name + '"? This cannot be undone.');
  if (!ok) {
    return;
  }
  notebooks.splice(idx, 1);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notebooks));
  notebookTitle.value = "";
  savedNotebooks.value = "";
  resetRows();
  applyFilter();
  updateSavedNotebooksList();
  alert("Deleted: " + nb.name);
});

if (getSavedNotebooks().length === 0) {
  resetRows();
  applyFilter();
}