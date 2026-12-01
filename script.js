const rowsBody = document.getElementById("rowsBody");
const addRowBtn = document.getElementById("addRowBtn");
const clearBtn = document.getElementById("clearBtn");
const notebookTitle = document.getElementById("notebookTitle");
const savedNotebooks = document.getElementById("savedNotebooks");
const saveBtn = document.getElementById("saveBtn");
const deleteBtn = document.getElementById("deleteBtn");
const exportBtn = document.getElementById("exportBtn");
const importBtn = document.getElementById("importBtn");
const importFile = document.getElementById("importFile");
const clearStorageBtn = document.getElementById("clearStorageBtn");
const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");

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

function linkify(text) {
  const escaped = String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return escaped.replace(
    /(https?:\/\/[^\s]+)/g,
    '<a href="$1" target="_blank" rel="noopener noreferrer" style="color:#2563eb;text-decoration:underline;">$1</a>'
  );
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
  noteInput.addEventListener("blur", () => {
    renderNoteView(noteView, noteInput.value, currentQuery);
    noteInput.style.display = "none";
    noteView.style.display = "";
  });
  tdNote.appendChild(noteView);
  tdNote.appendChild(noteInput);

  const tdBtn = document.createElement("td");
  noteView.addEventListener("click", (e) => {
    if (e.target && e.target.tagName === "A") return;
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
  expandBtn.addEventListener("click", () => {
    const expanded = !noteView.classList.contains("expanded");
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
  th.addEventListener("click", () => {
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
}

searchInput.addEventListener("input", applyFilter);
searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    applyFilter();
  }
});
if (searchBtn) {
  searchBtn.addEventListener("click", applyFilter);
}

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