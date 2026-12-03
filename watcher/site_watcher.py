#!/usr/bin/env python3
"""
Site Watcher for Broome Resources Hub

Visits every website in sites.csv, remembers what it saw (SQLite history),
and writes a "what changed" report so you only review sites that need it.

  python site_watcher.py                      # check everything in sites.csv
  python site_watcher.py --limit 5            # quick test on the first 5
  python site_watcher.py --only food          # only rows whose name/url contain "food"

Needs:  pip install requests beautifulsoup4

sites.csv columns (header row required):  url,name,county,category
Lines starting with # are ignored.

What it flags (HIGH / MEDIUM / LOW):
  HIGH    phone number added/removed, site moved to a different domain,
          closure wording newly appeared ("permanently closed", "has moved"...),
          site down 2+ runs in a row
  MEDIUM  site down for the first time, hours changed, email or street address
          added/removed, page content changed a lot
  LOW     site recovered, title changed, small content change

Polite by default: obeys robots.txt, identifies itself, waits between requests.
Checks run sequentially with a delay between requests (weekly-cadence design;
see the Data Automation review, Dec 3, 2026). Snapshot page text is pruned to
the newest few snapshots per site so watcher.db does not grow without bound.
"""

import argparse
import csv
import datetime as dt
import difflib
import hashlib
import json
import os
import re
import sqlite3
import sys
import time
import urllib.parse
import urllib.robotparser
import zlib

import requests
from bs4 import BeautifulSoup
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

SEV_ORDER = {"HIGH": 0, "MEDIUM": 1, "LOW": 2}
CONTENT_CHANGE_MEDIUM = 0.15   # >15% of lines changed
CONTENT_CHANGE_LOW = 0.05      # >5% of lines changed
MAX_BYTES = 3_000_000
KEEP_TEXT_SNAPSHOTS = 3        # per site, keep page text only for the newest N snapshots

PHONE_RE = re.compile(r"(?<!\d)(?:\+?1[\s.\-]?)?\(?([2-9]\d{2})\)?[\s.\-]?(\d{3})[\s.\-]?(\d{4})(?!\d)")
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")
HOURS_RE = re.compile(
    r"\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\b.{0,60}?\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)",
    re.I,
)
CLOSURE_RE = re.compile(
    r"permanently closed|has closed|is closed until|temporarily closed|"
    r"no longer (?:open|operating|accepting|offering|available)|"
    r"we have moved|has moved|out of business|closed for good|ceased operations",
    re.I,
)
COPYRIGHT_RE = re.compile(r"©|copyright|all rights reserved", re.I)

SCHEMA = """
CREATE TABLE IF NOT EXISTS sites (
    url TEXT PRIMARY KEY, name TEXT, county TEXT, category TEXT
);
CREATE TABLE IF NOT EXISTS snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    url TEXT NOT NULL,
    fetched_at TEXT NOT NULL,
    status TEXT NOT NULL,          -- ok | http_error | error | blocked_by_robots
    http_code INTEGER,
    final_url TEXT,
    title TEXT,
    content_hash TEXT,
    text_z BLOB,
    phones TEXT, emails TEXT, hours TEXT, addresses TEXT, closure TEXT,
    error TEXT
);
CREATE INDEX IF NOT EXISTS idx_snap_url ON snapshots(url, id);
"""


# ---------------------------------------------------------------- fetching
def build_session(contact):
    s = requests.Session()
    retry = Retry(total=2, backoff_factor=1.0, status_forcelist=[429, 502, 503, 504], allowed_methods=["GET"])
    s.mount("https://", HTTPAdapter(max_retries=retry))
    s.mount("http://", HTTPAdapter(max_retries=retry))
    s.headers["User-Agent"] = f"BroomeResourcesHubWatcher/1.0 (+{contact})"
    return s


_robots_cache = {}


def allowed_by_robots(session, url, timeout):
    parts = urllib.parse.urlsplit(url)
    origin = f"{parts.scheme}://{parts.netloc}"
    rp = _robots_cache.get(origin)
    if rp is None:
        rp = urllib.robotparser.RobotFileParser()
        try:
            r = session.get(origin + "/robots.txt", timeout=timeout)
            if r.status_code == 200:
                rp.parse(r.text.splitlines())
            else:
                rp.parse([])  # no robots.txt = allowed
        except Exception:
            rp.parse([])
        _robots_cache[origin] = rp
    return rp.can_fetch(session.headers["User-Agent"], url)


def host_of(url):
    h = urllib.parse.urlsplit(url).netloc.lower()
    return h[4:] if h.startswith("www.") else h


# -------------------------------------------------------------- extraction
def fmt_phone(m):
    return f"({m.group(1)}) {m.group(2)}-{m.group(3)}"


def normalize_phone_str(raw):
    m = PHONE_RE.search(raw or "")
    return fmt_phone(m) if m else None


def walk(o):
    if isinstance(o, dict):
        yield o
        for v in o.values():
            yield from walk(v)
    elif isinstance(o, list):
        for v in o:
            yield from walk(v)


def jsonld_facts(soup):
    phones, addrs, hours = set(), set(), set()
    for tag in soup.find_all("script", type=lambda t: t and "ld+json" in t):
        try:
            data = json.loads(tag.string or tag.get_text() or "")
        except Exception:
            continue
        for d in walk(data):
            tel = d.get("telephone")
            for t in (tel if isinstance(tel, list) else [tel]):
                p = normalize_phone_str(str(t)) if t else None
                if p:
                    phones.add(p)
            addr = d.get("address")
            if isinstance(addr, str):
                addrs.add(re.sub(r"\s+", " ", addr).strip())
            elif isinstance(addr, dict):
                bits = [addr.get(k) for k in ("streetAddress", "addressLocality", "addressRegion", "postalCode")]
                s = ", ".join(str(b) for b in bits if b)
                if s:
                    addrs.add(s)
            oh = d.get("openingHours")
            for h in (oh if isinstance(oh, list) else [oh]):
                if h:
                    hours.add(str(h).strip())
            spec = d.get("openingHoursSpecification")
            for sp in (spec if isinstance(spec, list) else [spec]):
                if isinstance(sp, dict) and sp.get("opens"):
                    days = sp.get("dayOfWeek")
                    days = ", ".join(days) if isinstance(days, list) else str(days or "")
                    hours.add(f"{days} {sp.get('opens')}-{sp.get('closes', '')}".strip())
    return phones, addrs, hours


def clean_lines(text):
    out = []
    for line in text.splitlines():
        line = re.sub(r"\s+", " ", line).strip()
        if line:
            out.append(line)
    return out


def extract(content):
    soup_full = BeautifulSoup(content, "html.parser")
    ld_phones, ld_addrs, ld_hours = jsonld_facts(soup_full)

    title = re.sub(r"\s+", " ", soup_full.title.get_text()).strip() if soup_full.title else ""

    tel_phones = set()
    for a in soup_full.select('a[href^="tel:"]'):
        p = normalize_phone_str(urllib.parse.unquote(a["href"][4:]))
        if p:
            tel_phones.add(p)
    mails = {urllib.parse.unquote(a["href"][7:].split("?")[0]).lower() for a in soup_full.select('a[href^="mailto:"]')}

    for t in soup_full(["script", "style", "noscript"]):
        t.decompose()
    full_lines = clean_lines(soup_full.get_text("\n"))
    full_text = "\n".join(full_lines)

    text_phones = {fmt_phone(m) for m in PHONE_RE.finditer(full_text)}
    mails |= {m.lower() for m in EMAIL_RE.findall(full_text)}
    hours = set(ld_hours) | {l[:120] for l in full_lines if HOURS_RE.search(l)}
    closure = sorted({m.group(0).lower() for m in CLOSURE_RE.finditer(full_text)})

    # "main" text for change detection: drop nav/header/footer/forms/copyright lines
    soup_main = BeautifulSoup(content, "html.parser")
    for t in soup_main(["script", "style", "noscript", "nav", "header", "footer", "aside", "form"]):
        t.decompose()
    main_lines = [l.lower() for l in clean_lines(soup_main.get_text("\n")) if not COPYRIGHT_RE.search(l)]

    return {
        "title": title,
        "phones": sorted(ld_phones | tel_phones | text_phones),
        "emails": sorted(mails),
        "hours": sorted(hours)[:15],
        "addresses": sorted(ld_addrs),
        "closure": closure,
        "main_lines": main_lines,
    }


def check_site(session, url, timeout):
    now = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")
    snap = {"fetched_at": now, "status": "error", "http_code": None, "final_url": url, "title": "",
            "content_hash": "", "text_z": None, "phones": [], "emails": [], "hours": [],
            "addresses": [], "closure": [], "error": ""}
    try:
        if not allowed_by_robots(session, url, timeout):
            snap["status"] = "blocked_by_robots"
            return snap
        resp = session.get(url, timeout=timeout, allow_redirects=True)
        snap["http_code"] = resp.status_code
        snap["final_url"] = resp.url
        if resp.status_code >= 400:
            snap["status"] = "http_error"
            snap["error"] = f"HTTP {resp.status_code}"
            return snap
        content = resp.content[:MAX_BYTES]
        ctype = resp.headers.get("Content-Type", "").lower()
        snap["status"] = "ok"
        if "html" not in ctype and "xml" not in ctype:
            # PDFs etc: only fingerprint the bytes
            snap["content_hash"] = hashlib.sha1(content).hexdigest()
            snap["title"] = f"[{ctype.split(';')[0] or 'file'}]"
            return snap
        data = extract(content)
        text = "\n".join(data["main_lines"])
        snap.update({
            "title": data["title"], "phones": data["phones"], "emails": data["emails"],
            "hours": data["hours"], "addresses": data["addresses"], "closure": data["closure"],
            "content_hash": hashlib.sha1(text.encode("utf-8")).hexdigest(),
            "text_z": zlib.compress(text[:200_000].encode("utf-8")),
        })
        return snap
    except Exception as exc:
        snap["error"] = f"{type(exc).__name__}: {str(exc)[:200]}"
        return snap


# ------------------------------------------------------------- comparison
def row_list(row, key):
    try:
        return json.loads(row[key] or "[]")
    except Exception:
        return []


def line_change_ratio(old_z, new_lines):
    if not old_z:
        return 0.0
    old = zlib.decompress(old_z).decode("utf-8").splitlines()
    if not old and not new_lines:
        return 0.0
    return 1.0 - difflib.SequenceMatcher(None, old, new_lines, autojunk=False).ratio()


def compare(snap, history):
    """history = previous snapshot rows, newest first. Returns list of (severity, kind, detail)."""
    changes = []
    prev = history[0] if history else None
    prev_ok = next((r for r in history if r["status"] == "ok"), None)

    if snap["status"] != "ok":
        fails_before = 0
        for r in history:
            if r["status"] == "ok":
                break
            fails_before += 1
        n = fails_before + 1
        reason = snap["error"] or snap["status"]
        sev = "HIGH" if n >= 2 else "MEDIUM"
        changes.append((sev, "site_down", f"{reason} (failing {n} run{'s' if n > 1 else ''} in a row)"))
        return changes

    if prev and prev["status"] != "ok":
        changes.append(("LOW", "recovered", "Site is reachable again"))

    if host_of(snap["final_url"]) != host_of(snap["url"]):
        if not prev_ok or host_of(prev_ok["final_url"]) != host_of(snap["final_url"]):
            changes.append(("HIGH", "moved_domain", f"{snap['url']} now lands on {snap['final_url']}"))

    if snap["closure"] and (not prev_ok or set(snap["closure"]) - set(row_list(prev_ok, "closure"))):
        new = set(snap["closure"]) - (set(row_list(prev_ok, "closure")) if prev_ok else set())
        if new:
            changes.append(("HIGH", "closure_wording", "New wording: " + ", ".join(sorted(new))))

    if not prev_ok:
        return changes  # first good look = baseline

    old_p, new_p = set(row_list(prev_ok, "phones")), set(snap["phones"])
    if old_p != new_p:
        bits = []
        if new_p - old_p:
            bits.append("added " + ", ".join(sorted(new_p - old_p)))
        if old_p - new_p:
            bits.append("removed " + ", ".join(sorted(old_p - new_p)))
        changes.append(("HIGH", "phone_changed", "; ".join(bits)))

    old_h, new_h = set(row_list(prev_ok, "hours")), set(snap["hours"])
    if old_h != new_h:
        changes.append(("MEDIUM", "hours_changed",
                        f"{len(new_h - old_h)} new / {len(old_h - new_h)} removed hours lines"))

    old_e, new_e = set(row_list(prev_ok, "emails")), set(snap["emails"])
    if old_e != new_e:
        bits = []
        if new_e - old_e:
            bits.append("added " + ", ".join(sorted(new_e - old_e)))
        if old_e - new_e:
            bits.append("removed " + ", ".join(sorted(old_e - new_e)))
        changes.append(("MEDIUM", "email_changed", "; ".join(bits)))

    old_a, new_a = set(row_list(prev_ok, "addresses")), set(snap["addresses"])
    if old_a != new_a:
        bits = []
        if new_a - old_a:
            bits.append("added " + ", ".join(sorted(new_a - old_a)))
        if old_a - new_a:
            bits.append("removed " + ", ".join(sorted(old_a - new_a)))
        changes.append(("MEDIUM", "address_changed", "; ".join(bits)))

    if snap["title"] != (prev_ok["title"] or ""):
        changes.append(("LOW", "title_changed", f"'{prev_ok['title']}' -> '{snap['title']}'"))

    if snap["content_hash"] != (prev_ok["content_hash"] or ""):
        lines = zlib.decompress(snap["text_z"]).decode("utf-8").splitlines() if snap["text_z"] else []
        ratio = line_change_ratio(prev_ok["text_z"], lines)
        if ratio >= CONTENT_CHANGE_MEDIUM:
            changes.append(("MEDIUM", "content_changed", f"~{ratio:.0%} of the page changed"))
        elif ratio >= CONTENT_CHANGE_LOW:
            changes.append(("LOW", "content_changed", f"~{ratio:.0%} of the page changed"))
        elif not snap["text_z"]:
            changes.append(("MEDIUM", "file_changed", "File contents changed"))
    return changes


# ---------------------------------------------------------------- storage
def load_sites(path):
    sites = []
    with open(path, "r", encoding="utf-8-sig", newline="") as f:
        lines = [l for l in f if l.strip() and not l.lstrip().startswith("#")]
    for row in csv.DictReader(lines):
        url = (row.get("url") or "").strip()
        if not url:
            continue
        if not url.startswith(("http://", "https://")):
            url = "https://" + url
        sites.append({"url": url, "name": (row.get("name") or "").strip(),
                      "county": (row.get("county") or "").strip(),
                      "category": (row.get("category") or "").strip()})
    return sites


def get_history(db, url, n=30):
    cur = db.execute("SELECT * FROM snapshots WHERE url=? ORDER BY id DESC LIMIT ?", (url, n))
    return cur.fetchall()


def prune_snapshot_text(db, keep=KEEP_TEXT_SNAPSHOTS):
    """Drop stored page text for all but the newest `keep` snapshots per site.

    The metadata/evidence rows stay (status, facts, hashes); only the bulky
    compressed page text is nulled, and the diff only ever reads the newest
    good snapshot's text, so history comparisons are unaffected.
    """
    urls = [r[0] for r in db.execute("SELECT DISTINCT url FROM snapshots")]
    for url in urls:
        db.execute(
            """UPDATE snapshots SET text_z = NULL
               WHERE url = ? AND text_z IS NOT NULL AND id NOT IN (
                   SELECT id FROM snapshots WHERE url = ? ORDER BY id DESC LIMIT ?)""",
            (url, url, keep),
        )
    db.commit()


def save_snapshot(db, url, snap):
    db.execute(
        """INSERT INTO snapshots (url, fetched_at, status, http_code, final_url, title, content_hash,
           text_z, phones, emails, hours, addresses, closure, error)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (url, snap["fetched_at"], snap["status"], snap["http_code"], snap["final_url"], snap["title"],
         snap["content_hash"], snap["text_z"], json.dumps(snap["phones"]), json.dumps(snap["emails"]),
         json.dumps(snap["hours"]), json.dumps(snap["addresses"]), json.dumps(snap["closure"]), snap["error"]),
    )
    db.commit()


# ----------------------------------------------------------------- report
def write_report(out_dir, findings, checked, baseline):
    os.makedirs(out_dir, exist_ok=True)
    stamp = dt.date.today().isoformat()
    findings.sort(key=lambda f: (SEV_ORDER[f["severity"]], f["county"], f["name"]))

    with open(os.path.join(out_dir, f"changes_{stamp}.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["severity", "kind", "name", "county", "category", "url", "detail"])
        w.writeheader()
        w.writerows(findings)

    md = [f"# Site watcher report - {stamp}", "",
          f"Checked {checked} sites. {len(findings)} flagged. {baseline} new baselines (first look, nothing to compare yet).", ""]
    for sev in ("HIGH", "MEDIUM", "LOW"):
        group = [f for f in findings if f["severity"] == sev]
        if not group:
            continue
        md += [f"## {sev} ({len(group)})", ""]
        for f in group:
            label = f["name"] or f["url"]
            md.append(f"- **{label}** ({f['county'] or 'no county'}) - {f['kind']}: {f['detail']}  \n  {f['url']}")
        md.append("")
    path = os.path.join(out_dir, f"report_{stamp}.md")
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(md))
    return path


# ------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description="Watch websites for changes")
    ap.add_argument("--sites", default="sites.csv")
    ap.add_argument("--db", default="watcher.db")
    ap.add_argument("--out-dir", default="reports")
    ap.add_argument("--delay", type=float, default=1.0, help="seconds between requests")
    ap.add_argument("--timeout", type=int, default=20)
    ap.add_argument("--limit", type=int, default=0, help="only check the first N sites")
    ap.add_argument("--only", default="", help="only sites whose name/url/category contains this text")
    ap.add_argument("--contact", default="https://broome-resources-hub.pages.dev",
                    help="URL or email put in the User-Agent so site owners can find you")
    args = ap.parse_args()

    if not os.path.exists(args.sites):
        sys.exit(f"Can't find {args.sites}. Create it with columns: url,name,county,category")

    sites = load_sites(args.sites)
    if args.only:
        needle = args.only.lower()
        sites = [s for s in sites if needle in f"{s['name']} {s['url']} {s['category']}".lower()]
    if args.limit:
        sites = sites[: args.limit]
    if not sites:
        sys.exit("No sites to check.")

    db = sqlite3.connect(args.db)
    db.row_factory = sqlite3.Row
    db.executescript(SCHEMA)
    session = build_session(args.contact)

    findings, baseline = [], 0
    for i, site in enumerate(sites, 1):
        url = site["url"]
        db.execute("INSERT OR REPLACE INTO sites (url,name,county,category) VALUES (?,?,?,?)",
                   (url, site["name"], site["county"], site["category"]))
        history = get_history(db, url)
        snap = check_site(session, url, args.timeout)
        snap["url"] = url
        changes = compare(snap, history)
        save_snapshot(db, url, snap)

        if snap["status"] == "ok" and not any(r["status"] == "ok" for r in history):
            baseline += 1
        for sev, kind, detail in changes:
            findings.append({"severity": sev, "kind": kind, "name": site["name"], "county": site["county"],
                             "category": site["category"], "url": url, "detail": detail})
        flag = f"{len(changes)} flag(s)" if changes else "no change"
        print(f"[{i}/{len(sites)}] {snap['status']:<17} {flag:<10} {url}")
        if i < len(sites):
            time.sleep(args.delay)

    prune_snapshot_text(db)
    path = write_report(args.out_dir, findings, len(sites), baseline)
    sev_counts = {s: sum(1 for f in findings if f["severity"] == s) for s in SEV_ORDER}
    print(f"\nDone. HIGH={sev_counts['HIGH']} MEDIUM={sev_counts['MEDIUM']} LOW={sev_counts['LOW']}")
    print(f"Report: {path}")


if __name__ == "__main__":
    main()
