(() => {
  if (document.getElementById("nhk-study-btn")) return;

  const btn = document.createElement("button");
  btn.id = "nhk-study-btn";
  btn.textContent = "Translate & Analyze";
  document.body.appendChild(btn);

  // Accumulated results for saving
  let allResults = [];

  btn.addEventListener("click", () => {
    btn.disabled = true;
    allResults = [];
    const paragraphs = extractParagraphs();
    if (paragraphs.length === 0) {
      btn.disabled = false;
      alert("Could not find article text on this page.");
      return;
    }

    chrome.storage.sync.get("displayMode", (settings) => {
      const mode = settings.displayMode || "overlay";
      showOverlayLoading(paragraphs.length);

      chrome.runtime.sendMessage({ type: "analyze", paragraphs }, (response) => {
        btn.disabled = false;
        if (response?.error) {
          showError(response.error);
        } else if (response?.results) {
          allResults = Array.isArray(response.results) ? response.results : [response.results];
          hideProgress();
          showSaveButton();
          appendResults(allResults);
          if (mode === "tab") {
            chrome.runtime.sendMessage({ type: "openTab", results: allResults });
          }
        } else {
          showError("Unexpected response from background script.");
        }
      });
    });
  });

  // --- Extract article paragraphs ---
  function extractParagraphs() {
    // Try specific selectors first (classic NHK domains)
    const selectors = [
      ".content--detail-body p",
      "#news_textbody p",
      "article p",
      ".body-text p",
    ];
    for (const sel of selectors) {
      const texts = textsFromNodes(document.querySelectorAll(sel));
      if (texts.length > 0) return texts;
    }

    // For React-based NHK: find the largest cluster of sibling <p> tags
    // which is most likely the article body
    const japanese = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/;
    const allP = Array.from(document.querySelectorAll("p"))
      .filter((p) => p.textContent.trim().length >= 20 && japanese.test(p.textContent));

    // Group by parent element
    const groups = new Map();
    for (const p of allP) {
      const parent = p.parentElement;
      if (!parent) continue;
      if (!groups.has(parent)) groups.set(parent, []);
      groups.get(parent).push(p);
    }

    // Pick the parent with the most <p> children
    let bestGroup = [];
    for (const pList of groups.values()) {
      if (pList.length > bestGroup.length) bestGroup = pList;
    }

    return bestGroup.map((p) => p.textContent.trim());
  }

  function textsFromNodes(nodes) {
    return Array.from(nodes)
      .map((n) => n.textContent.trim())
      .filter((t) => t.length > 0);
  }

  // --- Streaming overlay ---
  let overlayEl, panelEl, progressEl, resultsContainer;

  function showOverlayLoading(totalParagraphs) {
    const existing = document.getElementById("nhk-study-overlay");
    if (existing) existing.remove();

    overlayEl = document.createElement("div");
    overlayEl.id = "nhk-study-overlay";

    panelEl = document.createElement("div");
    panelEl.id = "nhk-study-panel";

    const close = document.createElement("button");
    close.className = "nhk-close";
    close.textContent = "\u00d7";
    close.addEventListener("click", () => overlayEl.remove());
    panelEl.appendChild(close);

    overlayEl.addEventListener("click", (e) => {
      if (e.target === overlayEl) overlayEl.remove();
    });

    const title = document.createElement("h2");
    title.textContent = "NHK Study \u2014 Analysis";
    panelEl.appendChild(title);

    progressEl = document.createElement("div");
    progressEl.className = "nhk-spinner";
    progressEl.textContent = `Analyzing ${totalParagraphs} paragraphs with Gemini\u2026`;
    panelEl.appendChild(progressEl);

    resultsContainer = document.createElement("div");
    panelEl.appendChild(resultsContainer);

    overlayEl.appendChild(panelEl);
    document.body.appendChild(overlayEl);
  }

  function hideProgress() {
    if (progressEl) progressEl.remove();
    progressEl = null;
  }

  function showError(msg) {
    if (!panelEl) return;
    hideProgress();
    const err = document.createElement("div");
    err.className = "nhk-error";
    err.textContent = msg;
    panelEl.appendChild(err);
  }

  function appendResults(results) {
    if (!resultsContainer) return;
    const arr = Array.isArray(results) ? results : [results];
    for (const item of arr) {
      resultsContainer.appendChild(renderSection(item));
    }
  }

  function showSaveButton() {
    if (!panelEl) return;
    const saveBtn = document.createElement("button");
    saveBtn.className = "nhk-save-btn";
    saveBtn.textContent = "Save for Later";
    saveBtn.addEventListener("click", () => {
      const entry = {
        title: document.title,
        url: location.href,
        date: new Date().toISOString(),
        results: allResults,
      };
      chrome.storage.local.get({ savedAnalyses: [] }, (store) => {
        store.savedAnalyses.push(entry);
        chrome.storage.local.set({ savedAnalyses: store.savedAnalyses }, () => {
          saveBtn.textContent = "Saved!";
          saveBtn.disabled = true;
        });
      });
    });
    panelEl.appendChild(saveBtn);
  }

  function renderSection(item) {
    const section = document.createElement("div");
    section.className = "nhk-para-section";

    const orig = document.createElement("div");
    orig.className = "nhk-original";
    orig.innerHTML = rubyify(item.annotated || item.original);
    section.appendChild(orig);

    const trans = document.createElement("div");
    trans.className = "nhk-translation";
    trans.textContent = item.translation;
    section.appendChild(trans);

    if (item.kanji && item.kanji.length > 0) {
      const kHead = document.createElement("div");
      kHead.className = "nhk-sub-heading";
      kHead.textContent = "Difficult Kanji";
      section.appendChild(kHead);

      const table = document.createElement("table");
      table.className = "nhk-kanji-table";
      const thead = document.createElement("thead");
      thead.innerHTML = "<tr><th>Kanji</th><th>Reading</th><th>Meaning</th></tr>";
      table.appendChild(thead);
      const tbody = document.createElement("tbody");
      for (const k of item.kanji) {
        const row = document.createElement("tr");
        row.innerHTML = `<td><ruby>${esc(k.kanji)}<rt>${esc(k.reading)}</rt></ruby></td><td>${esc(k.reading)}</td><td>${esc(k.meaning)}</td>`;
        tbody.appendChild(row);
      }
      table.appendChild(tbody);
      section.appendChild(table);
    }

    if (item.grammar && item.grammar.length > 0) {
      const gHead = document.createElement("div");
      gHead.className = "nhk-sub-heading";
      gHead.textContent = "Grammar Points";
      section.appendChild(gHead);

      const ul = document.createElement("ul");
      ul.className = "nhk-grammar-list";
      for (const g of item.grammar) {
        const li = document.createElement("li");
        li.innerHTML = `<strong>${esc(g.pattern)}</strong> \u2014 ${esc(g.explanation)}`;
        ul.appendChild(li);
      }
      section.appendChild(ul);
    }

    return section;
  }

  function esc(str) {
    const d = document.createElement("div");
    d.textContent = str || "";
    return d.innerHTML;
  }

  function rubyify(text) {
    if (!text) return "";
    const escaped = esc(text);
    return escaped.replace(/\{([^|}]+)\|([^}]+)\}/g, "<ruby>$1<rt>$2</rt></ruby>");
  }
})();
