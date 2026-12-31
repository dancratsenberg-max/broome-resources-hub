#!/usr/bin/env python3
"""asked_build.py (Sarge side-panel thread, Dec 30 2026): put CHECKED question-fill answers on the listing cards.

Dan's idea: for every listing, ask what a person is looking for, and answer it. The workers' returns go through
tools/qfill_parse.py and tools/wiki_fill_check.py first. This takes the checker's output and writes what the site shows.

  python3 tools/asked_build.py <repo root> CHECKED.json [CHECKED.json ...] --returns <folder of the return .md files> [--rules RULES.json] [--date "Dec 30, 2026"] [--install]

RULES (answer once, show everywhere it applies): RULES.json is a list of
  {"id": "...", "questions": ["the RULE question as the returns word it", ...], "words": "the official text, word for word",
   "url": "the official page", "source": "who publishes it", "scope": "where it applies, e.g. New York State"}
A rule is shown on every card whose return asked one of its questions. It is shown ONLY when its words are found in the
saved text of that page (the same Read pages store and the same found() test the answer check uses). Otherwise it is held and
its address is listed for the next Read pages run. RULE questions with no rule yet are counted in asked-rules-needed.md.
Where a rule shows: (1) on each card whose return asked one of its questions, and (2) once at the top of every shelf page
named in the rule's optional "shelves": ["food-assistance--food-assistance", ...], for every place on that shelf.
If the main input comes from the masters (tools/asked_from_masters.py), the RULE rows are not in it, because tools/qa_load.py
leaves them off the cards. Pass the raw checked files as well with --rule-rows CHECKED.json (repeatable): ONLY their RULE-marked
rows are read, so no answer is counted twice.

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

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from hub_rules import CRISIS, SITE_BLOCK as HOLDS  # Dec 31: one shared copy of the hold and crisis rules (tools/hub_rules.py)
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


LABELS = {'free': 'free no cost', 'medicaid': 'takes accepts Medicaid', 'newpt': 'taking accepting new patients clients', 'video': 'video phone telehealth online virtual visits', 'walkin': 'walk in no appointment no sign-up', 'wheelchair': 'wheelchair accessible', 'noid': 'no ID needed'}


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
    date = a[a.index('--date') + 1] if '--date' in a else (lambda d: f'{d:%b} {d.day}, {d.year}')(datetime.date.today())
    rules_path = a[a.index('--rules') + 1] if '--rules' in a else None
    skip = {'--install'} | ({a[a.index('--returns') + 1], '--returns'} if returns else set()) | ({a[a.index('--date') + 1], '--date'} if '--date' in a else set())
    if rules_path: skip |= {'--rules', rules_path}
    rule_row_files = [a[i + 1] for i, x in enumerate(a) if x == '--rule-rows' and i + 1 < len(a)]
    skip |= {'--rule-rows'} | set(rule_row_files)
    rows = []
    for p in a[1:]:
        if p in skip: continue
        rows += json.loads(pathlib.Path(p).read_text(encoding='utf-8'))
    for p in rule_row_files:
        for r in json.loads(pathlib.Path(p).read_text(encoding='utf-8')):
            if r.get('verdict') == 'RULE' or re.search(r'\bRULE\b', ' '.join(r['marks']) if isinstance(r.get('marks'), list) else str(r.get('marks') or '')):
                rows.append(dict(r, verdict='RULE'))
    where = {}   # card -> (county, shelf page, title)
    shelfname = {}
    for c in ('broome', 'tioga', 'jefferson'):
        for r in json.loads((root / 'sites' / c / 'phase20-search-index.json').read_text(encoding='utf-8')):
            m = re.match(r'sub/([a-z0-9-]+)\.html#r-(.+)$', r.get('href') or '')
            if m and m.group(2) == r.get('id'): where.setdefault(r['id'], (c, m.group(1), r.get('title') or '')); shelfname.setdefault(r['id'], r.get('shelf') or '')
    mk = {}
    why = collections.Counter(); held = []
    nq = lambda t: re.sub(r'[^a-z0-9]+', ' ', (t or '').lower()).strip()
    rules, rule_for, rule_held, need = [], {}, [], collections.Counter()
    shelf_rules = collections.defaultdict(list)
    if rules_path:
        sys.path.insert(0, str(root / 'tools'))
        import wiki_fill_check as F
        for R in json.loads(pathlib.Path(rules_path).read_text(encoding='utf-8')):
            words, url = (R.get('words') or '').strip(), (R.get('url') or '').strip()
            if not words or not re.match(r'https://', url) or not R.get('source') or not R.get('questions'): rule_held.append((R.get('id'), 'missing words, an https address, a source or questions')); continue
            if CRISIS.search(words): rule_held.append((R.get('id'), 'crisis number in the words')); continue
            text = F.page_text(url)
            if text is None: rule_held.append((R.get('id'), 'page not read yet: ' + url)); continue
            if not F.found(words, text): rule_held.append((R.get('id'), 'words are not on that page: ' + url)); continue
            rules.append({'q': str(R['questions'][0])[:200], 'w': words[:600], 'u': url, 's': str(R['source'])[:80], 'p': str(R.get('scope') or '')[:80]})
            for sh in R.get('shelves') or []:
                if re.fullmatch(r'[a-z0-9-]+', str(sh)): shelf_rules[str(sh)].append(len(rules) - 1)
            for q in R['questions']: rule_for[nq(q)] = len(rules) - 1

    out = collections.defaultdict(lambda: {'q': [], 'c': {}})   # (county, shelf) -> {q: [question texts], c: {card: {a: [[qi, words, address]], n: [qi]}}}
    seen_quote = collections.defaultdict(set)

    def qi(key, text):
        L = out[key]['q']
        if text not in L: L.append(text)
        return L.index(text)

    for r in rows:
        v, card = r.get('verdict'), r.get('card')
        if v not in ('OK', 'NOT STATED', 'RULE'): why['dropped by the check: ' + str(v)] += 1; continue
        if card not in where: why['card is not on a shelf page'] += 1; continue
        county, shelf, title = where[card]
        if HOLDS.search(title): why["Dan's hold"] += 1; continue
        f = r.get('file') or ''
        if returns is not None and f not in mk:
            p = returns / f
            mk[f] = marks_of(p) if p.is_file() else {}
        marks = r.get('marks') or mk.get(f, {}).get(str(r.get('q', '')).split(':')[-1], set())
        marks = {k for k in MARKS if re.search(r'\b' + k + r'\b', marks)} if isinstance(marks, str) else set(marks)   # the parser now hands marks over as text ('PAGE FILTER')
        if 'RULE' in marks or v == 'RULE':
            qtext = (r.get('question') or '').strip(); ri = rule_for.get(nq(qtext))
            if ri is None: why['a RULE question with no rule written yet'] += 1; need[qtext] += 1; continue
            key = (county, shelf); C = out[key]['c'].setdefault(card, {'a': [], 'n': []})
            pair = [qi(key, qtext), ri]
            if pair not in C.setdefault('r', []): C['r'].append(pair)
            why['rule shown'] += 1; continue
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
    for sh in shelf_rules:
        for c in ('broome', 'tioga', 'jefferson'):
            if (root / 'sites' / c / 'sub' / (sh + '.html')).is_file(): out[(c, sh)]   # make sure the shelf gets a file even with no card answers
    for (county, shelf), D in sorted(out.items()):
        cards = {}
        for card, C in D['c'].items():
            n = [i for _, i in sorted(set(C['n']))][:6]
            if C['a'] or n or C.get('r'):
                cards[card] = {'a': C['a'], 'n': n}
                if C.get('r'): cards[card]['r'] = C['r']
                if C.get('f'): cards[card]['f'] = C['f']
        if not cards and not shelf_rules.get(shelf): continue
        d = root / 'sites' / county / 'data' / 'asked'; d.mkdir(parents=True, exist_ok=True)
        used = sorted({ri for x in cards.values() for _, ri in x.get('r', [])} | set(shelf_rules.get(shelf, []))); remap = {ri: i for i, ri in enumerate(used)}
        for x in cards.values():
            if x.get('r'): x['r'] = [[q_, remap[ri]] for q_, ri in x['r']]
        doc = {'when': date, 'q': D['q'], 'c': cards}
        if used: doc['rules'] = [rules[ri] for ri in used]
        if shelf_rules.get(shelf): doc['sr'] = [remap[ri] for ri in dict.fromkeys(shelf_rules[shelf])]
        (d / (shelf + '.json')).write_text(json.dumps(doc, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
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
    # search: a place whose own website says a thing can be found by typing it ("counselor taking new patients").
    # One row per card that has shown answers, in the same shape as /data/search-pages.json, read by /assets/search-pages.js.
    srows = collections.defaultdict(list)
    for (county, shelf), D in sorted(out.items()):
        for card, C in D['c'].items():
            if not C['a']: continue
            kind = re.sub(r'[/&,]+', ' ', shelfname.get(card, ''))
            fl = C.get('f', [])
            sent = [kind + ' ' + LABELS[k] for k in fl] + [w for _, w, _ in C['a']]
            first = next((w for qi_, w, _ in C['a'] if flags_for(D['q'][qi_], w)), C['a'][0][1])
            srows[county].append({'t': where[card][2], 'h': 'sub/' + shelf + '.html#r-' + card, 'k': 'Place', 'x': 'Their own website says: "' + first[:150] + '"', 's': sent})
    for c in ('broome', 'tioga', 'jefferson'):
        f = root / 'sites' / c / 'data' / 'asked-search.json'
        if srows[c]: f.write_text(json.dumps(srows[c], ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        elif f.exists(): f.unlink()
    print('search rows (places with shown answers):', {c: len(srows[c]) for c in ('broome', 'tioga', 'jefferson')})
    if install:
        for c in ('broome', 'tioga', 'jefferson'):
            shutil.copyfile(here / 'asked.js', root / 'sites' / c / 'assets' / 'asked.js')
            if (here / 'search-pages.js').is_file():   # the search box script that also reads /data/asked-search.json
                shutil.copyfile(here / 'search-pages.js', root / 'sites' / c / 'assets' / 'search-pages.js')
                sh = root / 'sites' / c / 'search.html'; t = sh.read_text(encoding='utf-8')
                t2 = re.sub(r'(/assets/search-pages\.js\?v=)[0-9a-z]+', r'\g<1>20261230c', t)
                if t2 != t: sh.write_text(t2, encoding='utf-8')
            pv = root / 'sites' / c / 'place-view.html'
            if pv.is_file():
                s = pv.read_text(encoding='utf-8')
                if 'asked.js' in s and TAG not in s: pv.write_text(re.sub(r'<script src="/assets/asked\.js[^"]*" defer></script>', TAG, s), encoding='utf-8')
                elif 'asked.js' not in s:
                    if s.count('</body>') != 1: sys.exit(f'</body> x{s.count("</body>")} in {pv}')
                    pv.write_text(s.replace('</body>', TAG + '\n</body>'), encoding='utf-8')
    for c in ('broome', 'tioga', 'jefferson'): print(c, '| shelf pages with answers:', files[c], '| cards:', ncards[c], '| answers shown (provider words):', nans[c])
    fl = collections.Counter(k for D in out.values() for C in D['c'].values() for k in C.get('f', []))
    print('filter flags set (yes only, from the provider words):', dict(fl))
    print('left out:', dict(why.most_common()))
    print('rules:', len(rules), 'usable |', len(rule_held), 'held |', sum(need.values()), 'RULE questions on cards with no rule yet (', len(need), 'different )')
    (here / 'asked-rules-needed.md').write_text('\n'.join(['# RULE questions the returns asked that have no rule written yet', '', 'How many cards asked it | the question', ''] + [f'{n} | {q}' for q, n in need.most_common()] + ['', '## Rules held (not shown)', ''] + [f'- {i}: {w}' for i, w in rule_held]), encoding='utf-8')
    rep = ['# asked_build: held for a look (not shown)', ''] + [f'- {w}: {c} | {q[:70]} | {x[:140]}' for w, c, q, x in held]
    (here / 'asked-held.md').write_text('\n'.join(rep), encoding='utf-8'); print('held rows listed in', here / 'asked-held.md', len(held))


main()
