// src/utils/mistakeRunStats.js
/** Stats for one typing test: wrong target words + letters you missed vs target. */
export function computeThisRunMistakeStats(rows) {
  const letterCounts = {};
  const wrongWordsOrdered = [];
  const seenWords = new Set();

  for (const m of rows || []) {
    const target = String(m.target ?? "").trim().toLowerCase();
    const typedAs = String(m.typed_as ?? "").trim().toLowerCase();
    const weight = Math.max(1, Number(m.count) || 1);
    if (!target || !typedAs || target === typedAs) continue;

    if (!seenWords.has(target)) {
      seenWords.add(target);
      wrongWordsOrdered.push(target);
    }

    const maxLen = Math.max(target.length, typedAs.length);
    for (let i = 0; i < maxLen; i++) {
      const tChar = i < target.length ? target[i] : "";
      const yChar = i < typedAs.length ? typedAs[i] : "";
      if (tChar && tChar !== yChar && /[a-z]/.test(tChar)) {
        letterCounts[tChar] = (letterCounts[tChar] || 0) + weight;
      }
    }
  }

  const frequentLetters = Object.entries(letterCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([letter, count]) => ({ letter, count }));

  return {
    frequent_letters: frequentLetters,
    wrong_words_this_run: wrongWordsOrdered.slice(0, 15),
    top_letter: frequentLetters[0]?.letter ?? "",
  };
}
