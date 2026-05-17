// src/components/ControlsBar.jsx
import { TIME_OPTIONS, CATEGORY_OPTIONS } from "../constants/wordLists";

const DIFFS = ["easy","medium","hard"];

export default function ControlsBar({
  difficulty,
  category,
  timeLimit,
  onDifficulty,
  onCategory,
  onTime,
}) {
  return (
    <div className="tt-controls">
      <span className="tt-ctrl-label">category</span>
      {CATEGORY_OPTIONS.map(c => (
        <button key={c} className={`tt-chip${category===c?" active":""}`}
          onClick={e=>{e.stopPropagation();onCategory(c);}}>
          {c}
        </button>
      ))}
      <div className="tt-sep"/>
      <span className="tt-ctrl-label">mode</span>
      {DIFFS.map(d => (
        <button key={d} className={`tt-chip${difficulty===d?" active":""}`}
          onClick={e=>{e.stopPropagation();onDifficulty(d);}}>
          {d}
        </button>
      ))}
      <div className="tt-sep"/>
      <span className="tt-ctrl-label">time</span>
      {TIME_OPTIONS.map(t => (
        <button key={t} className={`tt-chip${timeLimit===t?" active":""}`}
          onClick={e=>{e.stopPropagation();onTime(t);}}>
          {t}s
        </button>
      ))}
    </div>
  );
}
