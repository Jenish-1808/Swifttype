// src/components/Sidebar.jsx
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { fetchMistakes, fetchHistory, extractWordsFromPaste } from "../services/api";
import { DEFAULTS } from "../constants/wordLists";
import { ensurePracticeWordCount } from "../utils/extractWordsFromText";
import "../styles/Sidebar.css";

function letterHeatFromMistakes(mistakes) {
  const counts = {};
  for (const m of mistakes) {
    const t = String(m.target || "").toLowerCase();
    const y = String(m.typed_as || "").toLowerCase();
    const mult = Math.max(1, Number(m.count) || 1);
    const len = Math.max(t.length, y.length);
    for (let i = 0; i < len; i++) {
      const tc = t[i];
      if (tc && tc !== y[i] && /[a-z]/.test(tc)) {
        counts[tc] = (counts[tc] || 0) + mult;
      }
    }
  }
  return counts;
}

// ── AI Feedback Panel ─────────────────────────────────────────────────────────
export function AiFeedbackPanel({ savedResult }) {
  if (!savedResult) {
    return (
      <div className="tt-side-card tt-ai-card">
        <div className="tt-side-title"><span className="tt-side-title-icon">🤖</span>AI Coach</div>
        <div className="tt-mistake-empty">Complete a test to get AI feedback</div>
      </div>
    );
  }

  const { feedback } = savedResult;
  if (!feedback) return null;
  const focusWords = [...new Set(feedback.focus_words || [])];

  return (
    <div className="tt-side-card tt-ai-card" style={{animation:"fadeIn 0.5s ease both"}}>
      <div className="tt-side-title"><span className="tt-side-title-icon">🤖</span>AI Coach</div>
      <div className="tt-side-subtitle">Summary, next step, and words to drill</div>

      {feedback.summary ? (
        <div className="tt-ai-section">
          <div className="tt-ai-tip-label">Summary</div>
          <p className="tt-ai-summary">{feedback.summary}</p>
        </div>
      ) : null}

      {feedback.tip ? (
        <div className="tt-ai-section">
          <div className="tt-ai-tip-label">Next step</div>
          <div className="tt-ai-tip">{feedback.tip}</div>
        </div>
      ) : null}

      {focusWords.length > 0 ? (
        <div className="tt-ai-section">
          <div className="tt-ai-tip-label" style={{marginBottom:6}}>Focus words</div>
          <div className="tt-ai-focus">
            {focusWords.map(w => (
              <span key={w} className="tt-ai-focus-word">{w}</span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

// ── Paste → practice words ────────────────────────────────────────────────────
export function PastePracticePanel({ onInjectWords }) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [ok, setOk] = useState("");
  const taRef = useRef(null);
  const textRef = useRef("");
  const loadingRef = useRef(false);
  textRef.current = text;
  loadingRef.current = loading;

  const runExtract = useCallback(async () => {
    const trimmed = textRef.current.trim();
    if (!trimmed || loadingRef.current) return;
    setLoading(true);
    setOk("");
    const n = DEFAULTS.wordCount;
    try {
      const apiWords = await extractWordsFromPaste(trimmed, n);
      const words = ensurePracticeWordCount(apiWords, trimmed, n);
      onInjectWords(words);
      setText("");
      setOk(`${words.length} words ready — click the word area and start typing.`);
    } catch {
      const words = ensurePracticeWordCount([], trimmed, n);
      onInjectWords(words);
      setText("");
      setOk(`${words.length} words from your paste (local extract — server unavailable).`);
    } finally {
      setLoading(false);
    }
  }, [onInjectWords]);

  useEffect(() => {
    const el = taRef.current;
    if (!el) return;
    const isSubmitCombo = (e) => {
      if (!e.ctrlKey && !e.metaKey) return false;
      return e.key === "Enter" || e.code === "Enter" || e.code === "NumpadEnter";
    };
    const onKeyDown = (e) => {
      if (!isSubmitCombo(e)) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      void runExtract();
    };
    el.addEventListener("keydown", onKeyDown, { capture: true });
    return () => el.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [runExtract]);

  const clearAll = useCallback(() => {
    setText("");
    setOk("");
  }, []);

  return (
    <div className="tt-side-card tt-paste-card">
      <div className="tt-paste-head">
        <div className="tt-paste-icon" aria-hidden>📋</div>
        <div className="tt-paste-head-text">
          <div className="tt-paste-title">Paste to practice</div>
          <p className="tt-paste-tagline">Turn notes or code into a typing round</p>
        </div>
      </div>

      <label className="tt-paste-label" htmlFor="tt-paste-input">Source text</label>
      <textarea
        ref={taRef}
        id="tt-paste-input"
        className="tt-paste-area"
        value={text}
        onChange={(e) => { setOk(""); setText(e.target.value); }}
        placeholder="README, lecture notes, code snippet…"
        rows={5}
        spellCheck="false"
        autoComplete="off"
      />
      <div className="tt-paste-meta">
        {text.length > 0 ? `${text.length.toLocaleString()} characters` : " "}
      </div>

      <div className="tt-paste-actions">
        <button type="button" className="tt-paste-secondary" onClick={clearAll} disabled={loading}>
          Clear
        </button>
        <button type="button" className="tt-paste-primary" onClick={() => void runExtract()} disabled={loading || !text.trim()}>
          {loading ? "Building…" : "Build list"}
        </button>
      </div>
      <p className="tt-paste-hint"><kbd>Ctrl</kbd>+<kbd>Enter</kbd> to build</p>

      {ok ? <div className="tt-paste-banner tt-paste-banner--ok" role="status">{ok}</div> : null}
    </div>
  );
}

// ── Frequent Mistakes + letter heatmap ───────────────────────────────────────
export function MistakesPanel({ refreshKey }) {
  const [mistakes, setMistakes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    fetchMistakes(25)
      .then(data => setMistakes(data))
      .catch(() => {
        setMistakes([]);
        setError("Could not load mistakes.");
      })
      .finally(() => setLoading(false));
  }, [refreshKey]);

  const topFive = mistakes.slice(0, 5);
  const totalMistakes = topFive.reduce((sum, item) => sum + (item.count || 0), 0);

  const heat = useMemo(() => letterHeatFromMistakes(mistakes), [mistakes]);
  const heatBars = useMemo(() => {
    return Object.entries(heat)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [heat]);
  const maxHeat = Math.max(...heatBars.map(([, v]) => v), 1);

  return (
    <div className="tt-side-card">
      <div className="tt-side-title"><span className="tt-side-title-icon">⚠️</span>Top mistakes</div>
      <div className="tt-side-subtitle">
        {topFive.length > 0 ? `${totalMistakes} repeats in top 5` : "Your error patterns will appear here"}
      </div>
      {loading
        ? <div className="tt-mistake-empty">Loading…</div>
        : error
        ? <div className="tt-mistake-empty">{error}</div>
        : topFive.length === 0
        ? <div className="tt-mistake-empty">No mistakes yet — keep typing!</div>
        : (
          <div className="tt-mistake-list">
            {topFive.map((m, i) => (
              <div key={i} className="tt-mistake-row">
                <div className="tt-mistake-words">
                  <span className="tt-mistake-target">{m.target}</span>
                  <span className="tt-mistake-arrow">→</span>
                  <span className="tt-mistake-typed">{m.typed_as}</span>
                </div>
                <span className="tt-mistake-count">×{m.count}</span>
              </div>
            ))}
          </div>
        )}
      {heatBars.length > 0 && (
        <div className="tt-heatmap">
          <div className="tt-ai-tip-label" style={{marginTop:12}}>Letter pressure</div>
          <div className="tt-heatmap-bars">
            {heatBars.map(([ch, val]) => (
              <div key={ch} className="tt-heatmap-cell">
                <span className="tt-heatmap-ch">{ch}</span>
                <div className="tt-heatmap-bar-wrap">
                  <div className="tt-heatmap-bar" style={{height:`${(val / maxHeat) * 100}%`}} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── History Panel ─────────────────────────────────────────────────────────────
export function HistoryPanel({ refreshKey }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    fetchHistory(5)
      .then(data => setHistory(data))
      .catch(() => {
        setHistory([]);
        setError("Could not load recent tests.");
      })
      .finally(() => setLoading(false));
  }, [refreshKey]);

  const maxWpm = Math.max(...history.map(h => h.wpm), 1);
  const avgWpm = history.length ? Math.round(history.reduce((sum, item) => sum + item.wpm, 0) / history.length) : 0;

  return (
    <div className="tt-side-card">
      <div className="tt-side-title"><span className="tt-side-title-icon">📈</span>Recent tests</div>
      <div className="tt-side-subtitle">
        {history.length > 0 ? `Average ${avgWpm} WPM · last ${history.length} runs` : "Run tests to build your trend"}
      </div>
      {loading
        ? <div className="tt-mistake-empty">Loading last 5 tests…</div>
        : error
        ? <div className="tt-mistake-empty">{error}</div>
        : history.length === 0
        ? <div className="tt-mistake-empty">No history yet</div>
        : (
          <div className="tt-history-list">
            {history.map((h, i) => (
              <div key={i} className="tt-history-row">
                <span className="tt-history-wpm">{h.wpm}</span>
                <div className="tt-history-bar-wrap">
                  <div className="tt-history-bar" style={{width:`${(h.wpm/maxWpm)*100}%`}}/>
                </div>
                <span className="tt-history-acc">{h.accuracy}%</span>
              </div>
            ))}
          </div>
        )
      }
    </div>
  );
}
