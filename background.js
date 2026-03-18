const DEFAULT_MODEL = "gemini-2.0-flash";
const API_BASE = "https://generativelanguage.googleapis.com/v1beta/models/";
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "analyze") {
    handleAnalyze(message.paragraphs).then(sendResponse);
    return true;
  }
  if (message.type === "openTab") {
    const url = chrome.runtime.getURL("results.html");
    chrome.storage.local.set({ lastResults: message.results }, () => {
      chrome.tabs.create({ url });
    });
  }
});

async function handleAnalyze(paragraphs) {
  const { geminiApiKey, geminiModel } = await chrome.storage.sync.get(["geminiApiKey", "geminiModel"]);
  if (!geminiApiKey) {
    return { error: "No API key configured. Please set your Gemini API key in the extension settings." };
  }
  const model = geminiModel || DEFAULT_MODEL;

  try {
    const results = await analyzeAll(paragraphs, geminiApiKey, model);
    return { results };
  } catch (err) {
    return { error: err.message };
  }
}

async function analyzeAll(paragraphs, apiKey, model) {
  const prompt = buildPrompt(paragraphs);
  const url = `${API_BASE}${model}:generateContent?key=${apiKey}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${body}`);
  }

  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("No response from Gemini.");
  }

  return parseJSON(text);
}

function parseJSON(text) {
  // Strip markdown code fences if present
  let clean = text.trim();
  if (clean.startsWith("```")) {
    clean = clean.replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
  }
  // Find the JSON array boundaries in case of trailing junk
  const start = clean.indexOf("[");
  const end = clean.lastIndexOf("]");
  if (start !== -1 && end !== -1 && end > start) {
    clean = clean.slice(start, end + 1);
  }
  return JSON.parse(clean);
}

function buildPrompt(paragraphs) {
  const numbered = paragraphs.map((p, i) => `[${i + 1}] ${p}`).join("\n\n");
  return `You are a Japanese language tutor. Analyze the following Japanese news article paragraphs for an intermediate learner.

For each paragraph, provide:
1. The original text with furigana annotations. Use the format {kanji|reading} for ALL kanji words/compounds in the sentence. For example: {衆議院|しゅうぎいん}{選挙|せんきょ}で{自民党|じみんとう}が. Annotate every kanji, not just difficult ones.
2. An accurate English translation.
3. A list of difficult kanji (include the kanji compound or single kanji, its reading in hiragana, and English meaning). Focus on intermediate-to-advanced level kanji.
4. Notable grammar points with pattern and explanation suitable for a Japanese learner.

Return a JSON array where each element corresponds to a paragraph and has this shape:
{
  "original": "the original Japanese text (no annotations)",
  "annotated": "the text with {kanji|reading} annotations on all kanji",
  "translation": "English translation",
  "kanji": [ { "kanji": "漢字", "reading": "かんじ", "meaning": "kanji / Chinese characters" } ],
  "grammar": [ { "pattern": "〜ている", "explanation": "Describes an ongoing state or habitual action." } ]
}

Return ONLY the JSON array, no other text.

Paragraphs:

${numbered}`;
}
