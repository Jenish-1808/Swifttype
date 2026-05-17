// src/components/TypingTest.jsx
import { useState } from "react";
import "../styles/globals.css";
import "../styles/TypingTest.css";

import { useTypingGame }  from "../hooks/useTypingGame";
import { useCaret }       from "../hooks/useCaret";

import ControlsBar  from "./ControlsBar";
import TimerDisplay from "./TimerDisplay";
import WordsPanel   from "./WordsPanel";
import StatsBar     from "./StatsBar";
import Results      from "./Results";
import { AiFeedbackPanel, MistakesPanel, HistoryPanel, PastePracticePanel } from "./Sidebar";

export default function TypingTest() {
  const [historyKey,   setHistoryKey]   = useState(0);

  const game  = useTypingGame();
  const caret = useCaret({ curIdx: game.curIdx, curInput: game.curInput, words: game.words });

  function handleCategory(c) {
    game.setCategory(c);
    game.reset(game.difficulty, game.timeLimit, c);
  }

  function handleDifficulty(d) {
    game.setDifficulty(d);
    game.reset(d, game.timeLimit, game.category);
  }

  function handleTime(t) {
    game.setTimeLimit(t);
    game.reset(game.difficulty, t, game.category);
  }

  function handleReset() {
    setHistoryKey(k => k + 1);
    game.reset(game.difficulty, game.timeLimit, game.category);
  }

  if (game.finished) {
    return (
      <Results
        wpm={game.finalStats?.wpm ?? 0}
        accuracy={game.finalStats?.accuracy ?? 100}
        cntOk={game.finalStats?.cntOk ?? 0}
        cntErr={game.finalStats?.cntErr ?? 0}
        timeLimit={game.timeLimit}
        difficulty={game.difficulty}
        savedResult={game.savedResult}
        mistakesThisTest={game.mistakesThisTest}
        onReset={handleReset}
      />
    );
  }

  return (
    <>
      <input
        id="tt-input"
        className="tt-hidden-input"
        value={game.curInput}
        onChange={game.handleInput}
        onKeyDown={game.handleKeyDown}
        autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false"
        autoFocus
      />

      <div
        className="tt-content"
        onClick={(e) => {
          if (e.target.closest(".tt-sidebar")) return;
          document.getElementById("tt-input")?.focus();
        }}
      >

        <ControlsBar
          difficulty={game.difficulty}
          category={game.category}
          timeLimit={game.timeLimit}
          onDifficulty={handleDifficulty}
          onCategory={handleCategory}
          onTime={handleTime}
        />

        <div className="tt-grid-layout">
          <div className="tt-left">
            <TimerDisplay timeLeft={game.timeLeft} timeLimit={game.timeLimit} started={game.started}/>
            <WordsPanel
              words={game.words}
              curIdx={game.curIdx}
              curInput={game.curInput}
              wStatus={game.wStatus}
              started={game.started}
              loading={game.loading}
              caretPos={caret.caretPos}
              containerRef={caret.containerRef}
              setWordRef={caret.setWordRef}
              setCharRef={caret.setCharRef}
              getCharStatus={game.getCharStatus}
            />
            <StatsBar
              started={game.started}
              liveWpm={game.liveWpm}
              liveAcc={game.liveAcc}
              cntOk={game.cntOk}
              cntErr={game.cntErr}
              timeLeft={game.timeLeft}
              timeLimit={game.timeLimit}
            />
            <p className="tt-hint">
              {!game.started
                ? "start typing to begin"
                : <><kbd>tab</kbd> restart &nbsp;·&nbsp; <kbd>space</kbd> next word</>
              }
            </p>
          </div>

          <div className="tt-sidebar">
            <AiFeedbackPanel savedResult={game.savedResult}/>
            <PastePracticePanel onInjectWords={game.injectWords}/>
            <MistakesPanel   refreshKey={historyKey}/>
            <HistoryPanel    refreshKey={historyKey}/>
          </div>
        </div>

      </div>
    </>
  );
}
