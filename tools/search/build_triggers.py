#!/usr/bin/env python3
"""Trigger words for every shelf (Sarge, Dec 24, 2026; Dan: trigger words on everything, for the search bar and refine).
For each county, every category/sub-shelf with places gets a list of plain-words phrases people actually type:
  - the shelf's own label and its category name
  - the everyday situations already pointed at that shelf (data/everyday-situations.json)
  - Scott's everyday phrases (tools/plan/everyday_phrases.csv) through the Plan Your Day topic map
  - Plan Your Day activity names
  - a small hand list of common words (SYN below)
Writes sites/<county>/data/trigger-words.json: {"v":1,"s":[[url,label,category,count,"space-joined words"]...]}
The search bar (assets/search-brain.js) loads it and shows "Places for this" above results and in suggestions.
Run: python3 tools/search/build_triggers.py <county|all>
"""
import csv, json, os, re, runpy, sys, collections
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TOP = runpy.run_path(os.path.join(ROOT, 'tools/plan/topic_shelves.py'))['M']
PH = list(csv.DictReader(open(os.path.join(ROOT, 'tools/plan/everyday_phrases.csv'), encoding='utf-8')))
STOP = set('the and for with near me my a an to of in on at or is it i im need want get find where can how do does this that from your you our are be by any some open today tonight now help local'.split())
SYN = {  # shelf slug word -> extra words people use
 'barbers': 'haircut fade trim beard shave', 'hair-salons': 'haircut hairdresser color highlights blowout perm stylist',
 'nail-salons': 'manicure pedicure nails gel acrylic', 'movie-theaters': 'movies cinema film showtimes',
 'restaurants': 'dinner lunch eat food dine', 'caf-s': 'coffee latte espresso cafe', 'bars': 'beer drinks pub tavern',
 'pharmacies': 'prescription meds medicine drugstore refill', 'food-pantries': 'free food groceries pantry hungry',
 'auto-repair': 'mechanic car repair check engine brakes', 'oil-change': 'oil change lube', 'towing': 'tow truck stuck broke down',
 'plumbing': 'plumber leak pipe clog toilet drain water heater', 'electrical': 'electrician outlet wiring breaker power out',
 'hvac': 'furnace heat ac air conditioning boiler heater', 'dog-parks': 'dog off leash', 'veterinarians': 'vet animal doctor pet sick',
 'laundry-and-dry-cleaning': 'laundromat wash clothes dry cleaner', 'gyms': 'gym workout fitness weights exercise',
 'emergency-shelter': 'shelter homeless sleep tonight nowhere', 'shelters-tonight': 'shelter homeless sleep tonight bed',
 'dentists': 'dentist tooth teeth toothache cleaning', 'urgent-care': 'walk in clinic sick doctor today',
 'libraries-and-library-programs': 'library books storytime wifi computer', 'banks': 'bank checking account atm',
 'hiking-trails': 'hike hiking trail woods', 'walking-trails': 'walk walking path stroll', 'playgrounds': 'playground swings slide kids park',
 'snap-and-wic': 'food stamps ebt snap wic benefits', 'utility-and-heating-help': 'heat bill electric bill shut off heap utility',
}
def words(*parts):
    w = []
    for p in parts:
        for x in re.findall(r"[a-z][a-z']+", (p or '').lower().replace('&', ' ')):
            x = x.strip("'")
            if len(x) > 2 and x not in STOP: w.append(x)
    return w

def build(c):
    cat = json.load(open(f'{ROOT}/sites/{c}/data/catalog.json', encoding='utf-8'))
    M = json.load(open(f'{ROOT}/masters/{c}.json', encoding='utf-8'))
    n = collections.Counter(s for r in M if not r.get('pulled') for s in (r.get('shelves') or []))
    bag = collections.defaultdict(collections.Counter); meta = {}
    for x in cat['categories']:
        for t in x['topics']:
            k = f"{x['slug']}--{t['slug']}"
            if not n[k]: continue
            meta[k] = ('/' + t['page'], t['label'], x['name'])
            for w in words(t['label'], t['label'], x['name'], SYN.get(t['slug'], ''), SYN.get(t['slug'], '')): bag[k][w] += 1
    url2k = {v[0]: k for k, v in meta.items()}
    try:
        E = json.load(open(f'{ROOT}/sites/{c}/data/everyday-situations.json', encoding='utf-8'))
        for it in E.get('items', []):
            k = url2k.get(it[2])
            if k:
                for w in words(it[1]): bag[k][w] += 1
    except FileNotFoundError:
        pass
    topic_ph = collections.defaultdict(list)
    for r in PH: topic_ph[r['Parent_Guide_Slug']].append(r['Short_Situation_Entry'])
    for t, shelves in TOP.items():
        for s in shelves:
            k = s.replace('NEW:', '')
            if k in meta:
                for w in words(t.replace('-', ' '), *topic_ph[t]): bag[k][w] += 1
    out = []
    for k, (u, lb, cn) in meta.items():
        top = [w for w, _ in bag[k].most_common(60)]
        out.append([u, lb, cn, n[k], ' '.join(top)])
    out.sort(key=lambda r: -r[3])
    json.dump({'v': 1, 's': out}, open(f'{ROOT}/sites/{c}/data/trigger-words.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    return {'county': c, 'shelves': len(out), 'kb': os.path.getsize(f'{ROOT}/sites/{c}/data/trigger-words.json') // 1024}

for c in (['broome', 'tioga', 'jefferson'] if sys.argv[1:] in ([], ['all']) else sys.argv[1:]):
    print(json.dumps(build(c)))
