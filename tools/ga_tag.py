"""Google Analytics tag: one county, one measurement ID, on every page of that county's site.

Idempotent: a page that already has its tag is left alone. Run after any builder that writes pages:
  python3 tools/ga_tag.py broome tioga jefferson      (stamp)
  python3 tools/ga_tag.py --check                     (stamp nothing; fail on a missing, doubled or wrong-county tag)
tools/hub_build.py runs it by itself, so Yesterday's News and the answer pages are covered.

SKIP, community/ and alerts/: these pages carry a live invite, handover or agency code in their address, and Google
Analytics sends the page address to Google. Leave them untagged unless the token leaves the address first.
SKIP, apps/: these two block every outside script on purpose (their own Content-Security-Policy).
"""
import pathlib, re, sys

IDS = {'broome': 'G-WT2FMTV0E5', 'tioga': 'G-52WVE4LZ5S', 'jefferson': 'G-NJH55Q8RT1'}
SKIP = {'community/account.html', 'community/group.html', 'community/handover.html',
        'alerts/index.html', 'alerts/agency.html',
        'apps/paper-scan/index.html', 'apps/basics-today/index.html'}
# Runs first on every page: typed search words leave the address before any tracker starts (assets/private-search.js).
SHIM = b'<script src="/assets/private-search.js"></script>\n'
OLD = '''<script async src="https://www.googletagmanager.com/gtag/js?id=%s"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', '%s');
</script>
'''
# Second lock on the same door: Google is told the page address without anything after the "?" (campaign labels stay).
SNIPPET = '''<script async src="https://www.googletagmanager.com/gtag/js?id=%s"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  function gaClean(a){try{var u=new URL(a);Array.from(u.searchParams.keys()).forEach(function(k){if(!/^(utm_[a-z_]+|gclid|fbclid)$/.test(k))u.searchParams.delete(k)});u.hash='';return u.href}catch(e){return ''}}
  gtag('js', new Date());
  gtag('config', '%s', {page_location: gaClean(location.href), page_referrer: gaClean(document.referrer)});
</script>
'''
HEAD_OPEN = re.compile(rb'<head(\s[^>]*)?>\r?\n?', re.I)
HEAD_END = re.compile(rb'</head\s*>', re.I)
TITLE_END = re.compile(rb'</title\s*>', re.I)   # pages written without <head> tags: the title still sits in the head
META = re.compile(rb'<meta\b[^>]*>', re.I)      # last resort: a page with neither
ANY_TAG = re.compile(rb'googletagmanager\.com/gtag/js\?id=(G-[A-Z0-9]+)')

def tag(c): return (SNIPPET % (IDS[c], IDS[c])).encode()

# Dec 27 (Sarge, Deeds GA4 brief): named action events (call_tap, email_tap, directions_click, provider_click),
# additive on every tagged page; the GA snippet above is unchanged.
ACTIONS = b'<script defer src="/assets/ga-actions.js"></script>\n'
def actions(c):
    n = 0
    for p in pages(c):
        b = p.read_bytes()
        if ACTIONS in b or not ANY_TAG.search(b): continue
        m = HEAD_END.search(b); at = m.start() if m else None
        if at is None:
            m = ANY_TAG.search(b); e = b.find(b'</script>', m.end()); e = b.find(b'</script>', e + 9); at = (e + 10 if b[e + 9:e + 10] == b'\n' else e + 9) if e > 0 else None
        if at is None: continue
        p.write_bytes(b[:at] + ACTIONS + b[at:]); n += 1
    return n

def everypage(c): return sorted((pathlib.Path('sites') / c).rglob('*.html'))

def shim(c):
    n = 0
    for p in everypage(c):
        b = p.read_bytes()
        if SHIM in b: continue
        m = HEAD_OPEN.search(b); at = m.end() if m else None
        if at is None:
            m = META.search(b); at = m.start() if m else None
        if at is None: print(f'no place for private-search.js: {p}'); continue
        p.write_bytes(b[:at] + SHIM + b[at:]); n += 1
    return n

def pages(c):
    root = pathlib.Path('sites') / c
    for p in sorted(root.rglob('*.html')):
        if p.relative_to(root).as_posix() not in SKIP: yield p

def stamp(c):
    n = shim(c); old = (OLD % (IDS[c], IDS[c])).encode()
    for p in pages(c):
        b = p.read_bytes()
        if old in b: p.write_bytes(b.replace(old, tag(c))); n += 1; continue
        if ANY_TAG.search(b): continue
        m = HEAD_END.search(b); at = m.start() if m else None
        if at is None:
            m = TITLE_END.search(b) or META.search(b); at = m.end() if m else None
        if at is None: print(f'no head, title or meta, not tagged: {p}'); continue
        p.write_bytes(b[:at] + tag(c) + b[at:]); n += 1
    return n + actions(c)

def check(c):
    bad = []
    for p in everypage(c):
        b = p.read_bytes(); at = b.find(SHIM); first = min([i for i in (b.find(x) for x in (b'sentry-cdn', b'"clarity"', b'googletagmanager')) if i >= 0] or [len(b)])
        if b.count(SHIM) != 1 or at > first: bad.append((str(p), 'private-search.js missing, doubled or after a tracker'))
    for p in everypage(c):   # Dan's ruling, Dec 22, 2026: Sentry and Microsoft Clarity stay off all three sites
        b = p.read_bytes()
        if b'sentry-cdn.com' in b or b'clarity.ms' in b: bad.append((str(p), 'Sentry or Clarity is back'))
    for p in pages(c):
        b = p.read_bytes(); ids = ANY_TAG.findall(b)
        if ids != [IDS[c].encode()] or b.count(tag(c)) != 1: bad.append((str(p), ids))
        if any(i.encode() in b for k, i in IDS.items() if k != c): bad.append((str(p), 'another county ID'))
    for s in SKIP:
        q = pathlib.Path('sites') / c / s
        if q.exists() and ANY_TAG.search(q.read_bytes()): bad.append((str(q), 'must stay untagged'))
    return bad

if __name__ == '__main__':
    if '--check' in sys.argv:
        bad = [x for c in IDS for x in check(c)]
        for x in bad[:40]: print(*x)
        print(f'{len(bad)} problems'); sys.exit(1 if bad else 0)
    for c in sys.argv[1:] or IDS: print(c, stamp(c), 'edits')
