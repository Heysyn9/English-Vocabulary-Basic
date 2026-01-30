// Vocabulary Trainer
// Reads vocabulary.xlsx in the browser using SheetJS and provides:
// - searchable word list
// - flashcard mode with progress saved in localStorage

const STORAGE_KEY = "vocabulary_known_words_v1";

let vocabulary = []; // full list from Excel
let filtered = []; // filtered list based on UI
let currentIndex = 0; // index into filtered
let knownMap = {}; // { no: true }

function loadKnownFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveKnownToStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(knownMap));
  } catch {
    // ignore storage errors
  }
}

function updateProgressUI() {
  const total = vocabulary.length;
  const knownCount = Object.values(knownMap).filter(Boolean).length;
  const percent = total > 0 ? Math.round((knownCount / total) * 100) : 0;

  const labelEl = document.getElementById("progressLabel");
  const percentEl = document.getElementById("progressPercent");
  const fillEl = document.getElementById("progressFill");

  labelEl.textContent = `${knownCount} / ${total} known`;
  percentEl.textContent = `${percent}%`;
  fillEl.style.width = `${percent}%`;
}

function applyFilters() {
  const search = document
    .getElementById("searchInput")
    .value.trim()
    .toLowerCase();
  const level = document.getElementById("levelFilter").value;
  const type = document.getElementById("typeFilter").value;
  const onlyUnknown = document.getElementById("knownFilter").checked;

  filtered = vocabulary.filter((item) => {
    if (level && item.level !== level) return false;
    if (type && item.type !== type) return false;

    if (onlyUnknown && knownMap[item.no]) return false;

    if (!search) return true;

    const haystack = [
      item.word,
      item.meaning,
      item.example,
      item.exampleTr,
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(search);
  });

  renderTable();

  if (filtered.length === 0) {
    currentIndex = 0;
  } else if (currentIndex >= filtered.length) {
    currentIndex = filtered.length - 1;
  }

  updateFlashcard();
}

function renderTable() {
  const tbody = document.getElementById("wordTableBody");
  tbody.innerHTML = "";

  const listCountEl = document.getElementById("listCount");
  listCountEl.textContent = `${filtered.length} / ${vocabulary.length} words`;

  filtered.forEach((item, index) => {
    const tr = document.createElement("tr");
    if (knownMap[item.no]) {
      tr.classList.add("known");
    }

    tr.addEventListener("click", () => {
      currentIndex = index;
      updateFlashcard(true);
    });

    const noTd = document.createElement("td");
    noTd.textContent = item.no;

    const wordTd = document.createElement("td");
    wordTd.textContent = item.word;
    wordTd.className = "word-cell";

    const typeTd = document.createElement("td");
    typeTd.textContent = item.type || "";

    const levelTd = document.createElement("td");
    levelTd.textContent = item.level || "";

    const meaningTd = document.createElement("td");
    meaningTd.textContent = item.meaning || "";

    tr.appendChild(noTd);
    tr.appendChild(wordTd);
    tr.appendChild(typeTd);
    tr.appendChild(levelTd);
    tr.appendChild(meaningTd);

    tbody.appendChild(tr);
  });
}

function getCurrentItem() {
  if (!filtered.length) return null;
  if (currentIndex < 0 || currentIndex >= filtered.length) return null;
  return filtered[currentIndex];
}

function updateFlashcard(fromClick = false) {
  const item = getCurrentItem();
  const wordEl = document.getElementById("cardWord");
  const metaEl = document.getElementById("cardMeta");
  const meaningEl = document.getElementById("cardMeaning");
  const exampleEnEl = document.getElementById("cardExampleEn");
  const exampleTrEl = document.getElementById("cardExampleTr");
  const posEl = document.getElementById("cardPosition");

  if (!item) {
    wordEl.textContent = filtered.length
      ? "No word selected"
      : "No words match your filters";
    metaEl.textContent = "";
    meaningEl.textContent = "";
    exampleEnEl.textContent = "";
    exampleTrEl.textContent = "";
    posEl.textContent = "";
    return;
  }

  wordEl.textContent = item.word;
  const metaParts = [];
  if (item.type) metaParts.push(item.type);
  if (item.level) metaParts.push(item.level);
  metaEl.textContent = metaParts.join(" · ");

  meaningEl.textContent = item.meaning || "";
  exampleEnEl.textContent = item.example || "";
  exampleTrEl.textContent = item.exampleTr || "";

  // hide meaning and Turkish example when switching word (except when user clicked a row)
  if (!fromClick) {
    meaningEl.classList.add("card-hidden");
    exampleTrEl.classList.add("card-hidden");
  }

  document.getElementById("toggleMeaningBtn").textContent =
    meaningEl.classList.contains("card-hidden") ? "Show meaning" : "Hide meaning";
  document.getElementById("toggleExampleBtn").textContent =
    exampleTrEl.classList.contains("card-hidden")
      ? "Show Turkish translation"
      : "Hide Turkish translation";

  posEl.textContent = `${currentIndex + 1} / ${filtered.length}`;
}

function markKnown(isKnown) {
  const item = getCurrentItem();
  if (!item) return;
  if (isKnown) {
    knownMap[item.no] = true;
  } else {
    delete knownMap[item.no];
  }
  saveKnownToStorage();
  updateProgressUI();
  renderTable();
}

function setupEventListeners() {
  document
    .getElementById("searchInput")
    .addEventListener("input", debounce(applyFilters, 150));
  document
    .getElementById("levelFilter")
    .addEventListener("change", applyFilters);
  document.getElementById("typeFilter").addEventListener("change", applyFilters);
  document
    .getElementById("knownFilter")
    .addEventListener("change", applyFilters);

  document
    .getElementById("toggleMeaningBtn")
    .addEventListener("click", () => {
      const meaningEl = document.getElementById("cardMeaning");
      const btn = document.getElementById("toggleMeaningBtn");
      const hidden = meaningEl.classList.toggle("card-hidden");
      btn.textContent = hidden ? "Show meaning" : "Hide meaning";
    });

  document
    .getElementById("toggleExampleBtn")
    .addEventListener("click", () => {
      const exampleTrEl = document.getElementById("cardExampleTr");
      const btn = document.getElementById("toggleExampleBtn");
      const hidden = exampleTrEl.classList.toggle("card-hidden");
      btn.textContent = hidden
        ? "Show Turkish translation"
        : "Hide Turkish translation";
    });

  document.getElementById("knownBtn").addEventListener("click", () => {
    markKnown(true);
    goNext();
  });

  document.getElementById("unknownBtn").addEventListener("click", () => {
    markKnown(false);
    goNext();
  });

  document.getElementById("nextBtn").addEventListener("click", goNext);
  document.getElementById("prevBtn").addEventListener("click", () => {
    if (!filtered.length) return;
    currentIndex = (currentIndex - 1 + filtered.length) % filtered.length;
    updateFlashcard();
  });
}

function goNext() {
  if (!filtered.length) return;
  currentIndex = (currentIndex + 1) % filtered.length;
  updateFlashcard();
}

function debounce(fn, delay) {
  let id;
  return (...args) => {
    clearTimeout(id);
    id = setTimeout(() => fn(...args), delay);
  };
}

async function loadExcel() {
  const wordEl = document.getElementById("cardWord");
  wordEl.textContent = "Loading vocabulary.xlsx...";

  try {
    const res = await fetch("vocabulary.xlsx");
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const arrayBuffer = await res.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: "array" });
    const firstSheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[firstSheetName];

    // Get raw rows; header is the first row
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });
    if (!rows.length) throw new Error("Empty sheet");

    const header = rows[0];
    const dataRows = rows.slice(1).filter((r) => r && r[1]);

    // Expected header from your file:
    // ('No', 'Word', 'Type', 'Level', 'Turkish Meaning', 'Example Sentence', 'Turkish Translation')
    const colIndex = {
      no: header.indexOf("No"),
      word: header.indexOf("Word"),
      type: header.indexOf("Type"),
      level: header.indexOf("Level"),
      meaning: header.indexOf("Turkish Meaning"),
      example: header.indexOf("Example Sentence"),
      exampleTr: header.indexOf("Turkish Translation"),
    };

    vocabulary = dataRows.map((row) => ({
      no: row[colIndex.no],
      word: row[colIndex.word] || "",
      type: row[colIndex.type] || "",
      level: row[colIndex.level] || "",
      meaning: row[colIndex.meaning] || "",
      example: row[colIndex.example] || "",
      exampleTr: row[colIndex.exampleTr] || "",
    }));

    filtered = [...vocabulary];

    populateFilterOptions();
    updateProgressUI();
    renderTable();
    updateFlashcard();
  } catch (err) {
    console.error("Failed to load vocabulary.xlsx", err);
    document.getElementById("cardWord").textContent =
      "Error loading vocabulary.xlsx";
    document.getElementById("cardMeta").textContent =
      "If this is on GitHub Pages, check that vocabulary.xlsx is in the same folder. Opening the file directly from disk may be blocked by your browser.";
  }
}

function populateFilterOptions() {
  const levelSelect = document.getElementById("levelFilter");
  const typeSelect = document.getElementById("typeFilter");

  const levels = Array.from(
    new Set(vocabulary.map((v) => v.level).filter(Boolean))
  ).sort();
  const types = Array.from(
    new Set(vocabulary.map((v) => v.type).filter(Boolean))
  ).sort();

  levels.forEach((lvl) => {
    const opt = document.createElement("option");
    opt.value = lvl;
    opt.textContent = lvl;
    levelSelect.appendChild(opt);
  });

  types.forEach((t) => {
    const opt = document.createElement("option");
    opt.value = t;
    opt.textContent = t;
    typeSelect.appendChild(opt);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  knownMap = loadKnownFromStorage();
  setupEventListeners();
  updateProgressUI();
  loadExcel();
});

