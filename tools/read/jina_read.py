#!/usr/bin/env python3
"""Read web pages through Jina Reader (https://r.jina.ai/) and save clean text for the crew.
How the crew uses it: add a list file staging/read/<job-name>.txt (one web address per line; '#' lines are notes)
and push it. The "Read pages" workflow reads each address and saves the text to staging/read/out/<job-name>/<n>-<site>.md,
plus an index.md saying what worked and what failed. Addresses already saved are skipped, so a list can grow over time.
The key is NEVER in a file: it comes from the JINA_API_KEY secret. Without it the job still works, just slower
(20 pages a minute instead of 500).
For pages Jina can't read (heavy JavaScript sites), put a line "# engine: crawl4ai" in the list: the job then reads
that list with Crawl4AI (open source, real browser, installed in the job, no key and no credits)."""
import os, re, sys, time, json, urllib.request, urllib.error, datetime as dt
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
KEY = os.environ.get('JINA_API_KEY', '').strip()
PAUSE = 0.15 if KEY else 3.2   # stay under 500/min with the key, 20/min without
MAX_PER_RUN = int(os.environ.get('MAX_PAGES', '300'))
RETRY = os.environ.get('RETRY_FAILED', '') == '1'
def slug(u):
    s = re.sub(r'^https?://(www\.)?', '', u); s = re.sub(r'[^A-Za-z0-9]+', '-', s).strip('-').lower()
    return s[:80] or 'page'
def read(url):
    global KEY, PAUSE
    def get(key):
        req = urllib.request.Request('https://r.jina.ai/' + url, headers={'Accept': 'text/plain', 'User-Agent': 'ResourceHubs-reader/1.0', **({'Authorization': 'Bearer ' + key} if key else {})})
        with urllib.request.urlopen(req, timeout=90) as r: return r.read().decode('utf-8', 'replace')
    try: return get(KEY)
    except urllib.error.HTTPError as e:
        # 401/402 with the key means the key is used up or refused (Dec 30 2026). No spending: drop to the free, keyless,
        # slower mode for the rest of the run instead of failing every page.
        if KEY and e.code in (401, 402):
            print('reader key refused (HTTP %d): going on without it, 20 pages a minute' % e.code)
            KEY = ''; PAUSE = 3.2; time.sleep(PAUSE); return get('')
        raise
_C4 = None
def read_c4(url):
    """Crawl4AI, open source, run inside the GitHub job: real browser, no key, no credits."""
    global _C4
    import asyncio
    from crawl4ai import AsyncWebCrawler
    async def go():
        async with AsyncWebCrawler() as c:
            r = await c.arun(url=url)
            if not r.success: raise RuntimeError(r.error_message or 'crawl failed')
            md = r.markdown
            return getattr(md, 'raw_markdown', None) or str(md)
    return asyncio.run(go())
def run(listfile, budget):
    job = os.path.splitext(os.path.basename(listfile))[0]
    out = os.path.join(ROOT, 'staging/read/out', job); os.makedirs(out, exist_ok=True)
    lines = open(listfile).read().splitlines()
    engine = 'crawl4ai' if any(re.match(r'#\s*engine:\s*crawl4ai', l, re.I) for l in lines) else 'jina'
    urls = [l.strip() for l in lines if l.strip() and not l.strip().startswith('#')]
    urls = [u if re.match(r'https?://', u) else 'https://' + u for u in urls]
    idx_path = os.path.join(out, 'index.json'); idx = json.load(open(idx_path)) if os.path.exists(idx_path) else {}
    idx = {u: v for u, v in idx.items() if v.get('note') not in ('HTTP 401', 'HTTP 402')}
    done = 0
    for i, u in enumerate(urls, 1):
        if idx.get(u, {}).get('ok') or budget <= 0: continue
        if u in idx and not RETRY: continue   # tried before and failed: not tried again unless RETRY_FAILED=1 (it was eating most of each run)
        name = f'{i:03d}-{slug(u)}.md'
        try:
            txt = read_c4(u) if engine == 'crawl4ai' else read(u); dead = re.search(r'Target URL returned error (4\d\d|5\d\d)', txt[:600]); ok = len(txt.strip()) > 50 and not dead
            if ok: open(os.path.join(out, name), 'w', encoding='utf-8').write(f'<!-- read {dt.date.today()} from {u} via {"Crawl4AI" if engine == "crawl4ai" else "Jina Reader"} -->\n' + txt)
            idx[u] = {'ok': ok, 'file': name if ok else '', 'chars': len(txt), 'when': dt.datetime.utcnow().isoformat(timespec='seconds') + 'Z', 'note': '' if ok else ('page gone: ' + dead.group(0)[-9:] if dead else 'empty page')}
        except urllib.error.HTTPError as e:
            idx[u] = {'ok': False, 'note': f'HTTP {e.code}', 'when': dt.datetime.utcnow().isoformat(timespec='seconds') + 'Z'}
        except Exception as e:
            idx[u] = {'ok': False, 'note': str(e)[:120], 'when': dt.datetime.utcnow().isoformat(timespec='seconds') + 'Z'}
        done += 1; budget -= 1; time.sleep(PAUSE if engine == 'jina' else 0.5)
    json.dump(idx, open(idx_path, 'w'), indent=1)
    good = sum(1 for u in urls if idx.get(u, {}).get('ok')); bad = [u for u in urls if u in idx and not idx[u]['ok']]
    with open(os.path.join(out, 'index.md'), 'w') as f:
        f.write(f'# {job}\n\nRead {good} of {len(urls)} pages. Failed: {len(bad)}. Not tried yet: {len(urls) - good - len(bad)}.\n\n')
        for u in urls:
            r = idx.get(u)
            f.write(f'- {"OK" if r and r["ok"] else ("FAILED (" + r["note"] + ")" if r else "waiting")} — {u}' + (f' → {r["file"]}' if r and r.get('file') else '') + '\n')
    print(f'{job}: read {done} this run; {good}/{len(urls)} saved, {len(bad)} failed')
    return budget
if __name__ == '__main__':
    files = sys.argv[1:] or sorted(f for f in (os.path.join(ROOT, 'staging/read', x) for x in os.listdir(os.path.join(ROOT, 'staging/read'))) if f.endswith('.txt'))
    print('key:', 'yes (fast)' if KEY else 'no (20 pages a minute)')
    b = MAX_PER_RUN
    for f in files: b = run(f, b)
