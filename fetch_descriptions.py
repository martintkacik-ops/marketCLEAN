#!/usr/bin/env python3
"""
fetch_descriptions.py - builds data/descriptions.json AND data/profiles.json

  descriptions.json  { "AAPL": "Apple Inc. designs ...", ... }                 (max 3 sentences)
  profiles.json      { "AAPL": {"mc":..,"sh":..,"ex":"NasdaqGS","co":"United States",
                                "sec":"Technology","ind":"Consumer Electronics","ty":"ETF","aum":..}, ... }

One Yahoo lookup per ticker fills both files. INCREMENTAL: only tickers missing from either file are
fetched, up to MAX_PER_RUN per run. Run it weekly (or by hand) and the files fill up over a few runs.

Usage:   python fetch_descriptions.py            # up to 300 tickers
         python fetch_descriptions.py 1000       # up to 1000 tickers
         python fetch_descriptions.py 0 refresh  # re-fetch everything already stored (slow)

Needs:   pip install yfinance
Layout:  put this file next to index.html (repo root). It reads/writes ./data/
"""
import json
import re
import sys
import time
from pathlib import Path

import yfinance as yf

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
OUT = DATA / "descriptions.json"
PROF = DATA / "profiles.json"
MISS = DATA / "descriptions_miss.json"      # tickers Yahoo had no text for (retried after RETRY_DAYS)
SOURCES = [DATA / "us-stocks.json", DATA / "us-etfs.json"]
EXTRA = ROOT / "extra_tickers.txt"           # your own tickers go first

_arg = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 300
MAX_PER_RUN = _arg if _arg > 0 else 10 ** 9          # 0 = no limit
REFRESH = len(sys.argv) > 2 and sys.argv[2] == "refresh"
DELAY = 0.5
SAVE_EVERY = 25
MAX_SENTENCES = 3
MAX_CHARS = 450
RETRY_DAYS = 30

ABBR = re.compile(r"\b(Inc|Corp|Co|Ltd|LLC|Plc|PLC|Mr|Ms|Mrs|Dr|St|No|vs|etc|Jr|Sr)\.")
ABBR2 = re.compile(r"\b(U\.S|U\.K|U\.N|E\.U|L\.P|S\.A|N\.V|A\.G)\.")


def shorten(text):
    """First MAX_SENTENCES sentences, capped at MAX_CHARS (cut on a sentence/word boundary)."""
    t = re.sub(r"\s+", " ", (text or "")).strip()
    if not t:
        return ""
    t = ABBR.sub(lambda m: m.group(1) + "\x00", t)
    t = ABBR2.sub(lambda m: m.group(1) + "\x00", t)
    parts = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9\"'(])", t)
    out = []
    for p in parts[:MAX_SENTENCES]:
        cand = " ".join(out + [p])
        if out and len(cand) > MAX_CHARS:
            break
        out.append(p)
    s = " ".join(out).replace("\x00", ".")
    if len(s) > MAX_CHARS:
        s = s[:MAX_CHARS].rsplit(" ", 1)[0].rstrip(",;:") + "\u2026"
    return s


def load_json(path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def save_json(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":")), encoding="utf-8")
    tmp.replace(path)


def tickers():
    seen, out = set(), []

    def add(t):
        t = str(t or "").strip().upper().lstrip("$")
        if t and re.fullmatch(r"[A-Z0-9.\-]{1,10}", t) and t not in seen:
            seen.add(t)
            out.append(t)

    if EXTRA.exists():
        for line in EXTRA.read_text(encoding="utf-8").splitlines():
            line = line.split("#", 1)[0]
            if re.search(r"[a-z]", line):
                continue
            for t in re.split(r"[\s,;]+", line):
                add(t)
    for src in SOURCES:
        for x in load_json(src, []):
            if isinstance(x, dict):
                add(x.get("s"))
    return out


def num(v):
    try:
        v = float(v)
        return int(v) if v > 0 else None
    except (TypeError, ValueError):
        return None


def fetch_one(sym):
    """Returns (description, profile dict). Either may be empty."""
    info = yf.Ticker(sym.replace(".", "-")).info or {}      # Yahoo writes BRK.B as BRK-B
    desc = shorten(info.get("longBusinessSummary") or "")
    is_etf = str(info.get("quoteType") or "").upper() == "ETF"
    prof = {
        "mc": None if is_etf else num(info.get("marketCap")),
        "sh": num(info.get("sharesOutstanding")),
        "ex": info.get("fullExchangeName") or info.get("exchange") or None,
        "co": info.get("country") or None,
        "sec": info.get("sector") or (info.get("category") if is_etf else None) or None,
        "ind": info.get("industry") or None,
        "ty": "ETF" if is_etf else None,
        "aum": num(info.get("totalAssets")) if is_etf else None,
    }
    return desc, {k: v for k, v in prof.items() if v}


def main():
    DATA.mkdir(exist_ok=True)
    desc = load_json(OUT, {})
    prof = load_json(PROF, {})
    miss = load_json(MISS, {})
    now = time.time()
    todo = []
    for t in tickers():
        if not REFRESH:
            if t in desc and t in prof:
                continue
            if t in miss and now - miss[t] < RETRY_DAYS * 86400:
                continue
        todo.append(t)
    print(f"{len(desc)} descriptions, {len(prof)} profiles stored, {len(todo)} to fetch, doing up to {MAX_PER_RUN}")

    done = 0
    for sym in todo[:MAX_PER_RUN]:
        try:
            text, p = fetch_one(sym)
        except Exception as e:
            msg = str(e)
            if "429" in msg or "Too Many" in msg or "rate" in msg.lower():
                print(f"rate limited at {sym} - stopping; run again later")
                break
            if "404" in msg or "Not Found" in msg:
                print(f"{sym}: not found on Yahoo, skipping")
            else:
                print(f"{sym}: error {msg[:80]}")
            text, p = "", {}
        if text:
            desc[sym] = text
        if p:
            prof[sym] = p
        if text and p:
            miss.pop(sym, None)
        else:
            miss[sym] = now
        done += 1
        if done % SAVE_EVERY == 0:
            save_json(OUT, desc)
            save_json(PROF, prof)
            save_json(MISS, miss)
            print(f"  ...{done} done, {len(desc)} descriptions, {len(prof)} profiles")
        time.sleep(DELAY)

    save_json(OUT, desc)
    save_json(PROF, prof)
    save_json(MISS, miss)
    print(f"finished: {done} fetched this run, {len(desc)} descriptions, {len(prof)} profiles")


if __name__ == "__main__":
    main()
