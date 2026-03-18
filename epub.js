// Minimal EPUB3 generator with built-in ZIP (no dependencies)
// Produces .epub files compatible with Apple Books

function generateEPUB(entry, type) {
  const isNHK = type === "nhk";
  const rawTitle = entry.title || (isNHK ? "NHK Article" : "Reuters Article");
  const title = truncate(rawTitle, 20);
  const date = new Date(entry.date).toISOString();
  const url = entry.url || "";
  const results = Array.isArray(entry.results) ? entry.results : [entry.results];
  const accentColor = isNHK ? "#1a73e8" : "#e05a00";

  const files = [];

  // 1. mimetype (must be first, uncompressed)
  files.push({ name: "mimetype", data: str2bytes("application/epub+zip"), store: true });

  // 2. META-INF/container.xml
  files.push({
    name: "META-INF/container.xml",
    data: str2bytes(`<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`),
  });

  // 3. content.opf
  const uid = "epub-" + Date.now();
  files.push({
    name: "OEBPS/content.opf",
    data: str2bytes(`<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="uid">${escXML(uid)}</dc:identifier>
    <dc:title>${escXML(title)}</dc:title>
    <dc:language>${isNHK ? "ja" : "en"}</dc:language>
    <dc:date>${escXML(date)}</dc:date>
    <meta property="dcterms:modified">${escXML(date.replace(/\.\d+Z$/, "Z"))}</meta>
  </metadata>
  <manifest>
    <item id="style" href="style.css" media-type="text/css"/>
    <item id="chapter" href="chapter.xhtml" media-type="application/xhtml+xml" properties="scripted"/>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
  </manifest>
  <spine>
    <itemref idref="chapter"/>
  </spine>
</package>`),
  });

  // 4. nav.xhtml (required for EPUB3)
  files.push({
    name: "OEBPS/nav.xhtml",
    data: str2bytes(`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head><title>Navigation</title></head>
<body>
  <nav epub:type="toc">
    <ol><li><a href="chapter.xhtml">${escXML(title)}</a></li></ol>
  </nav>
</body>
</html>`),
  });

  // 5. style.css (mobile-optimized)
  files.push({
    name: "OEBPS/style.css",
    data: str2bytes(`
body {
  font-family: -apple-system, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif;
  margin: 1em;
  padding: 0;
  color: #222;
  line-height: 1.8;
  font-size: 1em;
}
h1 {
  font-size: 1.3em;
  margin-bottom: 0.2em;
  line-height: 1.3;
}
.meta {
  font-size: 0.8em;
  color: #888;
  margin-bottom: 1.5em;
}
.section {
  margin-bottom: 2em;
  padding-bottom: 1.5em;
  border-bottom: 1px solid #ddd;
}
.section:last-of-type {
  border-bottom: none;
}
.original-label, .translation-label {
  font-size: 0.75em;
  font-weight: bold;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #999;
  margin-bottom: 0.3em;
}
.original {
  background-color: #f5f5f5;
  padding: 0.8em;
  border-radius: 0.3em;
  margin-bottom: 0.8em;
  line-height: 2.4;
  font-size: 1.1em;
}
.translation {
  padding: 0.8em;
  margin-bottom: 1em;
  font-size: 1em;
  line-height: 1.7;
}
${isNHK ? `.translation { color: #333; }` : `.translation {
  background-color: #fff8f0;
  border-radius: 0.3em;
  line-height: 2.4;
  font-size: 1.1em;
}`}
ruby { ruby-position: over; }
rt {
  font-size: 0.5em;
  color: #777;
}
.sub-heading {
  font-weight: bold;
  font-size: 0.8em;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: ${accentColor};
  margin: 0.8em 0 0.3em;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9em;
  margin-bottom: 0.8em;
}
th {
  text-align: left;
  font-weight: 600;
  padding: 0.3em 0.5em 0.3em 0;
  border-bottom: 1px solid #ccc;
  font-size: 0.85em;
  color: #666;
}
td {
  padding: 0.3em 0.5em 0.3em 0;
  border-bottom: 1px solid #eee;
}
table ruby rt { font-size: 0.6em; }
.grammar-item {
  margin-bottom: 0.5em;
  font-size: 0.9em;
  line-height: 1.6;
}
.grammar-item strong {
  color: ${accentColor};
}
`),
  });

  // 6. chapter.xhtml (the content)
  let body = "";
  for (const item of results) {
    body += `<div class="section">\n`;

    if (isNHK) {
      body += `<div class="original-label">Original</div>\n`;
      body += `<div class="original">${rubyifyXML(item.annotated || item.original)}</div>\n`;
      body += `<div class="translation-label">Translation</div>\n`;
      body += `<div class="translation">${escXML(item.translation)}</div>\n`;
    } else {
      body += `<div class="original-label">English</div>\n`;
      body += `<div class="original">${escXML(item.original)}</div>\n`;
      body += `<div class="translation-label">Japanese</div>\n`;
      body += `<div class="translation">${rubyifyXML(item.annotated || item.translation)}</div>\n`;
    }

    // Vocabulary / Kanji
    const vocabList = isNHK ? item.kanji : item.vocabulary;
    const vocabLabel = isNHK ? "Difficult Kanji" : "Key Vocabulary";
    const cols = isNHK
      ? ["Kanji", "Reading", "Meaning"]
      : ["Japanese", "Reading", "English"];

    if (vocabList && vocabList.length > 0) {
      body += `<div class="sub-heading">${vocabLabel}</div>\n<table><thead><tr>`;
      for (const c of cols) body += `<th>${c}</th>`;
      body += `</tr></thead><tbody>\n`;
      for (const v of vocabList) {
        const word = isNHK ? v.kanji : v.word;
        const reading = v.reading;
        const meaning = v.meaning;
        body += `<tr><td><ruby>${escXML(word)}<rt>${escXML(reading)}</rt></ruby></td><td>${escXML(reading)}</td><td>${escXML(meaning)}</td></tr>\n`;
      }
      body += `</tbody></table>\n`;
    }

    if (item.grammar && item.grammar.length > 0) {
      body += `<div class="sub-heading">Grammar Points</div>\n`;
      for (const g of item.grammar) {
        body += `<div class="grammar-item"><strong>${escXML(g.pattern)}</strong> — ${escXML(g.explanation)}</div>\n`;
      }
    }

    body += `</div>\n`;
  }

  const chapterXHTML = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${isNHK ? "ja" : "en"}">
<head>
  <meta charset="UTF-8"/>
  <title>${escXML(title)}</title>
  <link rel="stylesheet" type="text/css" href="style.css"/>
</head>
<body>
  <h1>${escXML(title)}</h1>
  <div class="meta">${escXML(new Date(entry.date).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }))}${url ? " — " + escXML(url) : ""}</div>
${body}
</body>
</html>`;

  files.push({ name: "OEBPS/chapter.xhtml", data: str2bytes(chapterXHTML) });

  // Build ZIP and trigger download
  const zipData = buildZIP(files);
  const blob = new Blob([zipData], { type: "application/epub+zip" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  const safeName = title.replace(/[^a-zA-Z0-9\u3000-\u9FFF\u3040-\u30FF]+/g, "_").substring(0, 20);
  a.download = safeName + ".epub";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(a.href);
}

// --- Helpers ---

function truncate(str, max) {
  if (str.length <= max) return str;
  return str.substring(0, max).replace(/[\s\-|—]+\S*$/, "") + "…";
}

function escXML(str) {
  return (str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function rubyifyXML(text) {
  if (!text) return "";
  const escaped = escXML(text);
  return escaped.replace(/\{([^|}]+)\|([^}]+)\}/g, "<ruby>$1<rt>$2</rt></ruby>");
}

function str2bytes(str) {
  return new TextEncoder().encode(str);
}

// --- Minimal ZIP builder (STORE only, no compression) ---

function buildZIP(files) {
  const entries = [];
  let offset = 0;

  // Local file headers + data
  const parts = [];
  for (const f of files) {
    const nameBytes = str2bytes(f.name);
    const data = f.data;

    // Local file header
    const header = new ArrayBuffer(30);
    const hv = new DataView(header);
    hv.setUint32(0, 0x04034b50, true);   // signature
    hv.setUint16(4, 20, true);            // version needed
    hv.setUint16(6, 0, true);             // flags
    hv.setUint16(8, 0, true);             // compression: STORE
    hv.setUint16(10, 0, true);            // mod time
    hv.setUint16(12, 0, true);            // mod date
    hv.setUint32(14, crc32(data), true);  // CRC-32
    hv.setUint32(18, data.length, true);  // compressed size
    hv.setUint32(22, data.length, true);  // uncompressed size
    hv.setUint16(26, nameBytes.length, true); // name length
    hv.setUint16(28, 0, true);            // extra length

    const localHeader = new Uint8Array(header);
    parts.push(localHeader, nameBytes, data);

    entries.push({
      nameBytes,
      data,
      offset,
    });

    offset += 30 + nameBytes.length + data.length;
  }

  // Central directory
  const centralStart = offset;
  const centralParts = [];
  for (const e of entries) {
    const ch = new ArrayBuffer(46);
    const cv = new DataView(ch);
    cv.setUint32(0, 0x02014b50, true);    // signature
    cv.setUint16(4, 20, true);             // version made by
    cv.setUint16(6, 20, true);             // version needed
    cv.setUint16(8, 0, true);              // flags
    cv.setUint16(10, 0, true);             // compression
    cv.setUint16(12, 0, true);             // mod time
    cv.setUint16(14, 0, true);             // mod date
    cv.setUint32(16, crc32(e.data), true); // CRC-32
    cv.setUint32(20, e.data.length, true); // compressed size
    cv.setUint32(24, e.data.length, true); // uncompressed size
    cv.setUint16(28, e.nameBytes.length, true); // name length
    cv.setUint16(30, 0, true);             // extra length
    cv.setUint16(32, 0, true);             // comment length
    cv.setUint16(34, 0, true);             // disk number
    cv.setUint16(36, 0, true);             // internal attrs
    cv.setUint32(38, 0, true);             // external attrs
    cv.setUint32(42, e.offset, true);      // local header offset

    centralParts.push(new Uint8Array(ch), e.nameBytes);
    offset += 46 + e.nameBytes.length;
  }

  const centralSize = offset - centralStart;

  // End of central directory
  const eocd = new ArrayBuffer(22);
  const ev = new DataView(eocd);
  ev.setUint32(0, 0x06054b50, true);       // signature
  ev.setUint16(4, 0, true);                 // disk number
  ev.setUint16(6, 0, true);                 // central dir disk
  ev.setUint16(8, entries.length, true);     // entries on disk
  ev.setUint16(10, entries.length, true);    // total entries
  ev.setUint32(12, centralSize, true);       // central dir size
  ev.setUint32(16, centralStart, true);      // central dir offset
  ev.setUint16(20, 0, true);                // comment length

  // Concatenate all parts
  const allParts = [...parts, ...centralParts, new Uint8Array(eocd)];
  const totalSize = allParts.reduce((s, p) => s + p.length, 0);
  const result = new Uint8Array(totalSize);
  let pos = 0;
  for (const p of allParts) {
    result.set(p, pos);
    pos += p.length;
  }
  return result;
}

// CRC-32 lookup table
const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    t[i] = c;
  }
  return t;
})();

function crc32(data) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < data.length; i++) {
    crc = crcTable[(crc ^ data[i]) & 0xFF] ^ (crc >>> 8);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
