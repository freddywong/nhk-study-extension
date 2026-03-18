document.addEventListener("DOMContentLoaded", () => {
  const container = document.getElementById("content");

  chrome.storage.local.get("lastResults", (data) => {
    const results = data.lastResults;
    if (!results || (Array.isArray(results) && results.length === 0)) {
      container.innerHTML = '<div class="empty">No results found.</div>';
      return;
    }

    container.innerHTML = "";
    const arr = Array.isArray(results) ? results : [results];

    // Save button at top
    const saveBtn = document.createElement("button");
    saveBtn.textContent = "Save for Later";
    saveBtn.style.cssText = "display:block;margin:0 auto 24px;padding:10px 24px;font-size:14px;font-weight:600;background:#2e7d32;color:#fff;border:none;border-radius:6px;cursor:pointer;";
    saveBtn.addEventListener("click", () => {
      const entry = {
        title: "NHK Article",
        url: "",
        date: new Date().toISOString(),
        results: results,
      };
      chrome.storage.local.get({ savedAnalyses: [] }, (store) => {
        store.savedAnalyses.push(entry);
        chrome.storage.local.set({ savedAnalyses: store.savedAnalyses }, () => {
          saveBtn.textContent = "Saved!";
          saveBtn.disabled = true;
          saveBtn.style.opacity = "0.6";
        });
      });
    });
    container.appendChild(saveBtn);

    for (const item of arr) {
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

      container.appendChild(section);
    }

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
