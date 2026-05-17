"""
ai_service.py
─────────────
All AI logic lives here. Uses OpenAI GPT.
If you don't have an API key yet, every function gracefully falls back
to rule-based responses so the site still works.
"""

import os
import re
import json
import random
from typing import List, Dict, Any, Optional, Set

try:
    from openai import OpenAI
    _client = OpenAI(api_key=os.getenv("OPENAI_API_KEY", ""))
    AI_AVAILABLE = bool(os.getenv("OPENAI_API_KEY"))
except Exception:
    _client = None
    AI_AVAILABLE = False


# ── 1. WORD LISTS (fallback when AI is not used) ─────────────────────────────
WORD_LISTS = {
    "easy": [
        "the","be","to","of","and","a","in","that","have","it","for","not","on",
        "with","he","as","you","do","at","this","but","his","by","from","they","we",
        "say","her","she","or","an","will","my","one","all","would","there","their",
        "what","so","up","out","if","about","who","get","which","go","me","when",
        "make","can","like","time","no","just","him","know","take","people","into",
        "year","your","good","some","could","them","see","other","than","then","now",
        "look","only","come","its","over","think","also","back","after","use","two",
        "how","our","work","first","well","way","even","new","want","because","any",
        "these","give","day","most","us",
    ],
    "medium": [
        "about","above","across","after","again","against","along","already",
        "although","always","among","another","around","because","before","behind",
        "below","between","beyond","bright","broken","brought","called","cannot",
        "caught","center","change","choose","chosen","circle","close","cloud","color",
        "comes","could","country","course","cover","create","cross","dark","decide",
        "direct","doing","double","dream","drive","during","earth","eight","either",
        "empty","enough","enter","every","example","face","family","feels","field",
        "figure","final","follow","force","forget","found","frame","front","full",
        "given","glass","going","grace","grand","great","green","group","grown",
        "guide","happy","heart","heavy","hello","helps","high","house","human",
        "hundred","image","inside","island","issue","large","later","layer","learn",
        "level","light","local","maybe","model","money","month","motor","music",
        "never","night","north","ocean",
    ],
    "hard": [
        "acknowledge","acquisition","appropriate","architectural","authorization",
        "benevolence","breakthrough","choreography","circumference","collaboration",
        "commemorate","communicate","competitive","comprehensive","concentrate",
        "configuration","consciousness","consequence","considerable","constitution",
        "controversial","conversation","coordination","cryptocurrency","demonstration",
        "development","differential","disappearance","disappointment","discrimination",
        "documentation","electromagnetic","entrepreneur","environmental","establishment",
        "exaggeration","examination","extraordinary","facilitation","fundamentally",
        "hallucination","implementation","infrastructure","international","interpretation",
        "investigation","manufacturing","misunderstanding","negotiation","overwhelming",
        "perpendicular","philosophical","physiological","precipitation","predominantly",
        "psychological","questionnaire","revolutionary","sophisticated","straightforward",
        "technological","unconventional","understanding","unfortunately","visualization",
        "vulnerability",
    ],
}

PROGRAMMING_WORD_LISTS = {
    "easy": [
        "code","debug","array","loop","class","stack","queue","build","commit","merge",
        "branch","linux","shell","token","cache","state","props","query","index","script",
        "input","output","route","model","table","cloud","server","client","event","float",
        "bool","string","object","method","import","export","deploy","lint","parse","node",
    ],
    "medium": [
        "function","variable","database","endpoint","frontend","backend","typescript",
        "javascript","framework","component","middleware","container","pipeline","compiler",
        "algorithm","refactor","interface","argument","response","request","session",
        "resolver","repository","migration","validation","asynchronous","dependency",
        "exception","iterator","singleton","microservice","virtualenv","encryption",
        "authentication","authorization","pagination","integration","versioning",
        "performance","debugging",
    ],
    "hard": [
        "polymorphism","encapsulation","normalization","synchronization","idempotency",
        "observability","containerization","serialization","deserialization","interoperability",
        "implementation","abstraction","parallelization","multithreading","virtualization",
        "orchestration","cryptography","configuration","instrumentation","transactionality",
        "denormalization","optimization","accessibility","maintainability","scalability",
        "compatibility","internationalization","faulttolerance","microarchitecture",
        "infrastructure","orchestrator","benchmarking","documentation","authentication",
        "authorization","reconciliation","consistency","traceability","dependencygraph",
        "eventdriven",
    ],
}


def _get_pool(difficulty: str = "medium", category: str = "other") -> List[str]:
    lists = PROGRAMMING_WORD_LISTS if category == "programming" else WORD_LISTS
    return lists.get(difficulty, lists["medium"])


def compute_this_run_mistake_stats(rows: Optional[List[Dict]]) -> Dict[str, Any]:
    """
    Per-character mismatches vs target (this test only).
    """
    letter_counts: Dict[str, int] = {}
    wrong_words_ordered: List[str] = []
    seen_words: Set[str] = set()

    for m in rows or []:
        target = str(m.get("target", "")).strip().lower()
        typed_as = str(m.get("typed_as", "")).strip().lower()
        weight = int(m.get("count", 1) or 1)
        if not target or not typed_as or target == typed_as:
            continue
        if target not in seen_words:
            seen_words.add(target)
            wrong_words_ordered.append(target)
        max_len = max(len(target), len(typed_as))
        for i in range(max_len):
            t_char = target[i] if i < len(target) else ""
            y_char = typed_as[i] if i < len(typed_as) else ""
            if t_char and t_char != y_char and t_char.isalpha():
                letter_counts[t_char] = letter_counts.get(t_char, 0) + weight

    letters_sorted = sorted(letter_counts.items(), key=lambda x: -x[1])[:5]
    return {
        "frequent_letters": [{"letter": L, "count": c} for L, c in letters_sorted],
        "wrong_words_this_run": wrong_words_ordered[:15],
        "top_letter": letters_sorted[0][0] if letters_sorted else "",
    }


def _related_words_rule_based(seeds: List[str], category: str, max_words: int) -> List[str]:
    """When AI is off: pick pool words that share letters with mistake seeds."""
    pool = list(
        dict.fromkeys(
            list(_get_pool("medium", category))
            + list(_get_pool("easy", category))
            + (list(_get_pool("hard", category)) if category == "programming" else [])
        )
    )
    letters = set()
    for s in seeds:
        for ch in s.lower():
            if ch.isalpha():
                letters.add(ch)
    seed_set = {s.lower() for s in seeds}
    scored = [w for w in pool if w not in seed_set and any(c in w for c in letters)]
    random.shuffle(scored)
    return scored[:max_words]


def get_ai_related_words(seed_targets: List[str], category: str, max_words: int = 24) -> List[str]:
    """
    Words related to frequent mistake targets (synonyms / same domain) for adaptive practice.
    """
    seeds: List[str] = []
    for t in seed_targets:
        w = str(t).strip().lower()
        if 2 <= len(w) <= 24 and w.isalpha():
            seeds.append(w)
    seeds = list(dict.fromkeys(seeds))[:12]
    if not seeds:
        return []

    if not AI_AVAILABLE or not _client:
        return _related_words_rule_based(seeds, category, max_words)

    cat_hint = (
        "software and programming vocabulary only"
        if category == "programming"
        else "general English vocabulary"
    )
    prompt = f"""Suggest exactly {max_words} distinct single words for a typing-speed exercise.
The user often mistypes words like: {", ".join(seeds)}.
Pick related words: same theme/domain, useful synonyms, or words that exercise similar letter patterns.
Bias: {cat_hint}.
Rules: lowercase a-z only, length 2-18, one word per line, no duplicates, do not repeat any listed seed word.
No phrases, numbers, or punctuation — words only."""

    try:
        response = _client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{"role": "user", "content": prompt}],
            max_tokens=450,
            temperature=0.55,
        )
        raw_out = response.choices[0].message.content.strip()
        words = [
            w.strip().lower()
            for w in raw_out.splitlines()
            if w.strip() and w.strip().isalpha() and 2 <= len(w.strip()) <= 18
        ]
        seed_set = set(seeds)
        picked: List[str] = []
        seen: Set[str] = set()
        for w in words:
            if w in seed_set or w in seen:
                continue
            seen.add(w)
            picked.append(w)
            if len(picked) >= max_words:
                break
        if len(picked) >= max(5, max_words // 4):
            return picked[:max_words]
    except Exception as e:
        print(f"[AI] related words error: {e}")
    return _related_words_rule_based(seeds, category, max_words)


def get_word_list(difficulty: str = "medium", count: int = 80, category: str = "other") -> List[str]:
    """
    Return a random word list.
    If the user has mistake history, those words are injected more frequently.
    """
    pool = _get_pool(difficulty, category)
    return random.choices(pool, k=count)


def get_practice_word_list(
    difficulty: str,
    count: int,
    frequent_mistakes: List[str],
    category: str = "other",
) -> List[str]:
    """
    Mix session top mistake targets, AI/rule-based related words, and random pool words.
    """
    pool = _get_pool(difficulty, category)
    mistake_targets = [
        str(w).strip().lower()
        for w in frequent_mistakes
        if w and str(w).strip().isalpha() and 2 <= len(str(w).strip()) <= 24
    ]
    mistake_targets = list(dict.fromkeys(mistake_targets))[:25]

    if not mistake_targets:
        return random.choices(pool, k=count)

    related = get_ai_related_words(mistake_targets[:10], category, max_words=max(14, count // 3))
    related = [w for w in related if w not in mistake_targets]

    mistake_slots = max(1, min(len(mistake_targets), int(count * 0.24)))
    related_slots = max(0, min(len(related), int(count * 0.14)))
    if not related:
        related_slots = 0
    base_slots = count - mistake_slots - related_slots
    if base_slots < 1:
        base_slots = 1
        related_slots = max(0, count - mistake_slots - 1)

    part_m = random.choices(mistake_targets, k=mistake_slots)
    rel_pool = related if related else pool
    part_r = random.choices(rel_pool, k=related_slots) if related_slots else []
    part_b = random.choices(pool, k=base_slots)

    combined = list(part_m) + list(part_r) + list(part_b)
    while len(combined) < count:
        combined.append(random.choice(pool))
    random.shuffle(combined)
    return combined[:count]


def get_exam_pack(difficulty: str, count: int, category: str = "other") -> List[str]:
    """
    Interview-style pack: technical vocabulary. Uses AI when available, else curated pools.
    """
    theme = (
        "software engineering interview vocabulary: single English words only — "
        "APIs, databases, git, algorithms, networking, system design, coding terms; "
        "no phrases, no punctuation"
    )
    if AI_AVAILABLE and _client:
        try:
            return get_ai_word_set(theme, difficulty, count)
        except Exception:
            pass
    tech = (
        PROGRAMMING_WORD_LISTS.get("hard", [])
        + PROGRAMMING_WORD_LISTS.get("medium", [])
        + PROGRAMMING_WORD_LISTS.get("easy", [])
    )
    pool = list(dict.fromkeys(tech))
    if category != "programming":
        pool = pool + _get_pool(difficulty, "other")
    if len(pool) < 10:
        pool = _get_pool(difficulty, category)
    return random.choices(pool, k=count)


def extract_words_from_paste(text: str, count: int) -> List[str]:
    """
    Pull unique lowercase words from pasted text; optionally expand with AI to reach count.
    """
    s = re.sub(r"([a-z])([A-Z])", r"\1 \2", text)
    raw = s.lower()
    raw = re.sub(r"[^a-z\s]", " ", raw)
    unique: List[str] = []
    seen = set()
    for t in raw.split():
        w = t.strip()
        if len(w) < 2 or len(w) > 24 or not w.isalpha():
            continue
        if w not in seen:
            seen.add(w)
            unique.append(w)
        if len(unique) >= count:
            return unique[:count]

    if len(unique) >= count:
        return unique[:count]

    if AI_AVAILABLE and _client and text.strip():
        prompt = f"""Extract up to {count} distinct English words suitable for a typing test from this text.
Rules:
- Lowercase, one word per line
- Alphabetic only, length 2–24
- Prefer substantive words (nouns, verbs, adjectives), skip filler
- No duplicates

Text:
{text[:8000]}

Return only the words, one per line. Max {count} words."""

        try:
            response = _client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[{"role": "user", "content": prompt}],
                max_tokens=500,
                temperature=0.3,
            )
            raw_out = response.choices[0].message.content.strip()
            ai_words = [
                w.strip().lower()
                for w in raw_out.split("\n")
                if w.strip() and w.strip().isalpha() and 2 <= len(w.strip()) <= 24
            ]
            for w in ai_words:
                if w not in seen:
                    seen.add(w)
                    unique.append(w)
                if len(unique) >= count:
                    break
        except Exception as e:
            print(f"[AI] extract_words error: {e}")

    if len(unique) < count:
        filler = get_word_list("medium", count - len(unique), "other")
        for w in filler:
            if w not in seen:
                seen.add(w)
                unique.append(w)
            if len(unique) >= count:
                break

    return unique[:count]


def _trend_note(history: List[Dict]) -> str:
    if not history or len(history) < 2:
        return "Not enough history yet — run a few more tests to unlock trend insights."
    cur = int(history[0].get("wpm", 0))
    prev = int(history[1].get("wpm", 0))
    d = cur - prev
    if d > 0:
        return f"WPM is up {d} versus your previous test — nice momentum."
    if d < 0:
        return f"WPM dipped {abs(d)} vs last test — prioritize clean accuracy before pushing speed."
    return "WPM matched your previous test — consistency is building."


def _pace_tip(wpm: int, accuracy: int, history: List[Dict]) -> str:
    if accuracy < 85:
        return f"Next run: aim ~{max(20, wpm - 10)} WPM and hold accuracy above 90% before adding speed."
    if accuracy >= 95 and history and len(history) >= 2 and wpm <= int(history[1].get("wpm", wpm)):
        return f"Accuracy is strong — try +5 WPM next round while staying above 92% accuracy."
    return f"Sustainable next target: {wpm + 5} WPM if you can keep accuracy within 2–3% of today."


def _focus_explanations_rule(focus_words: List[str], mistakes: List[Dict]) -> List[Dict[str, str]]:
    mistargets = {str(m.get("target", "")).lower() for m in mistakes}
    out: List[Dict[str, str]] = []
    for w in focus_words[:5]:
        if w.lower() in mistargets:
            reason = "Shows up often in your mistake log — worth slow repetition."
        else:
            reason = "Suggested to reinforce patterns similar to your recent errors."
        out.append({"word": w, "reason": reason})
    return out


def _achievement_line(wpm: int, accuracy: int, history: List[Dict]) -> str:
    if wpm >= 90 and accuracy >= 95:
        return "Achievement: speed + accuracy combo — elite run."
    # history is newest-first; chronological = oldest .. newest
    if history and len(history) >= 3:
        w_old = int(history[2].get("wpm", 0))
        w_mid = int(history[1].get("wpm", 0))
        w_new = int(history[0].get("wpm", 0))
        if w_old < w_mid < w_new:
            return "Achievement: three-test WPM climb — keep the streak."
    if accuracy == 100 and wpm >= 40:
        return "Achievement: perfect accuracy this run."
    return ""


def _normalize_feedback(raw: Dict[str, Any], mistakes: Optional[List[Dict]] = None) -> Dict[str, Any]:
    focus = list(dict.fromkeys(raw.get("focus_words") or []))[:5]
    expl = raw.get("focus_explanations") or []
    clean_expl: List[Dict[str, str]] = []
    if isinstance(expl, list):
        for item in expl[:5]:
            if isinstance(item, dict) and item.get("word"):
                clean_expl.append({
                    "word": str(item["word"]),
                    "reason": str(item.get("reason", ""))[:200],
                })
    if len(clean_expl) < len(focus):
        merged = {e["word"].lower(): e for e in clean_expl}
        for w in focus:
            if w.lower() not in merged:
                merged[w.lower()] = _focus_explanations_rule([w], mistakes or [])[0]
        clean_expl = [merged[w.lower()] for w in focus if w.lower() in merged][:5]
    return {
        "recap": str(raw.get("recap") or "")[:400],
        "trend": str(raw.get("trend") or "")[:400],
        "pace_tip": str(raw.get("pace_tip") or "")[:400],
        "summary": str(raw.get("summary") or "")[:500],
        "tip": str(raw.get("tip") or "")[:500],
        "focus_words": focus,
        "focus_explanations": clean_expl,
        "achievement": str(raw.get("achievement") or "")[:200],
    }


def get_ai_feedback(
    wpm: int,
    accuracy: int,
    difficulty: str,
    mistakes: List[Dict],
    history: List[Dict],
    time_limit: int = 60,
    mistakes_this_run: Optional[List[Dict]] = None,
) -> Dict:
    """
    Ask GPT-4o-mini for personalised feedback on the user's typing test.
    Falls back to a rule-based response if AI is unavailable.
    mistakes = session mistake log (aggregated); mistakes_this_run = current test only.
    """
    this_run = compute_this_run_mistake_stats(mistakes_this_run)

    if not AI_AVAILABLE or not _client:
        base = _rule_based_feedback(wpm, accuracy, difficulty, mistakes, history, time_limit)
        base["this_run"] = this_run
        return base

    # Build a concise mistake summary for the prompt
    top_mistakes = sorted(mistakes, key=lambda x: x.get("count", 1), reverse=True)[:10]
    mistake_text = "\n".join(
        f"  • '{m['target']}' typed as '{m['typed_as']}' ({m.get('count', 1)}x)"
        for m in top_mistakes
    ) or "  (no mistakes recorded)"

    recent_wpms = [h["wpm"] for h in history[:5]] if history else []
    recent_acc = [h["accuracy"] for h in history[:5]] if history else []
    trend_text = (
        f"Recent tests (newest first) — WPM: {recent_wpms}, accuracy %: {recent_acc}"
        if recent_wpms
        else "First recorded test in this session."
    )

    prompt = f"""You are a senior typing coach for a production typing product. Analyse this test.

Test result:
- WPM: {wpm}
- Accuracy: {accuracy}%
- Difficulty: {difficulty}
- Duration: {time_limit}s
- {trend_text}

Top mistakes (target → typed):
{mistake_text}

Reply in JSON with exactly these keys:
{{
  "recap": "One sentence: what happened this run (WPM + accuracy + difficulty).",
  "trend": "One sentence comparing to recent session trend (speed/accuracy). If no history, say so briefly.",
  "pace_tip": "One sentence: suggested pace goal for next run (conservative if accuracy low).",
  "summary": "One encouraging sentence.",
  "tip": "One specific actionable tip; mention commonly missed letters if visible.",
  "focus_words": ["up to 5 words"],
  "focus_explanations": [
    {{"word": "example", "reason": "one short reason tied to user mistakes"}}
  ],
  "achievement": "Empty string if none, else a short milestone line (e.g. PR, accuracy streak)."
}}
focus_explanations must have one entry per focus_words (same order), max 5.
Only return valid JSON. No markdown fences."""

    try:
        response = _client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{"role": "user", "content": prompt}],
            max_tokens=500,
            temperature=0.65,
        )
        raw = response.choices[0].message.content.strip()
        parsed = json.loads(raw)
        base = _normalize_feedback(parsed, mistakes)
        base["this_run"] = this_run
        return base
    except Exception as e:
        print(f"[AI] OpenAI error: {e}")
        base = _rule_based_feedback(wpm, accuracy, difficulty, mistakes, history, time_limit)
        base["this_run"] = this_run
        return base


def get_ai_word_set(theme: str, difficulty: str, count: int) -> List[str]:
    """
    Ask GPT to generate a themed word list (e.g. 'programming', 'medical').
    Falls back to default list if AI unavailable.
    """
    if not AI_AVAILABLE or not _client:
        fallback_category = "programming" if theme == "programming" else "other"
        return get_word_list(difficulty, count, fallback_category)

    prompt = f"""Generate a list of exactly {count} English words for a typing test.
Theme: {theme}
Difficulty: {difficulty} (easy=short common words, medium=moderate, hard=long/complex)
Rules:
- One word per line
- No punctuation, numbers, or special characters
- No duplicates
- Just the words, nothing else"""

    try:
        response = _client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{"role": "user", "content": prompt}],
            max_tokens=600,
            temperature=0.8,
        )
        raw   = response.choices[0].message.content.strip()
        words = [w.strip().lower() for w in raw.split("\n") if w.strip() and w.strip().isalpha()]
        if len(words) >= 20:
            return words[:count]
    except Exception as e:
        print(f"[AI] Word set error: {e}")

    fallback_category = "programming" if theme == "programming" else "other"
    return get_word_list(difficulty, count, fallback_category)


# ── Rule-based fallback (no API key needed) ───────────────────────────────────
def _rule_based_feedback(wpm, accuracy, difficulty, mistakes, history=None, time_limit=60):
    if wpm >= 100:
        summary = f"Outstanding! {wpm} WPM is legendary speed."
    elif wpm >= 80:
        summary = f"Excellent work! {wpm} WPM puts you well above average."
    elif wpm >= 60:
        summary = f"Good job! {wpm} WPM is solid — keep pushing."
    elif wpm >= 40:
        summary = f"Nice effort! {wpm} WPM — you're building a great foundation."
    else:
        summary = f"Keep going! {wpm} WPM — consistency will build your speed."

    letter_counts = {}
    target_words = []
    for m in mistakes:
        target = str(m.get("target", "")).strip().lower()
        typed_as = str(m.get("typed_as", "")).strip().lower()
        count = int(m.get("count", 1) or 1)
        if not target:
            continue
        target_words.append((target, count))
        max_len = max(len(target), len(typed_as))
        for i in range(max_len):
            t_char = target[i] if i < len(target) else ""
            y_char = typed_as[i] if i < len(typed_as) else ""
            if t_char and t_char != y_char and t_char.isalpha():
                letter_counts[t_char] = letter_counts.get(t_char, 0) + count

    frequent_letter = max(letter_counts, key=letter_counts.get) if letter_counts else None

    unique_targets = []
    seen = set()
    for target, _count in sorted(target_words, key=lambda x: x[1], reverse=True):
        if target not in seen:
            seen.add(target)
            unique_targets.append(target)

    if frequent_letter:
        with_letter = [w for w in unique_targets if frequent_letter in w]
        without_letter = [w for w in unique_targets if frequent_letter not in w]
        focus_words = (with_letter + without_letter)[:5]
    else:
        focus_words = unique_targets[:5]

    if accuracy < 90:
        if frequent_letter:
            tip = (
                f"You often miss the letter '{frequent_letter}'. Slow down slightly and "
                f"practice words that contain '{frequent_letter}'."
            )
        else:
            tip = "Focus on accuracy first — slow down slightly and hit every key cleanly."
    elif frequent_letter:
        tip = f"Your most missed letter is '{frequent_letter}'. Drill words containing '{frequent_letter}' to build consistency."
    elif unique_targets:
        tip = f"Practice words like '{unique_targets[0]}' — they tripped you up the most."
    else:
        tip = "Great accuracy! Try increasing your speed on the next run."

    hist = history or []
    recap = f"{wpm} WPM at {accuracy}% on {difficulty} ({time_limit}s)."
    trend = _trend_note(hist)
    pace = _pace_tip(wpm, accuracy, hist)
    achievement = _achievement_line(wpm, accuracy, hist)
    explanations = _focus_explanations_rule(focus_words, mistakes)

    return _normalize_feedback({
        "recap": recap,
        "trend": trend,
        "pace_tip": pace,
        "summary": summary,
        "tip": tip,
        "focus_words": focus_words,
        "focus_explanations": explanations,
        "achievement": achievement,
    })
