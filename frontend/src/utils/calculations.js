// src/utils/calculations.js
import { WORD_LISTS, CATEGORY_WORD_LISTS, DEFAULTS } from "../constants/wordLists";
import { GRADE_THRESHOLDS, GRADE_COLORS, GRADE_LABELS } from "../constants/grades";

export function generateWords(
  difficulty = DEFAULTS.difficulty,
  count = DEFAULTS.wordCount,
  category = DEFAULTS.category
) {
  const categoryLists = CATEGORY_WORD_LISTS[category] || WORD_LISTS;
  const list = categoryLists[difficulty] || WORD_LISTS[difficulty];
  return Array.from({ length: count }, () => list[Math.floor(Math.random() * list.length)]);
}

export function calculateWpm(correctWords, elapsedMs) {
  if (!elapsedMs || elapsedMs <= 0) return 0;
  return Math.round(correctWords / (elapsedMs / 1000 / 60));
}

export function calculateAccuracy(correctKs, totalKs) {
  if (!totalKs || totalKs <= 0) return 100;
  return Math.round((correctKs / totalKs) * 100);
}

export function getGrade(wpm) {
  const found = GRADE_THRESHOLDS.find(t => wpm >= t.minWpm) ?? GRADE_THRESHOLDS.at(-1);
  return { grade: found.grade, color: GRADE_COLORS[found.grade], label: GRADE_LABELS[found.grade] };
}

export function formatTime(seconds) {
  if (seconds < 60) return String(seconds);
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}
