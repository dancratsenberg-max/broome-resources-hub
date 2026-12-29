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
# Dec 28 (Sarge, Deeds restore spec; Dan's verdicts: Sentry KEEP AND EXPAND, Clarity KEEP): one telemetry file per county.
TELE = b'<script defer src="/assets/telemetry.js"></script>\n'
# Dec 28 (Sarge, Tally register U12): pages without the full header (shell.js) still follow display and language settings.
SETTINGS = b'<script src="/assets/settings-lite.js"></script>\n'
def settings(c):
    n = 0
    for p in pages(c):
        b = p.read_bytes()
        if b'shell.js' in b or SETTINGS in b: continue
        m = HEAD_END.search(b)
        if not m: continue
        p.write_bytes(b[:m.start()] + SETTINGS + b[m.start():]); n += 1
    return n
CLARITY = {'broome': 'zs35dh06pa', 'tioga': '100cmcy4aoo', 'jefferson': '100cmyq5rki'}
def actions(c):
    n = 0
    for p in pages(c):
        b = p.read_bytes()
        if not ANY_TAG.search(b): continue
        if ACTIONS in b and TELE in b: continue
        m = HEAD_END.search(b); at = m.start() if m else None
        if at is None:
            m = ANY_TAG.search(b); e = b.find(b'</script>', m.end()); e = b.find(b'</script>', e + 9); at = (e + 10 if b[e + 9:e + 10] == b'\n' else e + 9) if e > 0 else None
        if at is None: continue
        add = (b'' if ACTIONS in b else ACTIONS) + (b'' if TELE in b else TELE)
        p.write_bytes(b[:at] + add + b[at:]); n += 1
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
    return n + actions(c) + settings(c)

def check(c):
    bad = []
    for p in everypage(c):
        b = p.read_bytes(); at = b.find(SHIM); first = min([i for i in (b.find(x) for x in (b'sentry-cdn', b'"clarity"', b'googletagmanager')) if i >= 0] or [len(b)])
        if b.count(SHIM) != 1 or at > first: bad.append((str(p), 'private-search.js missing, doubled or after a tracker'))
    # Dec 28, 2026 (Dan reversed the Dec 22 removal): trackers only through assets/telemetry.js, with its privacy conditions.
    for p in everypage(c):
        b = p.read_bytes()
        if b'sentry-cdn.com' in b or b'clarity.ms' in b: bad.append((str(p), 'Sentry or Clarity written into a page, not via telemetry.js'))
    t = (pathlib.Path('sites') / c / 'assets' / 'telemetry.js')
    tb = t.read_text() if t.exists() else ''
    need = ["sendDefaultPii:false", "CLARITY='%s'" % CLARITY[c], "COUNTY='%s'" % c, "data-clarity-mask", "/bundle.min.js", "__SENTRY_RELEASE__"]
    for k in need:
        if k not in tb: bad.append((str(t), 'telemetry.js missing ' + k))
    for k in ('replay', 'Replay', 'tracing', 'tracesSampleRate', 'sendDefaultPii:true'):
        if k in tb.split('*/', 1)[-1]: bad.append((str(t), 'telemetry.js must not have ' + k))
    for k, i in CLARITY.items():
        if k != c and i in tb: bad.append((str(t), 'another county Clarity ID'))
    for p in pages(c):
        b = p.read_bytes(); ids = ANY_TAG.findall(b)
        if ids != [IDS[c].encode()] or b.count(tag(c)) != 1: bad.append((str(p), ids))
        if any(i.encode() in b for k, i in IDS.items() if k != c): bad.append((str(p), 'another county ID'))
        if b.count(TELE) != 1: bad.append((str(p), 'telemetry.js tag missing or doubled'))
        if b'shell.js' not in b and HEAD_END.search(b) and b.count(SETTINGS) != 1: bad.append((str(p), 'settings-lite.js missing or doubled'))
    for s in SKIP:
        q = pathlib.Path('sites') / c / s
        if q.exists() and (ANY_TAG.search(q.read_bytes()) or TELE in q.read_bytes()): bad.append((str(q), 'must stay untagged'))
    return bad

if __name__ == '__main__':
    if '--check' in sys.argv:
        bad = [x for c in IDS for x in check(c)]
        for x in bad[:40]: print(*x)
        print(f'{len(bad)} problems'); sys.exit(1 if bad else 0)
    for c in sys.argv[1:] or IDS: print(c, stamp(c), 'edits')
