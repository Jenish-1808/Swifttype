// src/components/TimerDisplay.jsx
import { formatTime } from "../utils/calculations";

export default function TimerDisplay({ timeLeft, timeLimit, started }) {
  const cls = timeLeft<=5?"danger":timeLeft<=15?"warn":"";
  return (
    <div className="tt-timer-wrap">
      <div className={`tt-timer ${cls}`}>{formatTime(started?timeLeft:timeLimit)}</div>
      <div className="tt-timer-sub">seconds remaining</div>
    </div>
  );
}
