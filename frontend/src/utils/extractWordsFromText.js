// src/utils/extractWordsFromText.js
// Client-side word extraction (mirrors backend paste logic) for offline / API fallback.
import { DEFAULTS } from "../constants/wordLists";
import { generateWords } from "./calculations";

/** Pull unique lowercase words from pasted prose or code. */
export function extractWordsFromText(text, maxCount = DEFAULTS.wordCount) {
  const s = String(text).replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  const clean = s.replace(/[^a-z\s]/g, " ");
  const seen = new Set();
  const out = [];
  for (const t of clean.split(/\s+/)) {
    if (t.length < 2 || t.length > 24) continue;
    if (!/^[a-z]+$/.test(t)) continue;
    if (seen.has(t)) continue;
    seen.add(t);
    out.push(t);
    if (out.length >= maxCount) break;
  }
  return out;
}

/**
 * Merge API (or empty) result with re-parsed paste + random filler up to targetCount.
 */
export function ensurePracticeWordCount(seedWords, text, targetCount = DEFAULTS.wordCount) {
  const out = [];
  const seen = new Set();

  const push = (w) => {
    if (out.length >= targetCount) return;
    if (!w || typeof w !== "string") return;
    const x = w.toLowerCase().replace(/[^a-z]/g, "");
    if (x.length < 2 || x.length > 24) return;
    if (seen.has(x)) return;
    seen.add(x);
    out.push(x);
  };

  for (const w of seedWords || []) push(w);
  if (out.length >= targetCount) return out.slice(0, targetCount);

  for (const w of extractWordsFromText(text, targetCount)) push(w);
  if (out.length >= targetCount) return out.slice(0, targetCount);

  let guard = 0;
  while (out.length < targetCount && guard++ < 600) {
    push(generateWords(DEFAULTS.difficulty, 1, DEFAULTS.category)[0]);
  }
  return out.slice(0, targetCount);
}
