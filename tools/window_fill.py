#!/usr/bin/env python3
"""window_fill.py (Sarge, Dec 30 2026): find, on pages we already saved, the few sentences that could answer one plain question.

Trial 2 showed a local model reading a whole page copies real sentences for the wrong question. This turns it around:
for each card and each question, plain word-matching finds the sentence that mentions the thing asked about
("sliding fee", "walk-in", "ages"), and keeps it with the sentence before and after. That small window is all anyone
(a model, or a reader) is shown for that question. Fenced lanes and Dan's holds are left out before any text is read.

  python3 tools/window_fill.py --cards 60 --out staging/wiki/qfill-qwen/trial-03-windows.json
  python3 tools/window_fill.py --profile resident_decision_profiles_v1.1.json --kind "food pantries" --out answers.json

With --profile, uses each profile question's trigger and exclusion words to pull the matching sentence (plus the one
before and after) from the card's own saved pages, and outputs rows shaped like answers.json
(card, q, question, marks, answer, url, quote, date) ready for tools/qa_load.py and tools/validate_hub_json.py.
Holds and fenced lanes are always imported from tools/hub_rules.py (never from the profile file).

Writes one file. Never touches masters or the sites, never commits, never pushes, fetches nothing."""
import collections, datetime, json, os, re, sys, random
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import wiki_fill_check as F, wiki_check as C, qwen_fill as Q
from hub_rules import HOLDS, SITE_BLOCK, CRISIS, BANNED, FENCED
from validate_hub_json import bare_domain

HOLD_IDS = {'TI-1162', 'P-1481'}
COUNTIES = ('broome', 'tioga', 'jefferson')
DATED_EVENT_URL = re.compile(r'/events?/20\d\d/', re.I)
PAST_YEAR = re.compile(r'\b20(?:1\d|2[0-5])\b')
RECURRING = re.compile(r'(?i)\b(every|weekly|monthly|daily|weekdays?|year-round|annual(?:ly)?|1st|2nd|3rd|4th|first|second|third|fourth|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b')


def canon(u):
    u = re.sub(r'[?#].*$', '', (u or '').strip().lower()); u = re.sub(r'^https?://(www\.)?', '', u)
    return u.rstrip('/')


def norm_token(s):
    return re.sub(r'[^a-z0-9]+', ' ', str(s or '').lower()).strip()


def own_pages(card, host_cards):
    """The saved pages that are about THIS card, and which pile it is in.
    'own page'  : the exact address on the card is saved, and it is not the site's front page -> only that page.
    'own site'  : this card is the only live card on that website -> the whole saved site is about it.
    'shared'    : a county, hospital or other shared site and the card has no page of its own saved -> nothing is read."""
    w = card['website']; F.page_text(''); idx = {canon(u): u for u in F._TEXT}
    c = canon(w); host = c.split('/')[0]
    if '/' in c and c in idx: return 'own page', [idx[c]]
    if host_cards.get(host, 0) == 1:
        return 'own site', F.site_pages(w)
    return 'shared', []


QUESTIONS = [
 ('cost',  'Is it free, and if not, what does it cost?',
  r'(?i)(\bfree of charge|\bno (cost|charge|fee)s?\b|\bat no (cost|charge)|\b(is|are|all) free\b|\bfree (to|for) (the public|all|anyone|residents|members|students|seniors|children|families|veterans)|\bfree and open|admission (is|:)|\$\s?\d|\bcosts? (is|are|ranges?)|\bfees? (is|are|:) |\bper (visit|session|class|month|hour|person|day)\b|suggested donation)'),
 ('pay',   'Do they take Medicaid, Medicare or insurance, or have a sliding fee?',
  r'(?i)\b(medicaid|medicare|sliding (fee|scale)|most (major )?insurances?|insurance (plans?|accepted)|accept(s|ed)? .{0,25}insurance|uninsured|regardless of (your |their )?ability to pay|payment plans?)'),
 ('how',   'How do I get in: walk in, call for an appointment, or do I need a referral?',
  r'(?i)\b(walk[- ]?ins?|no appointment|by appointment|appointments? (is|are) (required|needed|necessary)|call .{0,30}(to schedule|for an appointment|to make an appointment)|referrals? (is|are)? ?(not )?(required|needed|necessary)|no referral|self[- ]refer|self[- ]referrals?)'),
 ('who',   'Who is it for: ages, residents, income limits?',
  r'(?i)\b(ages? \d|\d+ (years|yrs) (of age|and (older|up|over))|\d+ and (older|up|over)|open to (the public|all|anyone|residents)|must (be (at least|\d)|live in|reside in)|residents of|income (limit|guideline|eligib)|seniors? \(?\d|children (ages|under)|adults? (18|21))'),
]
JUNK = re.compile(r'(?i)crisis text line|veterans crisis line|suicide (and|&) crisis lifeline|feel free|free (to (call|contact|reach)|time|shipping|trial|consultation)|-free\b|donat(e|ion)s? (to|now|today|are|is|from)|wage|salary|per hour|\bhiring|cookie|privacy policy|all rights reserved|subscribe|newsletter|sign up for (our|email)|javascript|skip to|©|terms of (use|service)|careers?|job (opening|posting)|donate now|enter your zip code|search your zip code|state zip code|virgin islands|armed forces americas|have not been confirmed|make checks payable')
STAFF = re.compile(r'\b(Dr\.|M\.?D\.?|LCSW|LMSW|LMHC|NP|PA-C|Director|Coordinator|Manager)\b')


def sentences(t):
    out = []
    for line in t.split('\n'):
        if line.startswith('[page:'): continue
        for s in re.split(r'(?<=[.!?])\s+(?=[A-Z"“])', line.strip()):
            s = re.sub(r'\*{1,2}', '', s).strip(' *#>-|')
            if 30 <= len(s) <= 320: out.append(s)
    return out


def is_card_blocked(r):
    if r.get('id') in HOLD_IDS:
        return 'hold'
    blob = json.dumps(r, ensure_ascii=False)
    if HOLDS.search(blob) or SITE_BLOCK.search(blob):
        return 'hold'
    meta = ' '.join(str(r.get(k) or '') for k in ('name', 'lane', 'sub', 'shelves', 'category'))
    if FENCED.search(meta):
        return 'fenced'
    return ''


def card_matches_kind(r, kind):
    needle = norm_token(kind)
    if not needle:
        return True
    parts = [r.get('category'), r.get('sub'), r.get('lane')]
    for sh in (r.get('shelves') or []):
        parts.append(sh)
        if '--' in str(sh):
            parts.append(str(sh).split('--', 1)[1])
    return any(needle == norm_token(p) or needle in norm_token(p) for p in parts if p)


def compile_phrase_rx(phrases):
    pats = []
    for ph in (phrases or []):
        ph = str(ph or '').strip()
        if not ph:
            continue
        esc = re.escape(ph).replace(r'\-', r'[- ]').replace(r'\ ', r'\s+')
        pre = r'\b' if re.match(r'[A-Za-z0-9]', ph[0]) else ''
        post = r'\b' if re.match(r'[A-Za-z0-9]', ph[-1]) else ''
        pats.append(pre + esc + post)
    return re.compile('(?i)(?:' + '|'.join(pats) + ')') if pats else None


def match_profile(card, profiles, kind_filter=''):
    """Return the first non-zero profile matching the card's shelves/category (or kind_filter)."""
    tokens = set()
    for part in [card.get('category'), card.get('sub'), card.get('lane'), kind_filter] + list(card.get('shelves') or []):
        if not part:
            continue
        nt = norm_token(part)
        if nt:
            tokens.add(nt)
        if '--' in str(part):
            tokens.add(norm_token(str(part).split('--', 1)[1]))
    for prof in profiles:
        if prof.get('zero_help_questions') or not prof.get('slots'):
            continue
        pshelves = [norm_token(s) for s in (prof.get('shelves') or []) if norm_token(s)]
        pid = norm_token(prof.get('profile_id'))
        pname = norm_token(prof.get('display_name'))
        for tok in tokens:
            if any(ps == tok or ps in tok or tok in ps for ps in pshelves):
                return prof
            if kind_filter and norm_token(kind_filter) in (pid, pname):
                return prof
    return None


def safe_sentence(s, excl_rx=None, strip_expired=False):
    if not s or JUNK.search(s) or STAFF.search(s):
        return False
    if BANNED.search(s) or CRISIS.search(s) or HOLDS.search(s) or SITE_BLOCK.search(s) or FENCED.search(s):
        return False
    if C.BANNED.search(s) or C.FENCE.search(s) or C.HEDGE.search(s) or C.CREW.search(C.REALNAMES.sub('', s)):
        return False
    if re.search(r'(?i)^the page says:', s):
        return False
    if excl_rx and excl_rx.search(s):
        return False
    if strip_expired and PAST_YEAR.search(s) and not RECURRING.search(s):
        return False
    return True


def run_profile_mode(profile_path, kind, counties, max_cards, out_path):
    pdata = json.load(open(profile_path, encoding='utf-8'))
    profiles = pdata.get('profiles') or []
    today = datetime.date.today().isoformat()

    allc = [r for c in COUNTIES for r in json.load(open(os.path.join(ROOT, 'masters', c + '.json'), encoding='utf-8'))
            if not r.get('pulled') and r.get('website')]
    host_cards = collections.Counter(canon(r['website']).split('/')[0] for r in allc)

    cards = []
    skipped = collections.Counter()
    for c in counties:
        for r in json.load(open(os.path.join(ROOT, 'masters', c + '.json'), encoding='utf-8')):
            if not card_matches_kind(r, kind):
                continue
            if r.get('pulled'):
                skipped['pulled'] += 1
                continue
            blk = is_card_blocked(r)
            if blk:
                skipped[blk] += 1
                continue
            if not r.get('website'):
                skipped['no_website'] += 1
                continue
            prof = match_profile(r, profiles, kind)
            if not prof:
                skipped['no_profile'] += 1
                continue
            cards.append((c, r, prof))

    # Pre-compile regexes per profile slot
    compiled = {}
    for prof in profiles:
        pid = prof.get('profile_id', '')
        compiled[pid] = []
        for sl in (prof.get('slots') or []):
            trig_rx = compile_phrase_rx(sl.get('triggers'))
            excl_rx = compile_phrase_rx(sl.get('exclusions'))
            if trig_rx:
                compiled[pid].append((sl, trig_rx, excl_rx))

    rows = []
    done = 0
    by_q = collections.Counter()
    for c, r, prof in cards:
        if max_cards is not None and done >= max_cards:
            break
        try:
            pile, urls = own_pages(r, host_cards)
        except Exception:
            continue
        if not urls:
            skipped['no_own_saved_pages'] += 1
            continue
        pages = []
        for u in urls:
            if DATED_EVENT_URL.search(u):
                skipped['dated_event_url'] += 1
                continue
            if bare_domain(u):
                skipped['bare_or_http_url'] += 1
                continue
            raw = F.page_text(u)
            if not raw:
                continue
            cleaned = Q.clean(raw)
            if len(cleaned) > 300:
                pages.append((u, raw, cleaned))
        if not pages:
            continue
        done += 1
        strip_exp = bool(prof.get('strip_expired_dates_keep_recurring'))
        pid = prof.get('profile_id', '')
        for sl, trig_rx, excl_rx in compiled.get(pid, []):
            best = None
            for u, raw, cleaned in pages:
                ss = sentences(cleaned)
                for i, s in enumerate(ss):
                    if not trig_rx.search(s):
                        continue
                    if not safe_sentence(s, excl_rx=excl_rx, strip_expired=strip_exp):
                        continue
                    if not F.found(s, raw):
                        continue
                    score = len(trig_rx.findall(s)) * 10 - abs(len(s) - 140) / 40
                    if best is None or score > best[0]:
                        win_parts = []
                        if i > 0 and safe_sentence(ss[i - 1], excl_rx=excl_rx, strip_expired=strip_exp):
                            win_parts.append(ss[i - 1])
                        win_parts.append(s)
                        if i + 1 < len(ss) and safe_sentence(ss[i + 1], excl_rx=excl_rx, strip_expired=strip_exp):
                            win_parts.append(ss[i + 1])
                        window = ' '.join(win_parts)
                        best = (score, u, s, window)
            if best:
                tags = [str(t).upper() for t in (sl.get('tags') or [])]
                marks = 'PAGE FILTER' if 'FILTER' in tags else 'PAGE'
                qkey = f"{pid}:{sl.get('question_key') or ('slot' + str(sl.get('slot', '')))}"
                rows.append({
                    'card': r['id'],
                    'q': qkey,
                    'question': sl['question'],
                    'marks': marks,
                    'answer': best[3],
                    'url': best[1],
                    'quote': best[2],
                    'date': today,
                })
                by_q[qkey] += 1

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    json.dump(rows, open(out_path, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print(f'profile mode: {len(cards)} eligible cards, {done} with valid saved pages, {len(rows)} answers found -> {out_path}')
    if by_q:
        print('  by question:', dict(by_q))
    if skipped:
        print('  skipped:', dict(skipped))


def main():
    a = sys.argv[1:]
    if '--profile' in a:
        prof = a[a.index('--profile') + 1]
        kind = a[a.index('--kind') + 1] if '--kind' in a else (a[a.index('--cat') + 1] if '--cat' in a else '')
        counties = (a[a.index('--county') + 1],) if '--county' in a else COUNTIES
        max_cards = int(a[a.index('--cards') + 1]) if '--cards' in a else None
        out_arg = a[a.index('--out') + 1] if '--out' in a else 'staging/wiki/qfill-qwen/profile-answers.json'
        out = out_arg if os.path.isabs(out_arg) else os.path.join(ROOT, out_arg)
        run_profile_mode(prof, kind, counties, max_cards, out)
        return

    n = int(a[a.index('--cards') + 1]) if '--cards' in a else 60
    out_arg = a[a.index('--out') + 1] if '--out' in a else 'staging/wiki/qfill-qwen/trial-03-windows.json'
    out = out_arg if os.path.isabs(out_arg) else os.path.join(ROOT, out_arg)
    random.seed(37); cards = []
    for c in COUNTIES:
        for r in json.load(open(os.path.join(ROOT, 'masters', c + '.json'), encoding='utf-8')):
            if r.get('pulled') or not r.get('website') or r.get('qa'): continue
            if '--cat' in a and not card_matches_kind(r, a[a.index('--cat') + 1]): continue
            if is_card_blocked(r): continue
            cards.append(r)
    allc = [r for c in COUNTIES for r in json.load(open(os.path.join(ROOT, 'masters', c + '.json'), encoding='utf-8')) if not r.get('pulled') and r.get('website')]
    host_cards = collections.Counter(canon(r['website']).split('/')[0] for r in allc)
    if '--piles' in a:
        piles = collections.Counter(); fenced = collections.Counter()
        for r in allc:
            if not F.site_pages(r['website']): continue
            k = own_pages(r, host_cards)[0]; piles[k] += 1
            if is_card_blocked(r): fenced[k] += 1
        print('cards with saved pages:', sum(piles.values()), dict(piles), '| of those, fenced or held (hand-written only):', dict(fenced)); return
    random.shuffle(cards); rows = []; done = 0
    for r in cards:
        if done >= n: break
        try:
            pile, urls = own_pages(r, host_cards)
            pages = [(u, Q.clean(F.page_text(u) or '')) for u in urls]
        except Exception: continue
        pages = [p for p in pages if len(p[1]) > 300]
        if not pages: continue
        done += 1
        for key, q, rx in QUESTIONS:
            rx = re.compile(rx); best = None
            for u, t in pages:
                ss = sentences(t)
                for i, s in enumerate(ss):
                    if not rx.search(s) or not safe_sentence(s): continue
                    score = len(rx.findall(s)) * 10 - abs(len(s) - 140) / 40
                    if best is None or score > best[0]: best = (score, u, s, ' '.join(ss[max(0, i - 1):i + 2]))
            if best: rows.append({'card': r['id'], 'name': r['name'], 'kind': r.get('category'), 'pile': pile, 'q': key, 'question': q, 'url': best[1], 'pick': best[2], 'window': best[3]})
    json.dump(rows, open(out, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print(done, 'cards with saved pages,', len(rows), 'windows found;', {k: sum(1 for x in rows if x['q'] == k) for k, _, _ in QUESTIONS})


if __name__ == '__main__':
    main()
