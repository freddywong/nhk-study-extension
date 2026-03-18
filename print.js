document.addEventListener("DOMContentLoaded", () => {
  const container = document.getElementById("content");

  chrome.storage.local.get("printEntry", (data) => {
    const entry = data.printEntry;
    if (!entry) {
      container.textContent = "No data to print.";
      return;
    }

    // Title and meta
    const h1 = document.createElement("h1");
    const raw = entry.title || "NHK Article";
    h1.textContent = raw.length > 20 ? raw.substring(0, 20) + "…" : raw;
    container.appendChild(h1);

    const meta = document.createElement("div");
    meta.className = "meta";
    const date = new Date(entry.date).toLocaleDateString(undefined, {
      year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit",
    });
    meta.innerHTML = date + (entry.url ? ` &mdash; <a href="${esc(entry.url)}">${esc(entry.url)}</a>` : "");
    container.appendChild(meta);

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

      container.appendChild(section);
    }

    // Auto-trigger print dialog
    setTimeout(() => window.print(), 300);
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
