#!/usr/bin/env python3
"""
fetch_descriptions.py - builds data/descriptions.json  { "AAPL": "Apple Inc. designs ...", ... }

Short (max 3 sentences) company descriptions for the About pop-up.
Descriptions almost never change, so this is INCREMENTAL: it only fetches tickers
that are not in the file yet and stops after MAX_PER_RUN. Run it weekly (or by hand)
and the file fills up over a few runs.

Usage:   python fetch_descriptions.py            # up to 300 new tickers
         python fetch_descriptions.py 1000       # up to 1000 new tickers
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
MISS = DATA / "descriptions_miss.json"      # tickers Yahoo had no text for (retried after RETRY_DAYS)
SOURCES = [DATA / "us-stocks.json", DATA / "us-etfs.json"]
EXTRA = ROOT / "extra_tickers.txt"           # your own tickers go first

MAX_PER_RUN = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() and int(sys.argv[1]) > 0 else 300
REFRESH = len(sys.argv) > 2 and sys.argv[2] == "refresh"
DELAY = 0.5            # seconds between requests (be nice to Yahoo)
SAVE_EVERY = 25
MAX_SENTENCES = 3
MAX_CHARS = 450
RETRY_DAYS = 30
MAX_FAILS = 10         # errors in a row before giving up (Yahoo is blocking or down)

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
    if len(s) > MAX_CHARS:                      # one very long sentence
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
    tmp.replace(path)                            # atomic: a crash never leaves a half-written file


def tickers():
    seen, out = set(), []

    def add(t):
        t = str(t or "").strip().upper().lstrip("$")
        if t and re.fullmatch(r"[A-Z0-9.\-]{1,10}", t) and t not in seen:
            seen.add(t)
            out.append(t)

    if EXTRA.exists():
        for line in EXTRA.read_text(encoding="utf-8").splitlines():
            line = line.split("#", 1)[0]                 # drop comments
            if re.search(r"[a-z]", line):                # skip prose lines (tickers are all caps)
                continue
            for t in re.split(r"[\s,;]+", line):
                add(t)
    for src in SOURCES:
        for x in load_json(src, []):
            if isinstance(x, dict):
                add(x.get("s"))
    return out


def fetch_one(sym):
    info = yf.Ticker(sym.replace(".", "-")).info or {}      # Yahoo writes BRK.B as BRK-B
    if not info.get("quoteType"):                           # empty reply = blocked, not "no text"
        raise RuntimeError("empty reply from Yahoo")
    return shorten(info.get("longBusinessSummary") or "")


def main():
    DATA.mkdir(exist_ok=True)
    desc = load_json(OUT, {})
    miss = load_json(MISS, {})
    now = time.time()
    todo = []
    every = tickers()
    if not every:
        sys.exit(f"no tickers found: check {', '.join(str(p) for p in SOURCES)}")
    for t in every:
        if t in desc and not REFRESH:
            continue
        if t in miss and now - miss[t] < RETRY_DAYS * 86400 and not REFRESH:
            continue
        todo.append(t)
    print(f"{len(desc)} stored, {len(todo)} to fetch, doing up to {MAX_PER_RUN}")

    done = fails = 0
    for sym in todo[:MAX_PER_RUN]:
        try:
            text = fetch_one(sym)
            fails = 0
        except Exception as e:
            msg = str(e)
            if "429" in msg or "Too Many" in msg or "rate limit" in msg.lower():
                print(f"rate limited at {sym} - stopping; run again later")
                break
            if "404" in msg or "Not Found" in msg:
                print(f"{sym}: not found on Yahoo, skipping")
                text, fails = "", 0
            else:                                   # temporary error: NOT saved as a miss, retried next run
                print(f"{sym}: error {msg[:80]}")
                fails += 1
                if fails >= MAX_FAILS:
                    print("too many errors in a row - stopping")
                    break
                time.sleep(DELAY)
                continue
        if text:
            desc[sym] = text
            miss.pop(sym, None)
        else:
            miss[sym] = now
        done += 1
        if done % SAVE_EVERY == 0:
            save_json(OUT, desc)
            save_json(MISS, miss)
            print(f"  ...{done} done, {len(desc)} descriptions")
        time.sleep(DELAY)

    save_json(OUT, desc)
    save_json(MISS, miss)
    print(f"finished: {done} fetched this run, {len(desc)} descriptions in {OUT.name}")
    if todo and not done:
        sys.exit("nothing was fetched - see the messages above")   # makes a scheduled job show as failed


if __name__ == "__main__":
    main()
