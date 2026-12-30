#!/usr/bin/env python3
"""Source harvest for wiki pre-fills (Sarge, Dec 30 2026; Dan's call, brief from Deeds the same morning).
For each pre-filled page, read the provider's OWN pages (home, then services / hours / eligibility / forms / contact)
and hand the worker the text with its address and the date it was read, so the worker reads instead of searching.

The reading itself is the existing "Read pages" job (tools/read/jina_read.py, .github/workflows/read-pages.yml):
push a list to staging/read/<job>.txt and GitHub reads every address and saves the text to staging/read/out/<job>/.
Nothing here opens a page. Free, detached, no sign-ins, provider's own site only.

  python3 tools/wiki_harvest.py list   BATCHDIR JOB     write staging/read/JOB.txt: each page's official site (pass 1)
  python3 tools/wiki_harvest.py links  BATCHDIR JOB     after pass 1 is read: write staging/read/JOB-2.txt with each
                                                        provider's own services/hours/eligibility/forms/contact pages
  python3 tools/wiki_harvest.py attach BATCHDIR JOB     write BATCHDIR/<slug>.sources.md (the text, address, date read),
                                                        add the pages that were read to the page's "sources" with an
                                                        empty "checked", and note it in "_todo"

BATCHDIR is a folder made by tools/wiki_prefill.py. Holds and safety lanes are never harvested: those pages are skipped
and named in BATCHDIR/_HARVEST.md."""
import glob, json, os, re, sys
from urllib.parse import urljoin, urlparse
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import wiki_check as C

WANT = re.compile(r'(?i)service|program|what-we-do|hours|location|visit|contact|about|eligib|qualif|apply|application|intake|'
                  r'form|faq|fees?|cost|pricing|rates|menu|schedule|pantry|clinic|appointment|get-help|need-help|resources')
SKIP = re.compile(r'(?i)\.(pdf|jpe?g|png|gif|zip|docx?|xlsx?|mp4|ics)(\?|$)|/(wp-|tag/|category/|author/|cart|checkout|login|'
                  r'account|donate|shop|product|blog/|news/|event|calendar|privacy|terms)|mailto:|tel:|#|\?(share|replytocom)')
NOT_OWN = re.compile(r'(?i)facebook\.com|instagram\.com|linktr\.ee|twitter\.com|x\.com|youtube\.com|yelp\.|google\.|'
                     r'mapquest|opengovny|bizapedia|opencorporates|npino|manta\.com|chamberofcommerce\.com|dnb\.com|linkedin\.com')
BLOCKED = re.compile(r'(?i)one moment, please|just a moment|checking your browser|enable javascript and cookies|verify you are human|access denied|attention required|are you a robot|captcha')
PER_PROVIDER = 5        # sub-pages read per provider in pass 2
MAX_TEXT = 12000        # characters of each page kept in the worker's file


def host(u):
    try: n = urlparse(u).netloc
    except ValueError:   # a malformed address (Google Docs exports give '[https\\://x](https://x)') must not stop a whole run
        m = re.search(r'https?://([^/\s)\]>]+)', str(u).replace('\\', '')); n = m.group(1) if m else ''
    return re.sub(r'^www\.', '', n.lower())


def pages(batch):
    out = []
    for f in sorted(glob.glob(os.path.join(batch, '*.json'))):
        s = json.load(open(f, encoding='utf-8'))
        blob = json.dumps(s, ensure_ascii=False)
        lane = C.FENCE.search(' '.join([s.get('name', ''), s.get('slug', ''), s.get('area', '')]))
        hold = C.HOLDS.search(blob)
        out.append((f, s, 'hold' if hold else 'safety lane' if lane and not os.environ.get('HARVEST_SAFETY_LANES') else ''))   # safety lanes: Sarge's own runs only
    return out


def index(job):
    p = os.path.join(ROOT, 'staging/read/out', job, 'index.json')
    return (json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}), os.path.dirname(p)


def text_of(job, url):
    idx, d = index(job)
    r = idx.get(url)
    if not r or not r.get('ok'):
        return None, (r or {}).get('note', 'not read yet'), ''
    t = open(os.path.join(d, r['file']), encoding='utf-8').read()
    if BLOCKED.search(t[:1500]) or len(re.sub(r'\s+', ' ', t)) < 300:
        return None, 'the site showed a robot check or an empty page instead of its content', ''
    return t, '', r.get('when', '')[:10]


def cmd_list(batch, job):
    urls, notes = [], []
    for f, s, stop in pages(batch):
        if stop:
            notes.append(f'{s.get("slug")}: not harvested ({stop}). Goes to Sarge.'); continue
        own = [x['url'] for x in s.get('sources') or [] if x.get('url') and not NOT_OWN.search(x['url'])]
        if not own:
            notes.append(f'{s.get("slug")}: no official site on the card (or only a social or directory link). The worker finds the provider\'s own page.'); continue
        urls += [u for u in own if u not in urls]
    os.makedirs(os.path.join(ROOT, 'staging/read'), exist_ok=True)
    open(os.path.join(ROOT, 'staging/read', job + '.txt'), 'w').write(
        f'# wiki harvest pass 1 (official sites) for {os.path.basename(os.path.abspath(batch))}\n' + '\n'.join(urls) + '\n')
    open(os.path.join(batch, '_HARVEST.md'), 'w', encoding='utf-8').write('# Harvest notes\n\n' + '\n'.join(f'- {n}' for n in notes) + '\n')
    print('pass 1 addresses', len(urls), 'skipped', len(notes))


def cmd_links(batch, job):
    urls = []
    for f, s, stop in pages(batch):
        if stop: continue
        for x in s.get('sources') or []:
            home = x.get('url')
            if not home or NOT_OWN.search(home): continue
            if urlparse(home).path.strip('/').count('/') >= 1: continue   # a chain's own location page: that page is the source, not the corporate site
            t, _, _ = text_of(job, home)
            if not t: continue
            found = {}
            for label, link in re.findall(r'\[([^\]]{0,80})\]\(([^)\s]+)\)', t):
                u = urljoin(home, link).split('#')[0].rstrip('/')
                if host(u) != host(home) or SKIP.search(u) or u.rstrip('/') == home.rstrip('/'): continue
                if WANT.search(urlparse(u).path) or WANT.search(label):
                    score = len(WANT.findall(urlparse(u).path + ' ' + label)) - urlparse(u).path.count('/') * 0.2
                    found[u] = max(found.get(u, -9), score)
            urls += [u for u, _ in sorted(found.items(), key=lambda kv: -kv[1])[:PER_PROVIDER] if u not in urls]
    open(os.path.join(ROOT, 'staging/read', job + '-2.txt'), 'w').write(
        f'# wiki harvest pass 2 (services, hours, eligibility, forms, contact pages on each provider\'s own site)\n' + '\n'.join(urls) + '\n')
    print('pass 2 addresses', len(urls))


def clean(t):
    t = re.sub(r'<!--.*?-->', '', t, flags=re.S)
    t = re.sub(r'!\[[^\]]*\]\([^)]*\)', '', t)                      # images
    t = re.sub(r'\[([^\]]*)\]\((?:[^)]*)\)', r'\1', t)              # keep link words, drop addresses
    t = re.sub(r'(?m)^#{1,6} ', '#### ', t)                          # the page's own headings sit under our address headings
    t = re.sub(r'\n{3,}', '\n\n', t).strip()
    return t[:MAX_TEXT] + ('\n\n[cut here: the page is longer; open the address above for the rest]' if len(t) > MAX_TEXT else '')


def cmd_attach(batch, job):
    idx2, _ = index(job + '-2')
    n = 0
    for f, s, stop in pages(batch):
        if stop: continue
        homes = [x['url'] for x in s.get('sources') or [] if x.get('url') and not x.get('harvested') and not NOT_OWN.search(x['url'])]
        got, failed, seen = [], [], set()
        for home in homes:
            for job_, urls in ((job, [home]), (job + '-2', [u for u in idx2 if host(u) == host(home)])):
                for u in urls:
                    if u in seen: continue
                    seen.add(u)
                    t, why, when = text_of(job_, u)
                    if t: got.append((u, when, clean(t)))
                    else: failed.append((u, why))
        if not got and not failed: continue
        L = [f'# Source text for: {s.get("name")}', '',
             'Read by the Read pages job from the provider\'s own site. Read it here instead of searching. Nothing below is on the page yet: '
             'you write the page, cite the address, and put the date in that source\'s "checked" once you have read it.', '']
        for u, when, t in got:
            L += [f'## {u}', f'Read {when}.', '', t, '']
        if failed:
            L += ['## Could not be read (open these yourself, or leave them out)'] + [f'- {u}: {why}' for u, why in failed] + ['']
        open(f[:-5] + '.sources.md', 'w', encoding='utf-8').write('\n'.join(L))
        have = {x.get('url') for x in s.get('sources') or []}
        s['sources'] = [x for x in s.get('sources') or [] if not x.get('harvested')]   # an earlier attach is replaced, not doubled
        have = {x.get('url') for x in s['sources']}
        for u, when, t in got:
            if u not in have:
                title = (re.search(r'(?m)^Title: (.+)$', t) or re.search(r'(?m)^# (.+)$', t))
                s.setdefault('sources', []).append({'t': (title.group(1).strip()[:90] if title else host(u)), 'url': u, 'kind': 'org', 'checked': '', 'harvested': True})
        note = f'Source text is in {os.path.basename(f)[:-5]}.sources.md ({len(got)} of the provider\'s own pages, with the date each was read). Read that first.'
        if s.get('_todo') is not None:
            s['_todo'] = [note] + [x for x in s['_todo'] if not x.startswith('Source text is in ')]
        json.dump(s, open(f, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
        n += 1
    print('pages with source text attached', n)


if __name__ == '__main__':
    if len(sys.argv) != 4 or sys.argv[1] not in ('list', 'links', 'attach'):
        sys.exit(__doc__)
    {'list': cmd_list, 'links': cmd_links, 'attach': cmd_attach}[sys.argv[1]](sys.argv[2], sys.argv[3])
