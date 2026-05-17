// src/services/api.js
// ─────────────────────────────────────────────────────────────────────────────
// All HTTP calls to the Django backend live here.
// The React proxy setting in package.json forwards /api/* → Django
// so no CORS issues in development. In production, same-origin.
// ─────────────────────────────────────────────────────────────────────────────

import { getAccessToken, refreshAccessToken, clearTokens } from "./auth";

const BASE = "/api";

async function request(path, options = {}, _retried = false) {
  const token = getAccessToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token && { Authorization: `Bearer ${token}` }),
  };

  const res = await fetch(`${BASE}${path}`, {
    headers: {
      ...headers,
      ...options.headers,
    },
    ...options,
  });

  // Handle 401 Unauthorized — try token refresh once
  if (res.status === 401 && !_retried) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      // Retry with the new token
      return request(path, options, true);
    } else {
      // Refresh failed — force re-login
      clearTokens();
      window.location.reload();
      return;
    }
  }

  if (!res.ok) throw new Error(`API ${path} -> ${res.status}`);
  return res.json();
}

// ── Words ─────────────────────────────────────────────────────────────────────
export async function fetchWords(
  difficulty = "medium",
  count = 80,
  practice = false,
  category = "other",
  opts = {}
) {
  const adaptive = opts.adaptive ? "true" : "false";
  const exam = opts.exam ? "true" : "false";
  const data = await request(
    `/words/?difficulty=${difficulty}&count=${count}&practice=${practice}&category=${category}&adaptive=${adaptive}&exam=${exam}`
  );
  return data.words;
}

/** Lightweight ping for header status (no throw on failure). */
export async function pingWordsApi() {
  try {
    const res = await fetch(
      `${BASE}/words/?difficulty=medium&count=1&category=other&adaptive=false&exam=false&practice=false`
    );
    return res.ok;
  } catch {
    return false;
  }
}

// ── Save result + get AI feedback ─────────────────────────────────────────────
export async function saveResult(payload) {
  return request("/results/", { method: "POST", body: JSON.stringify(payload) });
}

// ── History ───────────────────────────────────────────────────────────────────
export async function fetchHistory(limit = 20) {
  const data = await request(`/history/?limit=${limit}`);
  return data.history;
}

// ── Mistakes ──────────────────────────────────────────────────────────────────
export async function fetchMistakes(limit = 20) {
  const data = await request(`/mistakes/?limit=${limit}`);
  return data.mistakes;
}

// ── AI: themed word set ───────────────────────────────────────────────────────
export async function fetchAiWordSet(theme, difficulty, count = 80) {
  const data = await request("/ai/wordset/", {
    method: "POST",
    body: JSON.stringify({ theme, difficulty, count }),
  });
  return data.words;
}

// ── AI: extract words from pasted text ────────────────────────────────────────
export async function extractWordsFromPaste(text, count = 80) {
  const data = await request("/ai/extract-words/", {
    method: "POST",
    body: JSON.stringify({ text, count }),
  });
  if (!Array.isArray(data.words)) throw new Error("Invalid extract response");
  return data.words;
}

// ── Leaderboard ───────────────────────────────────────────────────────────────
export async function fetchLeaderboard(difficulty = "medium") {
  const data = await request(`/leaderboard/?difficulty=${difficulty}`);
  return data.leaderboard;
}
