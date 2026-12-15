#!/usr/bin/env python3
"""OpenStreetMap (Overpass API, public) points of interest in Broome, Tioga and Jefferson counties that carry a
website, phone or opening_hours tag. Used to find websites for listings that have none (matched later by name + distance).
Usage: osm_pull.py OUT.json"""
import json, sys, time, urllib.parse, urllib.request
UA = 'ResourceHubChecker/1.0 (+https://resourcehubs.org)'
Q = '''[out:json][timeout:600];
area["boundary"="administrative"]["admin_level"="6"]["name"~"^(Broome|Tioga|Jefferson) County$"]["is_in:state_code"!="PA"]->.c;
area.c["wikidata"~"^(Q115104|Q115306|Q115227)$"]->.a;
(nwr(area.a)["name"]["website"]; nwr(area.a)["name"]["contact:website"]; nwr(area.a)["name"]["phone"]; nwr(area.a)["name"]["opening_hours"];);
out center tags;'''
for ep in ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter']:
    try:
        req = urllib.request.Request(ep, data=urllib.parse.urlencode({'data': Q}).encode(), headers={'User-Agent': UA})
        d = json.loads(urllib.request.urlopen(req, timeout=900).read()); break
    except Exception as e:
        print('endpoint failed', ep, repr(e)[:200], flush=True); time.sleep(10); d = None
els = (d or {}).get('elements', [])
out = []
for e in els:
    t = e.get('tags', {}); c = e.get('center') or e
    out.append({'osm': f"{e['type']}/{e['id']}", 'name': t.get('name'), 'lat': c.get('lat'), 'lon': c.get('lon'),
                'website': t.get('website') or t.get('contact:website'), 'phone': t.get('phone') or t.get('contact:phone'),
                'hours': t.get('opening_hours'), 'kind': t.get('amenity') or t.get('shop') or t.get('office') or t.get('leisure') or t.get('craft') or t.get('healthcare') or t.get('tourism'),
                'street': f"{t.get('addr:housenumber','')} {t.get('addr:street','')}".strip(), 'city': t.get('addr:city')})
json.dump(out, open(sys.argv[1], 'w'))
print('elements', len(out), 'with website', sum(1 for x in out if x['website']))
