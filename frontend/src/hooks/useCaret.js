// src/hooks/useCaret.js
import { useState, useEffect, useRef } from "react";

export function useCaret({ curIdx, curInput, words }) {
  const [caretPos, setCaretPos] = useState({ top: 0, left: 0 });
  const wordEls      = useRef([]);
  const charEls      = useRef([]);
  const containerRef = useRef(null);

  useEffect(() => {
    const wordEl = wordEls.current[curIdx];
    if (!wordEl || !containerRef.current) return;
    const cont     = containerRef.current.getBoundingClientRect();
    const nextChar = charEls.current[curIdx]?.[curInput.length];
    if (nextChar) {
      const r = nextChar.getBoundingClientRect();
      setCaretPos({ top: r.top - cont.top + containerRef.current.scrollTop, left: r.left - cont.left });
      return;
    }
    const lastChar = charEls.current[curIdx]?.[words[curIdx]?.length - 1];
    if (lastChar) {
      const r = lastChar.getBoundingClientRect();
      setCaretPos({ top: r.top - cont.top + containerRef.current.scrollTop, left: r.right - cont.left });
    }
  }, [curInput, curIdx, words]);

  // Keep the active word visible when text wraps to multiple lines (scrollable .tt-words)
  useEffect(() => {
    const el = wordEls.current[curIdx];
    if (!el || !containerRef.current) return;
    const id = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const w = wordEls.current[curIdx];
        if (w) w.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
      });
    });
    return () => cancelAnimationFrame(id);
  }, [curIdx, curInput]);

  const setWordRef = (i)      => (el) => { wordEls.current[i] = el; };
  const setCharRef = (wi, ci) => (el) => {
    if (!charEls.current[wi]) charEls.current[wi] = [];
    charEls.current[wi][ci] = el;
  };

  return { caretPos, containerRef, setWordRef, setCharRef };
}
