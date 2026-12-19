#!/usr/bin/env python3
"""New top-level categories (Sarge, Dec 18, 2026; Dan: state + federal programs as their own categories split by need,
landmarks, and Runt's category audit N1 Coming Home + N2 Starting From Zero).

Builds a whole category on all three Hubs from tools/cats/<spec>.json:
  1. catalog entry in data/catalog.json (topics in the spec's order)
  2. topics/<slug>.html, cloned from the county's Housing Vouchers topic page (the page renders from the catalog)
  3. sub/<slug>--<topic>.html for each topic, cloned from a small sub page, cards stripped, own folder list
  4. homepage tile in the right group
  5. placement: listings are ADDED to the new shelves (their home shelf stays first). Nothing is moved or renamed,
     so nobody's labeled work is buried, Dan's Stretch Your Dollar included.
Feeds per topic: "shelves" (every live listing on those existing shelves), "ids", "kw" (regex on the name),
and the built-in "programs" rule for State Programs / Federal Programs (agency website domain + need by home shelf).
A topic with no listings in any county is not built. Idempotent: re-running replaces its own pages and catalog entries.
Usage: python3 tools/cats/new_category.py tools/cats/<spec>.json [--dry]"""
import json, os, re, sys, glob, html, shutil, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

SPEC = json.load(open(sys.argv[1], encoding='utf-8')); DRY = '--dry' in sys.argv
COUNTIES = ['broome', 'tioga', 'jefferson']
CNAME = {'broome': 'Broome', 'tioga': 'Tioga', 'jefferson': 'Jefferson'}
SITE = {'broome': 'Broome Resources Hub', 'tioga': 'Tioga Resources Hub', 'jefferson': 'Jefferson Resources Hub'}
e = lambda s: html.escape(str(s or ''), quote=True)

# ---------- the programs rule ----------
FED = ('va.gov', 'ssa.gov', 'socialsecurity.gov', 'irs.gov', 'medicare.gov', 'healthcare.gov', 'usda.gov', 'hud.gov', 'fcc.gov',
       'benefits.gov', 'studentaid.gov', 'hhs.gov', 'usa.gov', 'sba.gov', 'fema.gov', 'samhsa.gov', 'acl.gov', 'dol.gov', 'ed.gov',
       'lifelinesupport.org', 'cms.gov', 'energy.gov', 'ftc.gov', 'consumerfinance.gov', 'uscis.gov', 'treasury.gov', 'opm.gov',
       'tricare.mil', 'militaryonesource.mil', 'nih.gov', 'cdc.gov', 'nia.nih.gov', 'eldercare.acl.gov', 'usps.com')
NEED = [('food', ['food-assistance', 'community-meals', 'groceries-and-food-stores']),
        ('health-coverage-and-care', ['healthcare', 'medication-and-coverage', 'dental-vision-and-hearing', 'rehabilitation-and-daily-care']),
        ('mental-health-and-recovery', ['mental-health', 'addiction-and-recovery', 'meetings-and-support-groups']),
        ('cash-bills-and-taxes', ['money-bills-and-benefits', 'banking-and-personal-finance']),
        ('housing-and-rent', ['housing', 'housing-vouchers-and-application-help', 'emergency-shelter']),
        ('disability', ['disability-and-accessibility']),
        ('older-adults', ['seniors']),
        ('veterans', ['veterans']),
        ('children-and-families', ['child-care-children-and-youth', 'pregnancy-and-new-parents']),
        ('jobs-school-and-training', ['employment-and-careers', 'education-and-learning']),
        ('rights-complaints-and-safety', ['legal-help-and-rights', 'safety-and-crisis-help']),
        ('passes-and-discounts', ['seniors-and-veterans-discounts']),
        ('getting-around', ['transportation-and-getting-around']),
        ('finding-help', ['peer-advocates-care-managers-and-navigators', 'directories-and-networks'])]
LANE2NEED = {l: n for n, ls in NEED for l in ls}
LOCAL = re.compile(r'post office|clinic\b|psychiatric center|medical center|hospital|district office|field office|vet center|'
                   r'\bhhcm\b|cboc|outpatient|taste ny|motor vehicles department|library|school district|central school|guthrie-drum|\bpc tioga\b|regional office|- (?:binghamton|owego|watertown|elmira)\b', re.I)
FARM = re.compile(r'farm service agency|usda.*(?:loan|farm)|crop|small business administration|\bsba\b', re.I)

def domain(r):
    m = re.search(r'https?://(?:www\.)?([^/?#]+)', (r.get('website') or r.get('source_url') or '').lower())
    return m.group(1) if m else ''

def program_level(r):
    d = domain(r)
    if not d or d.endswith('catalog.archives.gov') or d.endswith('nps.gov'): return None
    if any(d == f or d.endswith('.' + f) for f in FED): return 'federal'
    if d.endswith('.ny.gov') or d == 'ny.gov' or d.endswith('nysed.gov') or d.endswith('nycourts.gov') or d in ('nyshcr.org', 'hesc.ny.gov'):
        return 'state'
    return None

def program_need(r):
    if FARM.search(r.get('name', '')): return 'farms-and-small-business'
    home = ((r.get('shelves') or [''])[0]).split('--')[0]
    return LANE2NEED.get(home)

from pages import topic_page, sub_page, homepage_tile

# ---------- run ----------
report = collections.OrderedDict()
masters = {}
for c in COUNTIES:
    M = json.load(open(f'masters/{c}.json', encoding='utf-8')); masters[c] = M

for cat in SPEC['categories']:
    picks = {c: collections.defaultdict(list) for c in COUNTIES}
    for c in COUNTIES:
        for r in masters[c]:
            if r.get('pulled'): continue
            sh = r.get('shelves') or []
            for t in cat['topics']:
                f = t.get('feed', {})
                hit = (any(s in sh for s in f.get('shelves', [])) or r['id'] in f.get('ids', []) or
                       (f.get('kw') and re.search(f['kw'], r.get('name', ''), re.I) and not
                        (f.get('kw_not') and re.search(f['kw_not'], (r.get('name', '') + ' ' + (sh[0] if sh else '')), re.I))))
                if not hit and cat.get('programs'):
                    hit = (program_level(r) == cat['programs'] and not LOCAL.search(r.get('name', '')) and program_need(r) == t['slug'])
                if hit and r['id'] not in f.get('not_ids', []): picks[c][t['slug']].append(r['id'])
    topics = [t for t in cat['topics'] if any(picks[c][t['slug']] for c in COUNTIES)]
    report[cat['slug']] = {t['slug']: {c: len(picks[c][t['slug']]) for c in COUNTIES} for t in topics}
    report[cat['slug']]['_dropped_empty'] = [t['slug'] for t in cat['topics'] if t not in topics]
    if '--names' in sys.argv:
        nm = {r['id']: r.get('name', '') for c in COUNTIES for r in masters[c]}
        for t in topics:
            for c in COUNTIES:
                if picks[c][t['slug']]: print(cat['slug'][:10], t['slug'][:18], c[:3], ' || '.join(nm[i][:48] for i in picks[c][t['slug']][:8]))
    if DRY: continue
    for c in COUNTIES:
        # catalog
        cp = f'sites/{c}/data/catalog.json'; C = json.load(open(cp, encoding='utf-8'))
        C['categories'] = [x for x in C['categories'] if x['slug'] != cat['slug']]
        C['categories'].append({'slug': cat['slug'], 'name': cat['name'], 'kind': 'cat', 'page': f'topics/{cat["slug"]}.html', 'added': '2026-12-18',
                                'topics': [{'slug': t['slug'], 'label': t['label'], 'page': f'sub/{cat["slug"]}--{t["slug"]}.html',
                                            'no': f'{cat["no"]}.{k + 1:02d}'} for k, t in enumerate(topics)]})
        json.dump(C, open(cp, 'w', encoding='utf-8'), ensure_ascii=False)
        # pages
        for old in glob.glob(f'sites/{c}/sub/{cat["slug"]}--*.html'): os.remove(old)
        open(f'sites/{c}/topics/{cat["slug"]}.html', 'w', encoding='utf-8').write(topic_page(c, cat))
        for t in topics:
            open(f'sites/{c}/sub/{cat["slug"]}--{t["slug"]}.html', 'w', encoding='utf-8').write(sub_page(c, cat, t, topics))
        # tile image + homepage
        img = f'sites/{c}/images/tiles/{cat["slug"]}.jpg'
        if not os.path.exists(img):
            src = f'sites/{c}/images/tiles/{cat["tile_img"]}'
            if os.path.exists(src): shutil.copyfile(src, img)
        homepage_tile(c, cat)
        # placement: add shelves, home shelf stays first
        want = {i: [] for i in set(x for v in picks[c].values() for x in v)}
        for ts, ids in picks[c].items():
            for i in ids: want[i].append(f'{cat["slug"]}--{ts}')
        for r in masters[c]:
            sh = [s for s in (r.get('shelves') or []) if not s.startswith(cat['slug'] + '--')]
            add = [s for s in want.get(r['id'], []) if s not in sh]
            if sh != (r.get('shelves') or []) or add:
                r['shelves'] = sh + add
                r.setdefault('cross_shelved', [])
                r['cross_shelved'] = sorted(set([x for x in r['cross_shelved'] if not x.startswith(cat['slug'] + '--')] + add))
if not DRY:
    for c in COUNTIES:
        json.dump(masters[c], open(f'masters/{c}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(json.dumps(report, indent=1))
