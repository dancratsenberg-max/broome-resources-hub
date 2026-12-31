#!/usr/bin/env python3
"""Hub builder: the master is the record; the site is built from it, one direction.

  masters/<county>.json  ->  sites/<county>/data/<county>/listings.json
                         ->  cross-placed cards on shelf pages (column "shelves")
                         ->  Wikipedia-style place pages for EVERY listing (/place/<id>)

Commands
  python3 tools/hub_build.py init <county> [placements.csv]
      One-time: make masters/<county>.json from today's live listings.json (the newest record),
      adding the columns the master never had: shelves (every shelf a record sits on),
      date_checked, and placed_by. placements.csv = labeled filing fixes (status open only).
  python3 tools/hub_build.py build <county>
      Rebuild the site parts that come from the master. Idempotent.

Place pages: Cloudflare's free plan allows 20,000 files per site, so a page per listing
(23,000+ in Broome alone) won't fit. Instead one renderer page (/place-view.html) draws any
listing from small data shards (/place/d/<n>.json); _redirects maps /place/<id> to it.
"""
import glob, html, csv, html, json, os, re, sys

FIELDS_EXTRA = ['qa', 'qa_ask', 'internal_note', 'entry_note', 'shelves', 'date_checked', 'placed_by', 'overview', 'services', 'checked_url', 'fill_note',
                'official', 'website_status', 'website_check', 'verification', 'added', 'town_source', 'pulled', 'website_was', 'website_parent', 'hide_street',
                'side_doors', 'search_refresh', 'pulled_was', 'email_source', 'name_was', 'hours_source', 'address_source',
                # Dec 31 Sarge (Tally's phone test): crew-only fields that were shipping in public listings.json
                'fix_note', 'refresh_card', 'sarge_note', 'hold_note', 'pulled_note', 'verify_status', 'source_note', 'shelf_source',
                'hours_note', 'website_source', 'hours_checked', 'source_url', 'address_note', 'pull_reason', 'merged_into', 'dir', 'dir_edition', 'dir_page']

GENERIC_WHAT = re.compile(r'^(Park( and picnic area)?|Listing from|Listed under|Business listed|Retail|Restaurant|Food service establishment|Health clinic|Apartment complex|Mobile home park)\b|^[^.]{0,70}\.?$', re.I)


def _slot_ok(y):
    try:
        h1, m1 = map(int, y['start'].split(':')); h2, m2 = map(int, y['end'].split(':'))
        return 0 <= h1 <= 23 and 0 <= h2 <= 24 and m1 <= 59 and m2 <= 59 and y['end'] > y['start'] and 0 <= int(y['day']) <= 6
    except Exception: return False

def public(r):
    """What the public sees: no dead website links, no street for home day-cares."""
    x = dict(r)
    if x.get('website_status'): x.pop('website', None)
    if x.get('hide_street'): x['address'] = _public_addr(x)
    return x

def _public_addr(r):
    """Dec 27 street repair: a flagged record shows town + ZIP only."""
    z = re.findall(r'\b(\d{5})(?:-\d{4})?\b', r.get('address') or '')
    return ', '.join(v for v in [r.get('town'), ('NY ' + z[-1]) if z else 'NY'] if v)

_SUF = {'street': 'st', 'avenue': 'ave', 'road': 'rd', 'lane': 'ln', 'drive': 'dr', 'boulevard': 'blvd', 'place': 'pl', 'court': 'ct',
        'terrace': 'ter', 'highway': 'hwy', 'parkway': 'pkwy', 'circle': 'cir'}
def street_variants(st):
    """'23 Jennifer Lane' -> {'23 Jennifer Lane', '23 Jennifer Ln', '23 Jennifer Ln.'} (and the reverse)."""
    out = {st}; w = st.split()
    if len(w) < 2: return out
    last = w[-1].lower().rstrip('.')
    for k, v in _SUF.items():
        if last == k: out |= {' '.join(w[:-1] + [v.capitalize()]), ' '.join(w[:-1] + [v.capitalize() + '.'])}
        elif last == v: out.add(' '.join(w[:-1] + [k.capitalize()]))
    return out
def hidden_streets(M):
    """id -> street variants for every flagged record that holds a real street."""
    return {r['id']: street_variants(r['address'].split(',')[0].strip()) for r in M
            if r.get('hide_street') and re.match(r'\s*\d', r.get('address') or '')}
NAMES = {'broome': 'Broome', 'tioga': 'Tioga', 'jefferson': 'Jefferson'}

def slug(s): return re.sub(r'-+', '-', re.sub(r'[^a-z0-9]+', '-', str(s).lower().replace('&', 'and'))).strip('-')
def e(s): return html.escape(str(s or '').strip())
def tel(p):
    # Dec 28 Sarge (Tally U15): odd hyphens, "(315 )" spacing, 7-1-1 and letter numbers (1-800-345-KIDS) dial too
    p = str(p or '')
    p = re.sub('[\u2010-\u2015\u2212]', '-', p).replace('\u00a0', ' ')
    p = re.sub(r'\(\s*(\d{3})\s*\)', r'(\1)', p)
    if re.match(r'\s*7-1-1\b', p): return '711'
    if not re.search(r'\d{3}\D{0,3}\d{3}\D{0,3}\d{4}', p):
        m = re.search(r'(?:1[\s.-]*)?\(?([2-9]\d{2})\)?[\s.-]*([0-9A-Z]{3})[\s.-]*([0-9A-Z]{4})\b', p)
        if m and re.search('[A-Z]', m.group(2) + m.group(3)):
            K = {c: str(d) for d, ls in zip(range(2, 10), ['ABC','DEF','GHI','JKL','MNO','PQRS','TUV','WXYZ']) for c in ls}
            return '+1' + m.group(1) + ''.join(K.get(ch, ch) for ch in m.group(2) + m.group(3))
    # Dec 25 Sarge (Tally U4): three-digit lines like 988 and 211 dial as themselves
    s3 = re.match(r'\s*(988|211|711)\b', str(p or ''))
    if s3: return s3.group(1)
    m = re.search(r'(?:\+?1[\s.-]*)?\(?([2-9]\d{2})\)?[\s.-]*(\d{3})[\s.-]*(\d{4})(?!\d)', str(p or ''))
    return '+1' + ''.join(m.groups()) if m else ''
def shard(i):
    d = re.sub(r'\D', '', i)
    return str(int(d) // 100) if d else 'x'
def mpath(c): return f'masters/{c}.json'
def home_shelf(r):
    return f"{slug(r.get('lane'))}--{slug(r.get('sub') or r.get('category'))}" if r.get('lane') and (r.get('sub') or r.get('category')) else ''

def init(c, pcsv=None):
    L = json.load(open(f'sites/{c}/data/{c}/listings.json', encoding='utf-8'))
    extra = {}
    if pcsv:
        for row in csv.DictReader(open(pcsv, encoding='utf-8')):
            if row['county'].lower() == c and row['status'] == 'open':
                extra.setdefault(row['record_id'], []).append(row['shelf'])
    for r in L:
        sh = [home_shelf(r)] if home_shelf(r) else []
        for s in extra.get(r['id'], []):
            if s not in sh: sh.append(s)
        r['shelves'] = sh
        r.setdefault('date_checked', '')
        r['placed_by'] = 'filing pass Dec 14 (unverified)' if r['id'] in extra else ''
    os.makedirs('masters', exist_ok=True)
    json.dump(L, open(mpath(c), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print(json.dumps({'county': c, 'records': len(L), 'cross_placed_records': len(extra)}))

CARD = ('<details class="lrow" id="r-{id}" data-town="{town}" data-schedule="[]" data-resource-card data-placed="1">'
        '<summary><b>{name}</b>{town_s}{tel_s}</summary><div class="lrowbody">{body}'
        '<p><a href="/place/{id}">Full page</a></p>'
        '<p><button type="button" onclick="saveToMyList(\'{id}\')">☆ Save to My List</button></p></div></details>')

def card(r):
    r = public(r)
    t = tel(r.get('phone'))
    body = ''
    if r.get('what') or r.get('description'): body += f'<p>{e(clean_import(r.get("what") or r.get("description") or ""))}</p>' if clean_import(r.get("what") or r.get("description") or "") else ''
    if r.get('address'): body += f'<p>{e(r["address"])}</p>'
    s = r.get('sms') or {}
    sms_ok = bool(re.fullmatch(r'\d{3,10}', str(s.get('to', ''))))
    if r.get('phone') and (t or not sms_ok): body += f'<p>{f"<a href=\"tel:{t}\">{e(r["phone"])}</a>" if t else e(r["phone"])}</p>'
    if r.get('website'): body += f'<p><a href="{e(r["website"])}">{e(r["website"])}</a></p>'
    if sms_ok:
        b = re.sub(r'[^A-Za-z0-9 ]', '', str(s.get('body', '')))
        body += f'<p><a href="sms:{s["to"]}' + (f'?&amp;body={b}' if b else '') + (f'">Text {e(b)} to {s["to"]}</a></p>' if b else f'">Text {s["to"]}</a></p>')
    return CARD.format(id=e(r['id']), town=e(r.get('town')), name=e(r.get('name')),
                       town_s=f' · {e(r["town"])}' if r.get('town') else '',
                       tel_s=f' · <a href="tel:{t}" onclick="event.stopPropagation()">{e(r["phone"])}</a>' if t else '', body=body)

PLACED_RE = re.compile(r'<details class="lrow" id="r-[^"]+"[^>]*data-placed="1".*?</details>', re.S)
BOX_RE = re.compile(r'<div data-placed-cards>.*?</div><!--/placed-->', re.S)

def place_cards(c, M):
    """Cross-placed cards live in one marked box inside the shelf's main list (section.brh5-content).
    Rebuilds replace the box, so running twice never moves or duplicates cards."""
    root = f'sites/{c}'; want = {}
    # moves: a record with moved_from leaves those shelf pages (its desk-built card is removed there)
    moved = {}
    for r in M:
        if r.get('refresh_card'):  # data fixed after the desk built the card: rebuild the card from the master
            for f in glob.glob(f'{root}/sub/*.html'): moved.setdefault(os.path.basename(f)[:-5], set()).add(r['id'])
        for s0 in r.get('moved_from') or []:
            if s0 not in (r.get('shelves') or []): moved.setdefault(s0, set()).add(r['id'])
    for s0, ids in moved.items():
        p = f'{root}/sub/{s0}.html'
        if not os.path.exists(p): continue
        t = open(p, encoding='utf-8').read(); t2 = t
        for i in ids:
            if not re.search(r'id="(?:[a-z]+-)?r-' + re.escape(i) + '"', t2): continue
            t2 = re.sub(r'<details class="lrow"[^>]*?\bid="(?:[a-z]+-)?r-' + re.escape(i) + r'"[^>]*>.*?</details>', '', t2, flags=re.S)
        if t2 != t: open(p, 'w', encoding='utf-8').write(t2)
    # cards already on any shelf page (desk-built, not our placed box)
    onshelf = set()
    for f in glob.glob(f'{root}/sub/*.html'):
        onshelf |= set(re.findall(r'id="r-([^"]+)"', BOX_RE.sub('', PLACED_RE.sub('', open(f, encoding='utf-8').read()))))
    for r in M:
        if r.get('pulled'): continue
        sh = r.get('shelves', [])
        # home shelf too, but only for records on no shelf at all (new records, strays) — never a duplicate
        for s in (sh if (r['id'] not in onshelf or 'moved_from' in r or r.get('refresh_card')) else sh[1:]):
            want.setdefault(s, []).append(r)
    stats = {'pages': 0, 'cards': 0, 'empty_filled': 0, 'missing_page': 0, 'no_list_section': 0}
    sub = f'{root}/sub'
    for f in sorted(os.listdir(sub)):
        if not f.endswith('.html'): continue
        p = f'{sub}/{f}'; s = open(p, encoding='utf-8').read()
        s2 = BOX_RE.sub('', PLACED_RE.sub('', s))
        rows = want.pop(f[:-5], [])
        existing = set(re.findall(r'id="r-([^"]+)"', s2))
        add = ''.join(card(r) for r in rows if r['id'] not in existing)
        if add:
            box = '<div data-placed-cards>' + add + '</div><!--/placed-->'
            i = s2.find('<div class="empty"')
            if i >= 0:
                d, j = 0, i
                for m in re.finditer(r'<div\b|</div>', s2[i:]):
                    d += 1 if m.group() == '<div' else -1
                    if d == 0: j = i + m.end(); break
                s2 = s2[:i] + box + s2[j:]; stats['empty_filled'] += 1
            else:
                a = s2.find('<section class="brh5-content"')
                b = s2.find('</section>', a) if a >= 0 else -1
                if b < 0: stats['no_list_section'] += 1; continue
                s2 = s2[:b] + box + s2[b:]
            stats['cards'] += add.count('data-placed="1"')
        if s2 != s:
            open(p, 'w', encoding='utf-8').write(s2); stats['pages'] += 1
    stats['missing_page'] = len(want)
    return stats

def full_page_links(c):
    """Add a 'Full page' link to every existing card that doesn't have one."""
    n = 0
    rx = re.compile(r'(<details class="lrow" id="r-([^"]+)"(?![^>]*data-placed)[^>]*>.*?)(<p><button type="button" onclick="saveToMyList)', re.S)
    for dp, _, fs in os.walk(f'sites/{c}'):
        if '/place' in dp: continue
        for f in fs:
            if not f.endswith('.html'): continue
            p = os.path.join(dp, f); s = open(p, encoding='utf-8').read()
            if 'class="lrow"' not in s: continue
            def add(m):
                if '/place/' in m.group(1)[-200:]: return m.group(0)
                return m.group(1) + f'<p><a href="/place/{m.group(2)}">Full page</a></p>' + m.group(3)
            s2 = rx.sub(add, s)
            if s2 != s: open(p, 'w', encoding='utf-8').write(s2); n += 1
    return n

def place_data(c, M):
    root = f'sites/{c}/place'; d = f'{root}/d'
    os.makedirs(d, exist_ok=True)
    for f in os.listdir(d): os.remove(os.path.join(d, f))
    by_town, by_sub, by_org, by_tl = {}, {}, {}, {}
    GEO = json.load(open('tools/fill/coords.json')) if os.path.exists('tools/fill/coords.json') else {}
    grid = {}
    GENERIC = re.compile(r'(^|\.)(facebook|instagram|google|goo|yelp|wix|wixsite|business\.site|squarespace|weebly|godaddysites|linktr|square\.site|webs|blogspot|wordpress|yahoo|mapquest|tripadvisor|nextdoor|linkedin|twitter|x|youtube|tiktok|icarol|findhelp|211|healthcare\.ascension|hilton|marriott|ihg|choicehotels|wyndhamhotels|walmart|cvs|walgreens|riteaid|dollargeneral|familydollar|dunkindonuts|mcdonalds|subway|pizzahut|dominos|kwikfill|mirabito|stewartsshops|fastrac|sunoco|citgo|mobil|shell|edwardjones|allstate|statefarm|nationwide|farmers|c21|century21|realtyusa|howardhanna|coldwellbanker|kw|remax|exitrealty)\.(com|org|net|info|co|io|us)$', re.I)
    def org_key(r):
        if r.get('website_parent'): return 'p:' + str(r['website_parent'])
        u = (r.get('website') or '').strip().lower()
        m = re.match(r'(?:https?://)?(?:www\.)?([^/\s?#]+)', u)
        if not m or '.' not in m.group(1): return None
        h = m.group(1)
        if GENERIC.search(h) or h.endswith('.gov') and h.count('.') <= 1: return None
        return 'h:' + h
    for r in M:
        if r.get('pulled'): continue
        by_town.setdefault(r.get('town') or '', []).append(r)
        by_sub.setdefault(home_shelf(r), []).append(r)
        k = org_key(r)
        if k: by_org.setdefault(k, []).append(r)
        r['_hs'] = home_shelf(r); by_tl.setdefault((r.get('town') or '', r.get('lane')), []).append(r)
        r['_priv'] = bool(re.search(r'child-care|daycare', ' '.join(r.get('shelves') or []) + ' ' + (r.get('category') or ''), re.I))
        if r['id'] in GEO: grid.setdefault((int(GEO[r['id']][0] * 50), int(GEO[r['id']][1] * 37)), []).append(r)
    shards = {}
    keep = ['id', 'name', 'what', 'description', 'who', 'address', 'phone', 'hours', 'website', 'email', 'town',
            'lane', 'sub', 'category', 'apply', 'cost', 'source', 'date_checked', 'shelves', 'overview', 'services', 'checked_url', 'website_status', 'links', 'sms', 'qa', 'qa_ask']
    for r0 in M:
        if r0.get('pulled'): continue
        r = public(r0)
        x = {k: r.get(k) for k in keep if r.get(k)}
        if not x.get('apply') and str(r.get('how') or '').strip() and not re.search(r'\b(911|988|741741)\b', r['how']): x['apply'] = r['how'].strip()  # Dec 20 Otis: S19 records carry steps in 'how'; publish them
        _w = clean_import(r.get('overview') or r.get('what') or '').strip()
        _sub = bool(_w) and len(_w) >= 100 and not GENERIC_WHAT.search(_w)
        x['tier'] = 'deep' if (r.get('qa') or r.get('services') or r.get('hours') or r.get('schedule') or (r.get('who') or '').strip() or r.get('apply') or _sub) else 'basic'
        if r0.get('official'): x['official'] = r0['official']
        if r0.get('website_status'): x['website_status'] = r0['website_status']
        # verification is a crew record, not public: stays in the master only (Dec 29)
        near = []; x.pop('near_mi', None)
        g = GEO.get(r['id'])
        if g:
            la, lo = g[0], g[1]; cand = []
            for di in (-1, 0, 1):
                for dj in (-1, 0, 1):
                    for y in grid.get((int(la * 50) + di, int(lo * 37) + dj), []):
                        if y['id'] == r['id'] or y['_priv']: continue
                        gy = GEO[y['id']]; dd = ((gy[0] - la) * 69) ** 2 + ((gy[1] - lo) * 51) ** 2
                        if dd > 0 or y.get('name') != r.get('name'): cand.append((dd, y['id'], y))
            cand.sort(key=lambda t: (t[0], t[1]))
            near = [t[2] for t in cand[:8]]
            if near: x['near_mi'] = round(cand[min(7, len(near) - 1)][0] ** 0.5, 1)
        if not near and r.get('town'):
            hs = home_shelf(r0); tl = by_tl.get((r.get('town'), r0.get('lane')), [])
            for pool in ([y for y in tl[:400] if y['_hs'] == hs], tl, by_town.get(r.get('town'), [])):
                for y in pool:
                    if len(near) >= 8: break
                    if y['id'] != r['id'] and y not in near: near.append(y)
        k = org_key(r0); grp = [y for y in by_org.get(k, []) if y['id'] != r['id']] if k else []
        if 2 <= len(grp) + 1 <= 80: x['org'] = [[y['id'], y.get('name')] for y in grp[:60]]; x['org_n'] = len(grp)
        like = [y for y in by_sub.get(home_shelf(r), []) if y['id'] != r['id']][:8]
        x['near'] = [[y['id'], y.get('name')] for y in near]
        x['like'] = [[y['id'], y.get('name')] for y in like]
        shards.setdefault(shard(r['id']), {})[r['id']] = x
    for r in M: r.pop('_hs', None); r.pop('_priv', None)
    for k, v in shards.items():
        json.dump(v, open(f'{d}/{k}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    tpl = open('tools/place_view.html', encoding='utf-8').read().replace('__COUNTY__', NAMES[c])
    open(f'sites/{c}/place-view.html', 'w', encoding='utf-8').write(tpl)
    if os.path.exists(f'{root}/view.html'): os.remove(f'{root}/view.html')
    idx = open('tools/place_index.html', encoding='utf-8').read().replace('__COUNTY__', NAMES[c]).replace('__COUNT__', f'{len(M):,}')
    open(f'{root}/index.html', 'w', encoding='utf-8').write(idx)
    rp = f'sites/{c}/_redirects'; s = open(rp, encoding='utf-8').read() if os.path.exists(rp) else ''
    rule = '/place/:id /place-view 200'
    s = s.replace('/place/:id /place/view.html 200\n', '')
    if rule not in s:
        s = s.rstrip('\n') + '\n' + rule + '\n'
        open(rp, 'w', encoding='utf-8').write(s)
    return {'records': len(M), 'shards': len(shards)}

def patch_static(c, M):
    """Bring the desk-built shelf cards in line with the master: swap moved websites, drop dead website links
    (in any card that shows them), take home day-care streets off day-care cards."""
    swap = {}
    for r in M:
        old = r.get('website_was') or r.get('website_parent')
        if old and r.get('website') and old != r['website'] and not r.get('website_status'): swap[r['id']] = (old, r['website'])
    dead = {r['website'] for r in M if r.get('website_status') and r.get('website')}
    nurl = lambda u: re.sub(r'^https?://(www\.)?', '', (u or '').strip().split(' ')[0]).rstrip('/').lower()
    deadn = {nurl(w) for w in dead}
    streets = {r['address'].split(',')[0].strip() for r in M if r.get('hide_street') and (r.get('address') or '')[:1].isdigit()}
    pulled = {r['id'] for r in M if r.get('pulled')}
    hidden = hidden_streets(M)
    n = 0
    for f in glob.glob(f'sites/{c}/**/*.html', recursive=True):
        h = open(f, encoding='utf-8').read()
        if 'r-' not in h or 'class="lrow"' not in h: continue
        daycare = 'daycare' in f or 'child-care' in f
        def sub(m):
            nonlocal n
            b = m.group(0)
            if m.group(1) in pulled:
                n += 1; return ''
            if m.group(1) in swap:
                old, new = swap[m.group(1)]; b = b.replace(f'href="{old}"', f'href="{new}"')
                if f'href="{new}"' not in b and '<p><a href="/place/' in b:   # link was taken off earlier; put the working one back
                    k = b.find('<p><a href="/place/')
                    b = b[:k] + f'<p><a href="{html.escape(new)}">{html.escape(new)}</a></p>' + b[k:]
            for h in set(re.findall(r'href="(https?://[^"]+)"', b)):
                if nurl(h) in deadn:
                    b = re.sub(r'<p>\s*<a[^>]*href="' + re.escape(h) + r'"[^>]*>.*?</a>\s*</p>', '', b, flags=re.S)
                    b = re.sub(r'<a[^>]*href="' + re.escape(h) + r'"[^>]*>.*?</a>', '', b, flags=re.S)
            for st in sorted(hidden.get(m.group(1), ()), key=len, reverse=True):  # Dec 27: a flagged record's own card never shows its street
                b = re.sub(r'(?<!\d)' + re.escape(st) + r',?\s*', '', b, flags=re.I)
            if daycare or any(st in b for st in streets):
                for st in streets:
                    if st in b and ('day' in b.lower() or 'child' in b.lower() or daycare): b = b.replace(st, '')
            b = re.sub(r'<p>\s*,\s*', '<p>', b)  # Dec 27: no dangling comma where a street was taken off
            if b != m.group(0): n += 1
            return b
        h2 = re.sub(r'<details class="lrow"[^>]*?\bid="(?:[a-z]+-)?r-([^"]+)".*?</details>', sub, h, flags=re.S)
        if h2 != h: open(f, 'w', encoding='utf-8').write(h2)
    return n

def search_add(c, M):
    """Listings added to the masters after the search index was built get their own search entries (idempotent)."""
    p = f'sites/{c}/phase20-search-index.json'
    pulled = {r['id'] for r in M if r.get('pulled')}
    X = [x for x in json.load(open(p, encoding='utf-8')) if not x.get('_added') and x.get('id') not in pulled]
    for extra in (f'sites/{c}/data/search-contacts.json', f'sites/{c}/data/card-links.json', f'sites/{c}/data/{c}/card-links.json'):
        if os.path.exists(extra):
            D = json.load(open(extra, encoding='utf-8'))
            if isinstance(D, dict): D2 = {k: v for k, v in D.items() if k not in pulled}
            else: D2 = [d for d in D if not (isinstance(d, dict) and d.get('id') in pulled)]
            # Dec 26 (Maxine audit): contact entries follow the master's website/phone, and a bad link never shows in search
            _ch = False
            if isinstance(D2, dict):
                _by = {r['id']: r for r in M if not r.get('pulled')}
                for _k, _v in D2.items():
                    _r = _by.get(_k)
                    if not _r or not isinstance(_v, dict): continue
                    if _r.get('website_status') and 'website' in _v: _v.pop('website'); _ch = True
                    elif not _r.get('website') and _r.get('website_was') and 'website' in _v: _v.pop('website'); _ch = True  # Dec 28: a removed link leaves search too
                    elif not _r.get('website_status') and _r.get('website') and _v.get('website') and _v['website'] != _r['website']: _v['website'] = _r['website']; _ch = True
                    if _r.get('phone') and not _v.get('phone'): _v['phone'] = _r['phone']; _ch = True
            if _ch or D2 != D: json.dump(D2, open(extra, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    def _shelf(r):
        # Dec 24 (audit desk): the shelf a card is on decides its search label, not an old lane/sub left from import
        s0 = (r.get('shelves') or [''])[0].split('--')
        _sl = lambda t: re.sub(r'[^a-z0-9]+', '-', str(t or '').lower().replace('&', 'and')).strip('-')
        if r.get('lane') and len(s0) > 1 and _sl(r.get('lane')) == s0[0] and _sl(r.get('sub')) == s0[1]: return f"{r.get('lane','')} / {r.get('sub','')}"
        if s0 and s0[0]: return ' / '.join(w.replace('-', ' ').replace(' and ', ' & ').title().replace(' & ', ' & ') for w in s0 if w)
        if r.get('lane'): return f"{r.get('lane','')} / {r.get('sub','')}"
        return ''
    byid = {r['id']: r for r in M if not r.get('pulled')}
    for x in X:  # Dec 24: every entry takes its title, shelf and link from the master; text too when the card was refreshed
        r = byid.get(x.get('id'))
        if r and not x.get('_added'):
            r = public(r); x['title'] = r.get('name') or r['id']
            if r.get('search_refresh') or r.get('date_checked') == '2026-12-24' or byid[x['id']].get('hide_street'):  # Dec 27: flagged text rebuilt street-free
                x['text'] = ' '.join(v for v in [clean_import(r.get('what') or ''), r.get('who'), r.get('address')] if v)
            if r.get('shelves'): x['shelf'] = _shelf(r); x['href'] = f"sub/{r['shelves'][0]}.html#r-{r['id']}"
    have = {x['id'] for x in X}; n = 0
    for r0 in M:
        if r0['id'] in have or r0.get('pulled'): continue  # Dec 21 Otis: every live listing is searchable, not only ones flagged 'added'
        r = public(r0); sh = (r.get('shelves') or [''])[0]
        X.append({'id': r['id'], 'title': r.get('name') or r['id'], 'shelf': _shelf(r), 'href': f'sub/{sh}.html#r-{r["id"]}', 'img': '',
                  'text': ' '.join(v for v in [clean_import(r.get('what') or ''), r.get('address'), r.get('town')] if v), 'canSave': True, '_added': 1}); n += 1
    json.dump(X, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    return n

def conn_fix(c, M):
    """Corrected phone/address text inside desk-built cards on non-shelf pages (conn/, door/): swap old for new within that card."""
    fixes = {r['id']: r for r in M if r.get('refresh_card') and (r.get('address_was') or r.get('phone_was'))}
    n = 0
    for f in glob.glob(f'sites/{c}/conn/*.html') + glob.glob(f'sites/{c}/door/*.html'):
        t = open(f, encoding='utf-8').read(); t0 = t
        for i, r in fixes.items():
            def sub(m):
                b = m.group(0)
                for k in ('address', 'phone'):
                    old, new = r.get(k + '_was'), r.get(k)
                    if old and new and old in b: b = b.replace(e(old), e(new)).replace(old, new)
                    if k == 'phone' and old and new:
                        to, tn = tel(old), tel(new)
                        if to and tn: b = b.replace('tel:' + to, 'tel:' + tn)
                return b
            t = re.sub(r'<details class="lrow"[^>]*?\bid="(?:[a-z]+-)?r-' + re.escape(i) + r'"[^>]*>.*?</details>', sub, t, flags=re.S)
        if t != t0: open(f, 'w', encoding='utf-8').write(t); n += 1
    return n


TEL_A = re.compile(r'<a href="tel:[^"]*"([^>]*)>([^<]{0,400})</a>')
PHN = re.compile(r'(?:\+?1[\s.-]*)?\(?([2-9]\d{2})\)?[\s.-]*(\d{3})[\s.-]*(\d{4})(?!\d)')
def split_tel(c):
    """A tel: link whose text holds several numbers dialed only the first. Give each number its own link."""
    n = 0
    def rep(m):
        nonlocal n
        attrs, txt = m.group(1), m.group(2)
        nums = list(PHN.finditer(txt))
        if len(nums) < 2: return m.group(0)
        out, last = [], 0
        for k in nums:
            out.append(txt[last:k.start()])
            out.append(f'<a href="tel:+1{k.group(1)}{k.group(2)}{k.group(3)}"{attrs}>{k.group(0)}</a>')
            last = k.end()
        out.append(txt[last:]); n += 1
        return ''.join(out)
    for f in glob.glob(f'sites/{c}/**/*.html', recursive=True):
        if '/place/' in f: continue
        h = open(f, encoding='utf-8').read()
        if 'tel:' not in h: continue
        h2 = TEL_A.sub(rep, h)
        if h2 != h: open(f, 'w', encoding='utf-8').write(h2)
    return n

def strip_gone_cards(c, M):
    """Dec 16 (Sarge): a record that is pulled (duplicate folded, wrong county, closed) or gone from the master
    no longer shows as a card on any shelf or topic page. The builder used to only ADD cards, so 1,670 pulled
    duplicates were still on Broome pages. Master is the record: no record, no card."""
    live = {r['id'] for r in M if not r.get('pulled')}
    pre = {'broome': 'P-', 'tioga': 'TI-', 'jefferson': 'JE-'}.get(c, '')
    rx = re.compile(r'<details class="lrow"[^>]*?\bid="(?:[a-z]+-)?r-([^"]+)"[^>]*>.*?</details>', re.S)
    n = pages = 0
    for d in ('sub', 'topics'):
        for f in glob.glob(f'sites/{c}/{d}/*.html'):
            t = open(f, encoding='utf-8').read()
            def drop(m):
                nonlocal n
                i = m.group(1)
                if i.startswith(pre) and i not in live:
                    n += 1; return ''
                return m.group(0)
            t2 = rx.sub(drop, t)
            if t2 != t: open(f, 'w', encoding='utf-8').write(t2); pages += 1
    return {'cards_removed': n, 'pages': pages}

def clean_import(t):
    t = re.sub(r';?\s*Vivery/AccessFood(?:\s+locationId\s+\d+)?', '', t)
    t = re.sub(r';?\s*EPA FRS Registry ID \d+', '', t)
    t = re.sub(r';?\s*EPA programs?:[^;.]*', '', t)
    t = re.sub(r';?\s*lat -?\d+\.\d+,?\s*lng -?\d+\.\d+', '', t)
    t = re.sub(r'\|[0-9a-f-]{36}\.svg', '', t)
    t = re.sub(r'\s*;\s*;+', ';', t).strip(' ;')
    return t
def build(c):
    M = json.load(open(mpath(c), encoding='utf-8'))
    L = []
    for r in M:
        if r.get('pulled'): continue
        # old values (<field>_was) stay in the master for the desk; they never ship in public data
        x = {k: v for k, v in public(r).items() if k not in FIELDS_EXTRA and not k.endswith('_was')}
        # Dec 28 Sarge (Tally U26): import codes and registry ids never ship in public text
        for f in ('what', 'description', 'overview'):
            if isinstance(x.get(f), str): x[f] = clean_import(x[f])
        L.append(x)
    json.dump(L, open(f'sites/{c}/data/{c}/listings.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    out = {'county': c, 'listings': len(L)}
    # schedule feed ("open today" badges) follows the master: corrected schedules and pulls carry through
    fp = f'sites/{c}/data/{c}/schedule-feed.json'
    if os.path.exists(fp):
        F = json.load(open(fp, encoding='utf-8')); byid = {r['id']: r for r in M}; F2 = []; ch = 0
        for x in F:
            r = byid.get(x.get('id'))
            if r is None or r.get('pulled'): ch += 1; continue   # Dec 31 Sarge (Tally): a place not in the master never shows as open
            pr = public(r)   # Dec 31: name, description and phone follow the master, so old crew notes and junk names fall out
            for k, f in (('name', 'name'), ('phone', 'phone'), ('town', 'town'), ('source', 'website')):
                v = pr.get(f) or (pr.get('source') if k == 'source' else None)
                if v and x.get(k) != v: x[k] = v; ch += 1
            d = clean_import(pr.get('what') or pr.get('description') or '')
            if d and x.get('description') != d: x['description'] = d; ch += 1
            if r is not None and 'schedule' in r and x.get('schedule') != r['schedule']:
                x['schedule'] = r['schedule']; ch += 1
            if r is not None and r.get('hours') and x.get('hours') not in (None, r['hours']): x['hours'] = r['hours']
            if isinstance(x.get('schedule'), list):  # Dec 16 Sarge: never publish impossible times (50:00, end before start)
                _k = [y for y in x['schedule'] if _slot_ok(y)]
                if len(_k) != len(x['schedule']): x['schedule'] = _k; ch += 1
            F2.append(x)
        if ch: json.dump(F2, open(fp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        out['schedule_feed_changes'] = ch
    out['shelf_cards'] = place_cards(c, M)
    out['gone_cards'] = strip_gone_cards(c, M)
    out['full_page_links'] = full_page_links(c)
    try:  # Dec 16 Sarge: tap-to-call stays on after every rebuild (idea C-6)
        sys.path.insert(0, 'tools/sweeps'); import tap_phones_dec16 as _tp; _tp.main(c, False)
    except Exception as _e: out['tap_phones_error'] = str(_e)
    out['place'] = place_data(c, M)
    out['static_cards'] = patch_static(c, M)
    out['search_added'] = search_add(c, M)
    out['conn_fixed'] = conn_fix(c, M)
    out['tel_split'] = split_tel(c)
    print(json.dumps(out))

if __name__ == '__main__':
    cmd, c = sys.argv[1], sys.argv[2]
    if cmd == 'answers':   # step-by-step answer pages (staging/answers/)
        sys.path.insert(0, 'tools/answers'); import answers; answers.build(c)
    elif cmd == 'news':   # Yesterday's News: render the staged edition (staging/news/<county>/) into the Hub
        sys.path.insert(0, 'tools/news'); import news; news.build(c, sys.argv[3] if len(sys.argv) > 3 else None)
    else:
        init(c, sys.argv[3] if len(sys.argv) > 3 else None) if cmd == 'init' else build(c)
    sys.path.insert(0, 'tools'); import ga_tag; ga_tag.stamp(c); import county_line; county_line.stamp(c)   # GEM-3, Dec 26   # each county's own Google Analytics tag on any page just written
    try:  # Dec 27 Sarge: shelf header counts refresh on every build (they went stale between builds)
        import glob as _g, sub_universal as _su; _t, _f = _su.shell_parts(c)
        for _p in sorted(_g.glob(f'sites/{c}/sub/*.html')): _su.convert(_p, _t, _f)
    except Exception as _e: print('sub_universal recount failed:', _e)
    import crisis_banner; crisis_banner.stamp(c)   # Dec 28 Dan: 911/988 on mental-health and overdose shelves, never VCL
    import wiki_disclaimer; wiki_disclaimer.disclaimer_page(c); wiki_disclaimer.stamp(c); wiki_disclaimer.quick_exit(c); import unlink_pulled; unlink_pulled.run(c)   # Dec 24 (Dan): disclaimer link on every wiki page
