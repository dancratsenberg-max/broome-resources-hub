"""Phrase checker (Dan, Dec 29, 2026): run the master phrase list through each Hub's own search page,
locally, against the built site files. No network, no paid APIs, nothing logged anywhere.

It opens sites/<county>/search.html?q=<phrase> in a local headless Chrome (the real search code,
same as residents get), reads what comes back, and sorts every phrase into:
  PASS   results came back and (if the row says what it should find) an expected guide or place is there
  EMPTY  nothing came back: no listings and no guide           -> Wiki pages needed
  WRONG  results came back, but none of the expected guides/places -> Search work (trigger words or ranking)

Usage:
  python3 tools/search/build_master_phrases.py            # refresh the list first
  python3 tools/search/phrase_check.py                    # everything, all live counties
  python3 tools/search/phrase_check.py --county broome --kind slang,fragment --limit 200
  python3 tools/search/phrase_check.py --sample 300       # quick random spot check
Output (tools/search/results/<date>-<slice>/, every file name tagged with the slice so runs never overwrite each other):
  all.csv          every phrase checked, with what came back
  wiki-needed.csv  EMPTY rows   (for the Wiki pages needed folder)
  search-work.csv  WRONG rows   (for the Search work folder)
  summary.txt      counts per county and kind
"""
import argparse, asyncio, csv, datetime, functools, http.server, json, os, random, socketserver, threading, urllib.parse
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
COUNTIES = json.load(open(os.path.join(HERE, 'counties.json')))

JS = """() => {
  const main = document.getElementById('brh52-main') || document.body;
  const r = document.getElementById('results');
  const txt = r ? r.innerText : '';
  const hrefs = [...main.querySelectorAll('a[href]')].map(a => a.getAttribute('href'));
  const guides = [], ids = [];
  for (const h of hrefs) {
    let m = h.match(/\\/situations\\/guide\\/([a-z0-9-]+)\\.html/); if (m && !guides.includes(m[1])) guides.push(m[1]);
    m = h.match(/#r-((?:P|TI|JE|TI-K|JE-K)[-A-Z0-9]+)/) || h.match(/\\/place\\/(?:[^\\/]*\\/)?((?:P|TI|JE)-[A-Z0-9-]+)/);
    if (m && !ids.includes(m[1])) ids.push(m[1]);
  }
  const shown = (txt.match(/Showing (\\d+) of (\\d+) matches/) || [])[2] || '';
  const none = /No listings match those words/.test(txt);
  return {guides, ids, total: shown, none, first: (r && r.querySelector('h3,h2,a') ? r.querySelector('h3,h2,a').innerText.trim().slice(0, 90) : '')};
}"""

def serve(path):
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Quiet, directory=path)
    s = socketserver.ThreadingTCPServer(('127.0.0.1', 0), h); s.daemon_threads = True
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s

def judge(row, got):
    eg = [g for g in row['expect_guides'].split('|') if g]
    ei = [i for i in row['expect_ids'].split('|') if i]
    if got.get('error'): return 'ERROR', ''
    if got['none'] and not got['guides']: return 'EMPTY', ''
    if not eg and not ei: return 'PASS', ''
    hits = [('guide', g) for g in got['guides'] if g in eg] + [('place', i) for i in got['ids'] if i in ei]
    if hits: return 'PASS', f'{hits[0][0]}:{hits[0][1]}'
    return 'WRONG', ''

async def worker(ctx, base, q, out, bar):
    pg = await ctx.new_page()
    await pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base) and r.request.resource_type not in ('image', 'media', 'font') else r.abort())
    while True:
        try: row = q.get_nowait()
        except asyncio.QueueEmpty: break
        got = {}
        for attempt in (1, 2):   # one retry: the page sometimes rewrites its own address mid-load
            try:
                await pg.goto(f"{base}/search.html?q={urllib.parse.quote(row['phrase'])}", wait_until='domcontentloaded', timeout=20000)
                await pg.wait_for_function("()=>{const r=document.getElementById('results');return r&&r.innerText.trim().length>20}", timeout=15000)
                try: await pg.wait_for_load_state('networkidle', timeout=6000)   # the best-match card needs the search brain file
                except Exception: pass
                await pg.wait_for_timeout(250)
                got = await pg.evaluate(JS); break
            except Exception as e:
                got = {'error': str(e)[:400], 'guides': [], 'ids': [], 'none': False, 'total': '', 'first': ''}
        res, hit = judge(row, got)
        out.append(dict(row, result=res, matched=hit, results_total=got.get('total', ''), guides_shown='|'.join(got.get('guides', [])[:6]),
                        places_shown='|'.join(got.get('ids', [])[:8]), first_result=got.get('first', ''), error=got.get('error', '')))
        bar[0] += 1
        if bar[0] % 250 == 0: print(f'  {bar[0]}/{bar[1]}', flush=True)
    await pg.close()

async def run(rows, workers):
    out = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for c in sorted({r['county'] for r in rows}):
            cr = [r for r in rows if r['county'] == c]
            srv = serve(os.path.join(ROOT, COUNTIES[c]['site']))
            base = f'http://127.0.0.1:{srv.server_address[1]}'
            print(f'{c}: {len(cr)} phrases', flush=True)
            q = asyncio.Queue(); [q.put_nowait(r) for r in cr]
            ctx = await b.new_context(service_workers='block')
            bar = [0, len(cr)]
            await asyncio.gather(*[worker(ctx, base, q, out, bar) for _ in range(workers)])
            await ctx.close(); srv.shutdown()
        await b.close()
    return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--county'); ap.add_argument('--kind'); ap.add_argument('--limit', type=int)
    ap.add_argument('--sample', type=int); ap.add_argument('--workers', type=int, default=6)
    ap.add_argument('--out'); ap.add_argument('--slice', help='a name from slices.json (w1-broome, w2-tioga, w3-jefferson, w4-learned)')
    ap.add_argument('--part', help='k/n: take only the k-th of n equal pieces of the slice, e.g. 1/2')
    a = ap.parse_args()
    live = [c for c, v in COUNTIES.items() if v.get('enabled') and os.path.isdir(os.path.join(ROOT, v['site']))]
    rows = list(csv.DictReader(open(os.path.join(HERE, 'master_phrases.csv'))))
    rows = [r for r in rows if r['county'] in live]
    tag = a.slice or 'adhoc'
    if a.slice:
        sl = json.load(open(os.path.join(HERE, 'slices.json')))[a.slice]
        a.county = a.county or sl.get('county'); a.kind = a.kind or sl.get('kind')
    if a.county: rows = [r for r in rows if r['county'] in a.county.split(',')]
    if a.kind: rows = [r for r in rows if r['kind'] in a.kind.split(',')]
    if a.sample: random.seed(29); rows = random.sample(rows, min(a.sample, len(rows)))
    if a.part:
        k, n = map(int, a.part.split('/')); rows = rows[k - 1::n]; tag += f'-p{k}of{n}'
    if a.limit: rows = rows[:a.limit]
    print(f'slice {tag}: {len(rows)} phrases', flush=True)
    out = asyncio.run(run(rows, a.workers))
    err = [r for r in out if r['result'] == 'ERROR']
    if err:   # a busy machine makes some page loads time out: give those one quiet second pass, one tab
        print(f'retrying {len(err)} timed-out phrases one at a time', flush=True)
        keep = [r for r in out if r['result'] != 'ERROR']
        again = asyncio.run(run([{k: r[k] for k in ('phrase', 'kind', 'county', 'expect_guides', 'expect_ids', 'urgent', 'source')} for r in err], 1))
        out = keep + again
    d = a.out or os.path.join(HERE, 'results', f'{datetime.date.today().isoformat()}-{tag}')
    os.makedirs(d, exist_ok=True)
    def write(name, rs, cols=None):
        cols = cols or (list(out[0].keys()) if out else ['phrase'])
        with open(os.path.join(d, name), 'w', newline='') as fh:
            w = csv.DictWriter(fh, fieldnames=cols); w.writeheader(); w.writerows(rs)
    out.sort(key=lambda r: (r['county'], r['result'], r['urgent'] != '1', r['kind'], r['phrase']))
    for r in out: r['slice'] = tag
    write(f'all-{tag}.csv', out)
    write(f'wiki-needed-{tag}.csv', [r for r in out if r['result'] == 'EMPTY'])
    write(f'search-work-{tag}.csv', [r for r in out if r['result'] == 'WRONG'])
    write(f'errors-{tag}.csv', [r for r in out if r['result'] == 'ERROR'])
    from collections import Counter
    cnt = Counter((r['county'], r['kind'], r['result']) for r in out)
    lines = [f'Phrase check {datetime.datetime.now():%Y-%m-%d %H:%M}  rows={len(out)}']
    for c in sorted({k[0] for k in cnt}):
        tot = Counter(r['result'] for r in out if r['county'] == c)
        lines.append(f'\n{c}: ' + ', '.join(f'{k} {v}' for k, v in sorted(tot.items())))
        for kind in sorted({k[1] for k in cnt if k[0] == c}):
            lines.append(f'  {kind:10s} ' + ', '.join(f'{res} {cnt[(c, kind, res)]}' for res in ('PASS', 'EMPTY', 'WRONG', 'ERROR') if cnt[(c, kind, res)]))
    open(os.path.join(d, f'summary-{tag}.txt'), 'w').write('\n'.join(lines) + '\n')
    print('\n'.join(lines)); print('wrote', d)

if __name__ == '__main__':
    main()
