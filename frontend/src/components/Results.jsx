// src/components/Results.jsx
import { getGrade } from "../utils/calculations";
import { computeThisRunMistakeStats } from "../utils/mistakeRunStats";
import "../styles/Results.css";

export default function Results({
  wpm, accuracy, cntOk, cntErr, timeLimit, difficulty, savedResult, mistakesThisTest = [], onReset,
}) {
  const { grade, color, label } = getGrade(wpm);
  const feedback = savedResult?.feedback;
  const focusWords = [...new Set(feedback?.focus_words || [])];
  const thisRun = feedback?.this_run ?? computeThisRunMistakeStats(mistakesThisTest);
  const hasRunInsights =
    (thisRun?.frequent_letters?.length > 0) || (thisRun?.wrong_words_this_run?.length > 0);

  const stats = [
    { val:`${accuracy}%`, label:"accuracy"  },
    { val:cntOk,          label:"correct"   },
    { val:cntErr,         label:"errors"    },
    { val:`${timeLimit}s`,label:"duration"  },
    { val:difficulty,     label:"difficulty"},
  ];

  return (
    <div className="tt-results">
      <div className="tt-result-wrap">

        <div className="tt-result-card">
          <div className="tt-result-top">
            <div className="tt-grade-ring">
              <span className="tt-grade" style={{color,textShadow:`0 0 24px ${color}`}}>{grade}</span>
            </div>
            <div className="tt-result-headline">
              <p className="tt-result-subtitle">test complete · {label}</p>
              <div className="tt-result-wpm">{wpm}</div>
              <div className="tt-result-wpm-unit">words per minute</div>
            </div>
          </div>

          <div className="tt-divider"/>

          <div className="tt-stats-grid">
            {stats.map(({val,label:l}) => (
              <div key={l} className="tt-stat-cell">
                <span className="tt-stat-cell-val">{val}</span>
                <span className="tt-stat-cell-label">{l}</span>
              </div>
            ))}
          </div>

          <button className="tt-restart-btn" onClick={onReset}>↺ &nbsp; Try Again</button>
          <p className="tt-hint"><kbd>tab</kbd> to restart quickly</p>
        </div>

        {feedback && (
          <div className="tt-result-ai">
            <div className="tt-result-ai-title">🤖 AI Coach</div>

            {hasRunInsights ? (
              <div className="tt-result-this-run">
                <div className="tt-ai-tip-label">This test</div>
                {thisRun?.frequent_letters?.length > 0 ? (
                  <div className="tt-result-letters">
                    {thisRun.frequent_letters.map(({ letter, count }) => (
                      <span key={letter} className="tt-result-letter-chip" title="Times a target letter didn’t match what you typed">
                        <span className="tt-result-letter">{letter}</span>
                        <span className="tt-result-letter-count">×{count}</span>
                      </span>
                    ))}
                  </div>
                ) : null}
                {thisRun?.wrong_words_this_run?.length > 0 ? (
                  <>
                    <div className="tt-ai-tip-label" style={{ marginTop: 10 }}>Wrong words this run</div>
                    <div className="tt-result-wrong-words">
                      {thisRun.wrong_words_this_run.map((w) => (
                        <span key={w} className="tt-result-wrong-chip">{w}</span>
                      ))}
                    </div>
                  </>
                ) : null}
                <p className="tt-result-next-hint">
                  Next test: your saved top mistakes and AI-related words are mixed into the word list when the API is online.
                </p>
              </div>
            ) : null}

            {feedback.summary ? (
              <>
                <div className="tt-ai-tip-label">Summary</div>
                <p className="tt-ai-summary">{feedback.summary}</p>
              </>
            ) : null}

            {feedback.tip ? (
              <div className="tt-ai-tip">
                <div className="tt-ai-tip-label">Next step</div>
                {feedback.tip}
              </div>
            ) : null}

            {focusWords.length > 0 ? (
              <>
                <div className="tt-ai-tip-label" style={{marginBottom:8}}>Focus words</div>
                <div className="tt-ai-focus">
                  {focusWords.map(w => (
                    <span key={w} className="tt-ai-focus-word">{w}</span>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        )}

        {!feedback && (
          <div className="tt-result-ai">
            <div className="tt-result-ai-title">🤖 AI Coach</div>
            <div className="tt-ai-loading">
              <div className="tt-spinner"/>
              Analysing your performance...
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
