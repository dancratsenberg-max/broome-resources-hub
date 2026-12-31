#!/usr/bin/env python3
"""Wiki pre-fill (Sarge, Dec 30 2026; from Dan's Dec 26 thread: "build the infobox with zero AI, write only what is left").
Turns cards the Hub already holds into page files in the exact shape the publisher reads, so a builder never types
the shape, the info box, the locations, the card lines or the call-ahead line by hand, and never re-gathers a fact
the masters already hold. The builder's job is what is left: open the provider's own pages, confirm, and write the
sections.

  python3 tools/wiki_prefill.py COUNTY OUTDIR ID[,ID,...] [ID[,ID,...] ...]
      each argument after OUTDIR is one page: one card, or several cards of the same organization joined by commas
  python3 tools/wiki_prefill.py COUNTY OUTDIR --queue QUEUE.csv START END
      one page per queue row (columns: #, county, listing_id)

Writes OUTDIR/<slug>.json for each page and OUTDIR/_PREFILL.md (what was skipped and why).
Every pre-filled page fails tools/wiki_check.py until the "_todo" list is worked and removed. That is on purpose."""
import csv, datetime, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
os.chdir(ROOT)
import wiki_pack as W

SECTIONS = [('start', 'Start here', 'ONE first action, with the official link or number in this line.'),
            ('who', 'Who can use it and what it costs', 'Eligibility, age, residency, income, fees. Only what the provider publishes.'),
            ('steps', 'Step by step', 'First contact to what happens next. Short for a simple place.'),
            ('bring', 'What to bring or expect', 'Documents, walk-in or appointment, waitlist. If unknown: the exact question to ask when calling.'),
            ('if-not-work', "What if this doesn't work?", 'Nobody answers, refused, waitlisted, sent somewhere else: who owns the next step. Verified routes only.')]


def slugify(n):
    return re.sub(r'-+', '-', re.sub(r'[^a-z0-9]+', '-', (n or '').lower().replace("'", '').replace('’', ''))).strip('-')[:70].strip('-')


def page(c, ids, data):
    M, specs, onpage, shelfpages, sit_of, stext, guides, helps, flags = data
    cards = [M[i] for i in ids if i in M and not M[i].get('pulled') and not M[i].get('merged_into')]
    if not cards:
        return None, f'{",".join(ids)}: not in the masters, pulled or merged. Skipped.'
    already = sorted({s for x in cards for s in onpage.get(x['id'], [])})
    if already:
        return None, (f'{",".join(ids)} ({cards[0].get("name")}): already on page {", ".join(c + "/" + s for s in already)}. '
                      'Upgrade that page and give the card its own line there. No second page.')
    x = cards[0]
    slug = slugify(x.get('name'))
    if slug in specs:
        slug = slugify(f'{x.get("name")} {x.get("town") or ""}')
    todo, box, locs, src = [], [], [], []
    for r in cards:
        street_ok = not r.get('hide_street')
        loc = {'name': r.get('name'), 'id': r['id']}
        if r.get('address') and street_ok: loc['address'] = r['address']
        elif r.get('town'): loc['address'] = r['town']
        if r.get('phone'): loc['phone'] = r['phone']
        if r.get('hours'): loc['hours'] = r['hours']
        locs.append(loc)
        for f in W.card_flags(r, flags.get(r['id'], [])):
            todo.append(f'{r["id"]}: {f}')
        site = r.get('website') or (r.get('source') if str(r.get('source') or '').startswith('http') and not W.REG.search(str(r.get('source'))) else '')
        if site and site not in [s['url'] for s in src]:
            src.append({'t': f'{r.get("name")}: official site', 'url': site, 'kind': 'org', 'checked': ''})
    if len(cards) == 1:
        if x.get('phone'): box.append(['Phone', x['phone']])
        if x.get('address') and not x.get('hide_street'): box.append(['Address', x['address']])
        elif x.get('town'): box.append(['Town', x['town']])
        if x.get('hours'): box.append(['Hours', x['hours']])
        if x.get('cost'): box.append(['Cost', x['cost']])
    missing = [w for w, k in (('hours', 'hours'), ('a phone number', 'phone')) if not any(r.get(k) for r in cards)]
    call = f'No {" or ".join(missing)} posted. Call or check its page before you go.' if missing else ''
    sits = []
    for r in cards:
        for sid in sit_of.get(r['id'], []):
            g = guides.get(sid)
            if g and g not in [s[0] for s in sits]: sits.append((g, stext.get(sid, '')))
    todo.insert(0, 'Open every source below yourself. Put the date you read it in "checked". A source you did not open comes off.')
    todo.append('Write the lead: what it is, what it does, who it serves, in one or two plain sentences, with [s1].')
    todo += [f'Write section "{h}": {hint}' for _, h, hint in SECTIONS]
    if len(cards) > 1:
        todo.append('Each location below is one card. Say in its line how it differs from the others (what it does, who it serves).')
    if sits:
        todo.append('Situation guides this page will show on its own (nothing to type): ' + '; '.join(f'/{g}' for g, _ in sits[:8]))
    else:
        todo.append('No situation is attached to these cards. Name the real-life situations this answers in your log so they can be attached.')
    h = [f'{k}: {v}' for r in cards for k, v in list((helps.get(r['id']) or {}).items())[:3]]
    if h:
        todo.append('Saved research, unverified, a lead only: ' + ' | '.join(h))
    spec = {'_todo': todo, 'name': x.get('name'), 'slug': slug, 'county': c.title(), 'area': x.get('lane') or x.get('category') or '',
            'checked': (lambda d: f'{d:%b} {d.day}, {d.year}')(datetime.date.today()), 'listing_ids': [r['id'] for r in cards],
            'lead': '', 'infobox': box, 'sections': [{'id': i, 'h': hh, 'items': []} for i, hh, _ in SECTIONS],
            'locations': locs, 'call_ahead': call, 'sources': src}
    return spec, None


if __name__ == '__main__':
    if len(sys.argv) < 4:
        sys.exit(__doc__)
    c, out = sys.argv[1], sys.argv[2]
    data = W.county(c)
    if sys.argv[3] == '--queue':
        a, b = int(sys.argv[5]), int(sys.argv[6])
        groups = [[r['listing_id']] for r in csv.DictReader(open(sys.argv[4], encoding='utf-8')) if a <= int(r['#']) <= b and r['county'] == c]
    else:
        groups = [g.split(',') for g in sys.argv[3:]]
    os.makedirs(out, exist_ok=True)
    notes, n = [], 0
    for ids in groups:
        spec, why = page(c, ids, data)
        if why:
            notes.append(why); continue
        json.dump(spec, open(os.path.join(out, spec['slug'] + '.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
        n += 1
    open(os.path.join(out, '_PREFILL.md'), 'w', encoding='utf-8').write(
        f'# Pre-fill: {n} pages started, {len(notes)} skipped\n\n' + '\n'.join(f'- {x}' for x in notes) + '\n')
    print('pages started', n, 'skipped', len(notes), '->', out)
