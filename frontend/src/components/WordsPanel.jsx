// src/components/WordsPanel.jsx
export default function WordsPanel({
  words, curIdx, curInput, wStatus, started, loading,
  caretPos, containerRef, setWordRef, setCharRef, getCharStatus,
}) {
  if (loading) {
    return (
      <div className="tt-panel">
        <div className="tt-loading">
          <div className="tt-spinner"/>
          loading words...
        </div>
      </div>
    );
  }

  return (
    <div className="tt-panel">
      <div ref={containerRef} className="tt-words">
        {started && <div className="tt-caret" style={{top:caretPos.top,left:caretPos.left}}/>}
        {words.map((word,wi) => (
          <span key={wi} ref={setWordRef(wi)}
            className={["tt-word",wi===curIdx?"active":"",wStatus[wi]==="ok"?"done-ok":"",wStatus[wi]==="err"?"done-err":""].join(" ")}>
            {word.split("").map((ch,ci) => (
              <span key={ci} ref={setCharRef(wi,ci)} className={`tt-char ${getCharStatus(wi,ci)}`}>{ch}</span>
            ))}
            {wi===curIdx && curInput.length>word.length &&
              curInput.slice(word.length).split("").map((ch,i) => (
                <span key={`x${i}`} className="tt-char extra">{ch}</span>
              ))}
          </span>
        ))}
      </div>
    </div>
  );
}
