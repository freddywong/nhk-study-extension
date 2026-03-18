document.addEventListener("DOMContentLoaded", () => {
  const list = document.getElementById("list");
  const clearAll = document.getElementById("clearAll");
  const goBack = document.getElementById("goBack");

  goBack.addEventListener("click", (e) => {
    e.preventDefault();
    history.back();
  });

  function render(analyses) {
    list.innerHTML = "";
    if (!analyses || analyses.length === 0) {
      list.innerHTML = '<div class="empty">No saved analyses yet.</div>';
      clearAll.style.display = "none";
      return;
    }
    clearAll.style.display = "";

    // Show newest first
    analyses.slice().reverse().forEach((entry, revIdx) => {
      const idx = analyses.length - 1 - revIdx;
      const el = document.createElement("div");
      el.className = "entry";

      const header = document.createElement("div");
      header.className = "entry-header";

      const titleSpan = document.createElement("span");
      titleSpan.className = "entry-title";
      titleSpan.textContent = entry.title || "Untitled";
      header.appendChild(titleSpan);

      const actions = document.createElement("div");
      actions.className = "entry-actions";

      const dateSpan = document.createElement("span");
      dateSpan.className = "entry-date";
      dateSpan.textContent = new Date(entry.date).toLocaleDateString(undefined, {
        year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
      });
      actions.appendChild(dateSpan);

      const delBtn = document.createElement("button");
      delBtn.className = "delete-btn";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        analyses.splice(idx, 1);
        chrome.storage.local.set({ savedAnalyses: analyses }, () => render(analyses));
      });
      const epubBtn = document.createElement("button");
      epubBtn.className = "epub-btn";
      epubBtn.textContent = "EPUB";
      epubBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        generateEPUB(entry, "nhk");
      });
      actions.appendChild(epubBtn);

      const pdfBtn = document.createElement("button");
      pdfBtn.className = "pdf-btn";
      pdfBtn.textContent = "PDF";
      pdfBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        chrome.storage.local.set({ printEntry: entry }, () => {
          chrome.tabs.create({ url: chrome.runtime.getURL("print.html") });
        });
      });
      actions.appendChild(pdfBtn);

      actions.appendChild(delBtn);
      header.appendChild(actions);

      const body = document.createElement("div");
      body.className = "entry-body";

      if (entry.url) {
        const link = document.createElement("a");
        link.href = entry.url;
        link.target = "_blank";
        link.textContent = entry.url;
        link.style.cssText = "display:block;margin-bottom:12px;font-size:13px;color:#1a73e8;";
        body.appendChild(link);
      }

      const results = Array.isArray(entry.results) ? entry.results : [entry.results];
      for (const item of results) {
        const section = document.createElement("div");
        section.className = "para-section";

        const orig = document.createElement("div");
        orig.className = "original";
        orig.innerHTML = rubyify(item.annotated || item.original);
        section.appendChild(orig);

        const trans = document.createElement("div");
        trans.className = "translation";
        trans.textContent = item.translation;
        section.appendChild(trans);

        if (item.kanji && item.kanji.length > 0) {
          const kHead = document.createElement("div");
          kHead.className = "sub-heading";
          kHead.textContent = "Difficult Kanji";
          section.appendChild(kHead);
          const table = document.createElement("table");
          table.innerHTML = "<thead><tr><th>Kanji</th><th>Reading</th><th>Meaning</th></tr></thead>";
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
          gHead.className = "sub-heading";
          gHead.textContent = "Grammar Points";
          section.appendChild(gHead);
          const ul = document.createElement("ul");
          ul.className = "grammar";
          for (const g of item.grammar) {
            const li = document.createElement("li");
            li.innerHTML = `<strong>${esc(g.pattern)}</strong> — ${esc(g.explanation)}`;
            ul.appendChild(li);
          }
          section.appendChild(ul);
        }

        body.appendChild(section);
      }

      header.addEventListener("click", () => {
        body.classList.toggle("open");
      });

      el.appendChild(header);
      el.appendChild(body);
      list.appendChild(el);
    });
  }

  clearAll.addEventListener("click", (e) => {
    e.preventDefault();
    if (confirm("Delete all saved analyses?")) {
      chrome.storage.local.set({ savedAnalyses: [] }, () => render([]));
    }
  });

  chrome.storage.local.get({ savedAnalyses: [] }, (data) => {
    render(data.savedAnalyses);
  });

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
});
