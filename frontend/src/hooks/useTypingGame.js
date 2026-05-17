// src/hooks/useTypingGame.js
import { useState, useEffect, useRef, useCallback } from "react";
import { DEFAULTS } from "../constants/wordLists";
import { calculateWpm, calculateAccuracy, generateWords } from "../utils/calculations";
import { fetchWords, saveResult } from "../services/api";
import { computeThisRunMistakeStats } from "../utils/mistakeRunStats";

export function useTypingGame() {
  const [difficulty, setDifficulty] = useState(DEFAULTS.difficulty);
  const [timeLimit,  setTimeLimit]  = useState(DEFAULTS.timeLimit);
  const [category,   setCategory]   = useState(DEFAULTS.category);

  const [words,    setWords]    = useState([]);
  const [curIdx,   setCurIdx]   = useState(0);
  const [wStatus,  setWStatus]  = useState([]);   // "ok" | "err" per word
  const [typedWords, setTypedWords] = useState([]); // typed content per completed word
  const [curInput, setCurInput] = useState("");

  // mistake tracking: { target, typed_as } for each wrong word this test
  const [mistakesThisTest, setMistakesThisTest] = useState([]);

  const [timeLeft, setTimeLeft] = useState(DEFAULTS.timeLimit);
  const [started,  setStarted]  = useState(false);
  const [finished, setFinished] = useState(false);
  const [loading,  setLoading]  = useState(false);

  const [liveWpm,  setLiveWpm]  = useState(0);
  const [liveAcc,  setLiveAcc]  = useState(100);
  const [cntOk,    setCntOk]    = useState(0);
  const [cntErr,   setCntErr]   = useState(0);
  const [ksTotal,  setKsTotal]  = useState(0);
  const [ksOk,     setKsOk]     = useState(0);

  // result from backend after test ends
  const [savedResult, setSavedResult] = useState(null);   // { result, feedback }

  const timerRef   = useRef(null);
  const wpmRef     = useRef(null);
  const startTime  = useRef(null);
  const cntOkRef   = useRef(0);
  const wordsRef   = useRef([]);
  const mistakesRef = useRef([]);

  cntOkRef.current  = cntOk;
  wordsRef.current  = words;
  mistakesRef.current = mistakesThisTest;

  // ── Load words on mount ───────────────────────────────────────────────────
  useEffect(() => {
    loadWords(DEFAULTS.difficulty, DEFAULTS.timeLimit, DEFAULTS.category);
  }, []); // eslint-disable-line

  async function loadWords(d, t, selectedCategory = category) {
    setLoading(true);
    try {
      const w = await fetchWords(d, DEFAULTS.wordCount, false, selectedCategory, { adaptive: true });
      setWords(w);
    } catch {
      setWords(generateWords(d, DEFAULTS.wordCount, selectedCategory));
    } finally {
      setLoading(false);
    }
  }

  const injectWords = useCallback((rawList) => {
    const w = (rawList || []).filter(Boolean).slice(0, DEFAULTS.wordCount);
    if (!w.length) return;
    clearInterval(timerRef.current);
    clearInterval(wpmRef.current);
    setCurIdx(0);
    setWStatus([]);
    setTypedWords([]);
    setCurInput("");
    setTimeLeft(timeLimit);
    setStarted(false);
    setFinished(false);
    setLiveWpm(0);
    setLiveAcc(100);
    setCntOk(0);
    setCntErr(0);
    setKsTotal(0);
    setKsOk(0);
    setMistakesThisTest([]);
    setSavedResult(null);
    startTime.current = null;
    setWords(w);
    wordsRef.current = w;
    setLoading(false);
    setTimeout(() => document.getElementById("tt-input")?.focus(), 80);
  }, [timeLimit]);

  // ── RESET ─────────────────────────────────────────────────────────────────
  const reset = useCallback(async (d = difficulty, t = timeLimit, selectedCategory = category) => {
    clearInterval(timerRef.current);
    clearInterval(wpmRef.current);

    setCurIdx(0);     setWStatus([]);     setTypedWords([]); setCurInput("");
    setTimeLeft(t);   setStarted(false);  setFinished(false);
    setLiveWpm(0);    setLiveAcc(100);
    setCntOk(0);      setCntErr(0);       setKsTotal(0);  setKsOk(0);
    setMistakesThisTest([]);
    setSavedResult(null);
    startTime.current = null;

    await loadWords(d, t, selectedCategory);
    setTimeout(() => document.getElementById("tt-input")?.focus(), 80);
  }, [difficulty, timeLimit, category]); // eslint-disable-line

  // ── Timer ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!started) return;
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          clearInterval(wpmRef.current);
          setFinished(true);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    wpmRef.current = setInterval(() => {
      if (!startTime.current) return;
      setLiveWpm(calculateWpm(cntOkRef.current, Date.now() - startTime.current));
    }, 1500);
    return () => { clearInterval(timerRef.current); clearInterval(wpmRef.current); };
  }, [started]);

  // ── Save result when finished ─────────────────────────────────────────────
  useEffect(() => {
    if (!finished || !startTime.current) return;
    const elapsed  = Date.now() - startTime.current;
    const finalWpm = calculateWpm(cntOk, elapsed);
    const finalAcc = calculateAccuracy(ksOk, ksTotal);

    saveResult({
      wpm:           finalWpm,
      accuracy:      finalAcc,
      difficulty,
      time_limit:    timeLimit,
      correct_words: cntOk,
      error_words:   cntErr,
      mistakes:      mistakesRef.current,
    })
      .then(data => setSavedResult(data))
      .catch(err => {
        console.warn("[SwiftType] Could not save result:", err);
        setSavedResult({
          feedback: {
            recap: "Offline — result not stored.",
            trend: "",
            pace_tip: "Reconnect to the API to save progress and unlock full AI coaching.",
            summary: "Could not reach server, so this test was not saved online.",
            tip: "Start backend and check API key to enable AI coach and history.",
            focus_words: [...new Set(mistakesRef.current.map((m) => m.target))].slice(0, 3),
            focus_explanations: [],
            achievement: "",
            this_run: computeThisRunMistakeStats(mistakesRef.current),
          },
        });
      });
  }, [finished]); // eslint-disable-line

  // ── Key handler ───────────────────────────────────────────────────────────
  const handleKeyDown = useCallback((e) => {
    if (finished) return;
    if (e.key === "Tab") { e.preventDefault(); reset(); return; }
    if (e.key === "Enter") {
      e.preventDefault();
      return;
    }

    if (!started && e.key.length === 1) {
      setStarted(true);
      startTime.current = Date.now();
    }
    setKsTotal(k => k + 1);

    if (e.key === " ") {
      e.preventDefault();
      if (!curInput.trim()) return;

      const target    = wordsRef.current[curIdx];
      const isCorrect = curInput === target;

      setWStatus(s => { const n = [...s]; n[curIdx] = isCorrect ? "ok" : "err"; return n; });
      setTypedWords((old) => { const next = [...old]; next[curIdx] = curInput; return next; });

      if (isCorrect) {
        setCntOk(c => c + 1);
        setKsOk(k => k + curInput.length + 1);
      } else {
        setCntErr(c => c + 1);
        setMistakesThisTest(m => [...m, { target, typed_as: curInput }]);
      }
      setCurIdx(i => i + 1);
      setCurInput("");

    } else if (e.key === "Backspace") {
      if (curInput.length === 0 && curIdx > 0 && wStatus[curIdx - 1] === "err") {
        const prev = curIdx - 1;
        setWStatus(s => { const n = [...s]; n[prev] = undefined; return n; });
        setTypedWords((old) => {
          const next = [...old];
          next[prev] = undefined;
          return next;
        });
        setCurInput(wordsRef.current[prev]);
        setCurIdx(prev);
        setCntErr(c => Math.max(0, c - 1));
        setMistakesThisTest(m => m.slice(0, -1));
      } else {
        setCurInput(p => p.slice(0, -1));
      }
    }
  }, [finished, started, curInput, curIdx, wStatus, reset]);

  const handleInput = useCallback((e) => {
    if (finished || e.target.value.endsWith(" ")) return;
    const val = e.target.value;
    setCurInput(val);
    if (val.length > 0) {
      const target  = wordsRef.current[curIdx] ?? "";
      const okChars = val.split("").filter((ch, i) => ch === target[i]).length;
      setLiveAcc(Math.round((okChars / val.length) * 100));
    }
  }, [finished, curIdx]);

  const getCharStatus = useCallback((wi, ci) => {
    if (wi < curIdx) {
      const typed = typedWords[wi] ?? "";
      if (ci >= typed.length) return "";
      return typed[ci] === words[wi]?.[ci] ? "ok" : "err";
    }
    if (wi === curIdx && ci < curInput.length)
      return curInput[ci] === words[wi]?.[ci] ? "ok" : "err";
    return "";
  }, [curIdx, typedWords, curInput, words]);

  const finalStats = finished && startTime.current ? {
    wpm:      calculateWpm(cntOk, Date.now() - startTime.current),
    accuracy: calculateAccuracy(ksOk, ksTotal),
    cntOk, cntErr, timeLimit, difficulty,
  } : null;

  return {
    difficulty, setDifficulty,
    timeLimit,  setTimeLimit,
    category,   setCategory,
    reset, loading,
    injectWords,
    words, curIdx, wStatus,
    curInput, handleKeyDown, handleInput, getCharStatus,
    timeLeft, started, finished,
    liveWpm, liveAcc, cntOk, cntErr,
    finalStats, savedResult,
    mistakesThisTest,
  };
}
