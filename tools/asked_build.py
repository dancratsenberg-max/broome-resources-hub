#!/usr/bin/env python3
"""asked_build.py (Sarge side-panel thread, Dec 30 2026): put CHECKED question-fill answers on the listing cards.

Dan's idea: for every listing, ask what a person is looking for, and answer it. The workers' returns go through
tools/qfill_parse.py and tools/wiki_fill_check.py first. This takes the checker's output and writes what the site shows.

  python3 tools/asked_build.py <repo root> CHECKED.json [CHECKED.json ...] --returns <folder of the return .md files> [--date "Dec 30, 2026"] [--install]

What goes on the site, and what does not:
  * Only rows the checker marked OK are shown as answers, and what is shown is the PROVIDER'S OWN WORDS (the quote the
    checker found on their page), never the filler's paraphrase. The paraphrase is a model's reading and sometimes says
    more than the page does.
  * NOT STATED rows become "Their website doesn't say. Ask when you call:" (at most 6 per card).
  * Dropped, and listed in the report: LEAD, NOT ON PAGE, NOT OWN SITE, NOT READ, RULE; questions marked only CARD
    (address, phone, hours: the listing already has those); anything with 911, 988, 741741 or the Veterans Crisis Line;
    Dan's holds; words that name one staff member; pages for one dated event; cards that are not live.
Writes sites/<county>/data/asked/<shelf page>.json (one small file per shelf page) and, with --install, copies asked.js
into /assets/ and adds its script tag to the shelf pages that have a file. Safe to re-run: it rebuilds from the inputs."""
import sys, re, json, pathlib, collections, shutil, datetime

CRISIS = re.compile(r'(?<!\d)(988|911|741741|741-741)(?!\d)|veterans crisis line', re.I)
HOLDS = re.compile(r'\bRISE\b|a new hope center|victims assistance center|\bCVAC\b', re.I)
STAFF = re.compile(r'\b(?:call|contact|e-?mail|ask for|see|reach|with)\s+(?:(?:Dr|Mr|Mrs|Ms)\.?\s+)?[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\s+(?:at|by|on|via|,)\s|\bDr\.\s+[A-Z][a-z]+|\b[A-Z][a-z]+\s+(?:[A-Z]\.\s+)?[A-Z][a-z]+,?\s+(?:M\.?D\.?|D\.?O\.?|LCSW(?:-R)?|LMSW|LMHC|LMFT|Ph\.?D\.?|Psy\.?D\.?|NP|PMHNP|PA-C|R\.?N\.?|LPN)(?=[\s,.;)]|$)')
EVENT = re.compile(r'/events?/(?:19|20)\d\d[/-]')
TAG = '<script src="/assets/asked.js?v=20261230b" defer></script>'
MARKS = ('CARD', 'PAGE', 'RULE', 'FILTER')

# Yes-tests for the filter buttons. A card gets a flag ONLY when (1) the question is about that thing, (2) the place's own
# words say it plainly, and (3) those words carry no "not / except / unless / only / may / some" that could turn it around.
# Anything less stays unflagged: unflagged means "their website doesn't say", never "no".
HEDGE = re.compile(r"\b(no longer|not|n't|never|except|unless|only|may|might|some|most|certain|select|limited|varies|depending|if you|call to|contact us to|low[- ]cost|sliding)\b", re.I)
YES = {
 'free':      (re.compile(r'\b(free|cost|pay|charge|fee)\b', re.I), re.compile(r"\b(is|are|it's|always|completely|100%) free\b(?! of (?!charge))|free of charge|\bat no (cost|charge)\b|\bno (cost|charge|fee)s? (to|for) (you|participants|attend|join|clients|residents|families)|free and confidential|free, confidential|\bis a free (service|program|resource)", re.I)),
 'medicaid':  (re.compile(r'medicaid', re.I), re.compile(r'\b(accept|accepts|accepted|take|takes|welcome|welcomes)\b[^.]{0,80}\bmedicaid\b|\bmedicaid\b[^.]{0,40}\b(accepted|welcome)\b', re.I)),
 'newpt':     (re.compile(r'new (patients|clients)', re.I), re.compile(r'accepting new (patients|clients)|welcom(e|es|ing) new (patients|clients)', re.I)),
 'video':     (re.compile(r'video|phone|online|zoom|virtual', re.I), re.compile(r'(tele[- ]?health|tele[- ]?therapy|virtual|video|online) (appointments?|visits?|sessions?|services|counseling|therapy|meetings?) (is |are )?(available|offered|provided)|\b(offer|offers|offering|provide|provides|providing) (tele[- ]?health|tele[- ]?therapy|virtual|video|online)|\b(via|by|through) (tele[- ]?health|video|zoom)\b|virtual appointments|video visits', re.I)),
 'walkin':    (re.compile(r'walk in|walk-in|show up|appointment|sign up', re.I), re.compile(r'walk[- ]?ins? (are )?welcome|no appointment (is )?(needed|necessary|required)|no (registration|sign[- ]?up) (is )?(needed|necessary|required)|just show up', re.I)),
 'wheelchair':(re.compile(r'wheelchair|accessible|steps', re.I), re.compile(r'wheelchair[- ]accessible|handicap(ped)?[- ]accessible|\bada[- ]accessible|fully accessible', re.I)),
 'noid':      (re.compile(r'\bID\b|identification|prove', re.I), re.compile(r'no (id|identification|proof of income|paperwork|questions asked) (is |are )?(required|needed|necessary)?|no questions asked|without (showing )?(id|identification)', re.I)),
}


def flags_for(question, words):
    if HEDGE.search(words): return []
    return [k for k, (qre, yre) in YES.items() if qre.search(question) and yre.search(words)]


def marks_of(md_path):
    """Qn -> set of marks, from the numbered question list at the top of a return file"""
    t = md_path.read_text(encoding='utf-8', errors='ignore')
    t = re.sub(r'\\([<>_\[\]*&#!.\-])', r'\1', t)
    t = re.sub(r'(?<=\S) +(Q\d+\. )', r'\n\1', t)
    out = {}
    for m in re.finditer(r'(?m)^\s*(Q\d+)\.\s*(.+)$', t):
        tail = m.group(2)[-60:]
        out.setdefault(m.group(1), {k for k in MARKS if re.search(r'\b' + k + r'\b', tail)})
    return out


def main():
    a = sys.argv[1:]
    if len(a) < 2: sys.exit(__doc__)
    root = pathlib.Path(a[0]); install = '--install' in a; here = pathlib.Path(__file__).parent
    returns = pathlib.Path(a[a.index('--returns') + 1]) if '--returns' in a else None
    date = a[a.index('--date') + 1] if '--date' in a else datetime.date.today().strftime('%b %-d, %Y')
    skip = {'--install', '--no-place'} | ({a[a.index('--returns') + 1], '--returns'} if returns else set()) | ({a[a.index('--date') + 1], '--date'} if '--date' in a else set())
    rows = []
    for p in a[1:]:
        if p in skip: continue
        rows += json.loads(pathlib.Path(p).read_text(encoding='utf-8'))
    where = {}   # card -> (county, shelf page, title)
    for c in ('broome', 'tioga', 'jefferson'):
        for r in json.loads((root / 'sites' / c / 'phase20-search-index.json').read_text(encoding='utf-8')):
            m = re.match(r'sub/([a-z0-9-]+)\.html#r-(.+)$', r.get('href') or '')
            if m and m.group(2) == r.get('id'): where.setdefault(r['id'], (c, m.group(1), r.get('title') or ''))
    mk = {}
    why = collections.Counter(); held = []
    out = collections.defaultdict(lambda: {'q': [], 'c': {}})   # (county, shelf) -> {q: [question texts], c: {card: {a: [[qi, words, address]], n: [qi]}}}
    seen_quote = collections.defaultdict(set)

    def qi(key, text):
        L = out[key]['q']
        if text not in L: L.append(text)
        return L.index(text)

    for r in rows:
        v, card = r.get('verdict'), r.get('card')
        if v not in ('OK', 'NOT STATED'): why['dropped by the check: ' + str(v)] += 1; continue
        if card not in where: why['card is not on a shelf page'] += 1; continue
        county, shelf, title = where[card]
        if HOLDS.search(title): why["Dan's hold"] += 1; continue
        f = r.get('file') or ''
        if returns is not None and f not in mk:
            p = returns / f
            mk[f] = marks_of(p) if p.is_file() else {}
        marks = r.get('marks') or mk.get(f, {}).get(str(r.get('q', '')).split(':')[-1], set())
        marks = {k for k in MARKS if re.search(r'\b' + k + r'\b', marks)} if isinstance(marks, str) else set(marks)   # the parser now hands marks over as text ('PAGE FILTER')
        if 'RULE' in marks: why['a RULE question (answered once, not per card)'] += 1; continue
        if marks == {'CARD'}: why['CARD only (the listing already has it)'] += 1; continue
        question = (r.get('question') or '').strip()
        if not question: why['no question text'] += 1; continue
        if CRISIS.search(question): why['crisis number'] += 1; continue
        key = (county, shelf); C = out[key]['c'].setdefault(card, {'a': [], 'n': []})
        if v == 'NOT STATED':
            C['n'].append((0 if 'FILTER' in marks else 1, qi(key, question))); continue
        words, url = (r.get('quote') or '').strip(), (r.get('url') or '').strip()
        if not words or not re.match(r'https?://', url): why['no words or address'] += 1; continue
        if CRISIS.search(words): why['crisis number'] += 1; held.append(('crisis number', card, question, words)); continue
        if STAFF.search(words): why['names one staff member'] += 1; held.append(('names one staff member', card, question, words)); continue
        if EVENT.search(url): why['page for one dated event'] += 1; held.append(('dated event page', card, question, url)); continue
        k = re.sub(r'\W+', ' ', words.lower()).strip()
        if k in seen_quote[card]: why['same words already shown on this card'] += 1; continue
        seen_quote[card].add(k)
        C['a'].append([qi(key, question), words[:400], url])
        for k in flags_for(question, words):
            if k not in C.setdefault('f', []): C['f'].append(k)
    files = collections.Counter(); ncards = collections.Counter(); nans = collections.Counter()
    for c in ('broome', 'tioga', 'jefferson'):
        d = root / 'sites' / c / 'data' / 'asked'
        if d.is_dir(): shutil.rmtree(d)
    for (county, shelf), D in sorted(out.items()):
        cards = {}
        for card, C in D['c'].items():
            n = [i for _, i in sorted(set(C['n']))][:6]
            if C['a'] or n:
                cards[card] = {'a': C['a'], 'n': n}
                if C.get('f'): cards[card]['f'] = C['f']
        if not cards: continue
        d = root / 'sites' / county / 'data' / 'asked'; d.mkdir(parents=True, exist_ok=True)
        (d / (shelf + '.json')).write_text(json.dumps({'when': date, 'q': D['q'], 'c': cards}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        files[county] += 1; ncards[county] += len(cards); nans[county] += sum(len(x['a']) for x in cards.values())
        if install:
            dst = root / 'sites' / county / 'assets' / 'asked.js'
            shutil.copyfile(here / 'asked.js', dst)
            pg = root / 'sites' / county / 'sub' / (shelf + '.html')
            if pg.is_file():
                s = pg.read_text(encoding='utf-8')
                if 'asked.js' in s and TAG not in s: s = re.sub(r'<script src="/assets/asked\.js[^"]*" defer></script>', TAG, s)
                elif 'asked.js' not in s:
                    if s.count('</body>') != 1: sys.exit(f'</body> x{s.count("</body>")} in {pg}, nothing changed there')
                    s = s.replace('</body>', TAG + '\n</body>')
                pg.write_text(s, encoding='utf-8')
    if install:
        for c in ('broome', 'tioga', 'jefferson'):
            shutil.copyfile(here / 'asked.js', root / 'sites' / c / 'assets' / 'asked.js')
            pv = root / 'sites' / c / 'place-view.html'
            if pv.is_file() and '--no-place' not in a:   # the place page has its own 'Questions people ask' section (tools/place_view.html)
                s = pv.read_text(encoding='utf-8')
                if 'asked.js' in s and TAG not in s: pv.write_text(re.sub(r'<script src="/assets/asked\.js[^"]*" defer></script>', TAG, s), encoding='utf-8')
                elif 'asked.js' not in s:
                    if s.count('</body>') != 1: sys.exit(f'</body> x{s.count("</body>")} in {pv}')
                    pv.write_text(s.replace('</body>', TAG + '\n</body>'), encoding='utf-8')
    for c in ('broome', 'tioga', 'jefferson'): print(c, '| shelf pages with answers:', files[c], '| cards:', ncards[c], '| answers shown (provider words):', nans[c])
    fl = collections.Counter(k for D in out.values() for C in D['c'].values() for k in C.get('f', []))
    print('filter flags set (yes only, from the provider words):', dict(fl))
    print('left out:', dict(why.most_common()))
    rep = ['# asked_build: held for a look (not shown)', ''] + [f'- {w}: {c} | {q[:70]} | {x[:140]}' for w, c, q, x in held]
    (here / 'asked-held.md').write_text('\n'.join(rep), encoding='utf-8'); print('held rows listed in', here / 'asked-held.md', len(held))


main()
