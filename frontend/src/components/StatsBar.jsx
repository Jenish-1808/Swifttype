// src/components/StatsBar.jsx
export default function StatsBar({ started, liveWpm, liveAcc, cntOk, cntErr, timeLeft, timeLimit }) {
  const stats = [
    { val: started?liveWpm:"—",           label:"wpm",      glow:true  },
    { val: started?`${liveAcc}%`:"—",     label:"accuracy", glow:true  },
    { val: cntOk,                          label:"correct",  glow:false },
    { val: cntErr,                         label:"errors",   glow:false },
    { val: started?`${timeLeft}s`:`${timeLimit}s`, label:"time", glow:false },
  ];
  return (
    <div className="tt-statsbar">
      {stats.map(({val,label,glow}) => (
        <div key={label} className="tt-stat">
          <span className={`tt-stat-val${glow?"":" dim"}`}>{val}</span>
          <span className="tt-stat-label">{label}</span>
        </div>
      ))}
    </div>
  );
}
