// src/components/Leaderboard.jsx
import { useState, useEffect } from "react";
import { fetchLeaderboard } from "../services/api";
import "../styles/Sidebar.css";

const DIFFS = ["easy","medium","hard"];

export default function Leaderboard() {
  const [diff,    setDiff]    = useState("medium");
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState("");

  function formatAgo(ts) {
    if (!ts) return "now";
    const secs = Math.max(1, Math.floor((Date.now() - new Date(ts).getTime()) / 1000));
    if (secs < 60) return `${secs}s ago`;
    const mins = Math.floor(secs / 60);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  }

  useEffect(() => {
    setLoading(true);
    setError("");
    fetchLeaderboard(diff)
      .then(data => setEntries(data))
      .catch(() => {
        setEntries([]);
        setError("Could not load leaderboard. Check backend connection.");
      })
      .finally(() => setLoading(false));
  }, [diff]);

  const maxWpm = Math.max(...entries.map(e => e.wpm), 1);
  const top = entries[0];

  return (
    <div className="tt-leaderboard-wrap">
      <div className="tt-leaderboard-head">
        <h2>Global Leaderboard</h2>
        <p>Track top typing speed by difficulty level.</p>
      </div>
      <div className="tt-leaderboard-tabs">
        {DIFFS.map(d => (
          <button key={d} className={`tt-chip${diff===d?" active":""}`}
            onClick={() => setDiff(d)}>
            {d}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="tt-loading"><div className="tt-spinner"/>Loading...</div>
      ) : error ? (
        <div className="tt-state-card tt-state-error">{error}</div>
      ) : entries.length === 0 ? (
        <div className="tt-state-card">
          No scores yet — be the first!
        </div>
      ) : (
        <>
          <div className="tt-leaderboard-hero">
            <div className="tt-leaderboard-hero-badge">Top score</div>
            <div className="tt-leaderboard-hero-metric">{top?.wpm ?? 0}<span>WPM</span></div>
            <div className="tt-leaderboard-hero-sub">Accuracy {top?.accuracy ?? 0}% · Difficulty {diff}</div>
          </div>
          <div className="tt-leaderboard-list">
          {entries.map((e, i) => (
            <div key={i} className="tt-leaderboard-row" style={{animationDelay:`${i * 0.04}s`}}>
              <span className={`tt-leaderboard-rank${i < 3 ? " podium" : ""}`}>{i + 1}</span>
              <span className="tt-leaderboard-wpm">{e.wpm}</span>
              <div className="tt-leaderboard-bar-wrap">
                <div className="tt-leaderboard-bar" style={{width:`${(e.wpm/maxWpm)*100}%`}}/>
              </div>
              <span className="tt-leaderboard-acc">{e.accuracy}%</span>
              <div className="tt-leaderboard-meta">
                <span className="tt-leaderboard-unit">top {i + 1}</span>
                <span className="tt-leaderboard-time">{formatAgo(e.created_at)}</span>
              </div>
            </div>
          ))}
          </div>
        </>
      )}
    </div>
  );
}
