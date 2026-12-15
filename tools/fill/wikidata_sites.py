#!/usr/bin/env python3
"""Wikidata (public SPARQL): things located in Broome, Tioga or Jefferson County NY that list an official website (P856).
Usage: wikidata_sites.py OUT.json"""
import json, sys, urllib.parse, urllib.request
UA = 'ResourceHubChecker/1.0 (+https://resourcehubs.org)'
Q = '''SELECT ?item ?itemLabel ?site ?coord ?countyLabel WHERE {
  VALUES ?county { wd:Q115107 wd:Q115280 wd:Q115236 }
  ?item wdt:P131+ ?county . ?item wdt:P856 ?site . OPTIONAL { ?item wdt:P625 ?coord }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }'''
out = []
for name, qid in [('Broome', None)]:
    pass
# resolve county ids by label first (do not trust hard-coded ids)
LQ = '''SELECT ?c ?cLabel WHERE { VALUES ?l { "Broome County"@en "Tioga County"@en "Jefferson County"@en "Broome County, New York"@en "Tioga County, New York"@en "Jefferson County, New York"@en } ?c rdfs:label ?l ; wdt:P131 wd:Q1384 . SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }'''
def run(q):
    u = 'https://query.wikidata.org/sparql?' + urllib.parse.urlencode({'query': q, 'format': 'json'})
    return json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA, 'Accept': 'application/sparql-results+json'}), timeout=300).read())['results']['bindings']
cs = run(LQ); ids = ' '.join('wd:' + b['c']['value'].rsplit('/', 1)[1] for b in cs)
print('counties', [(b['cLabel']['value'], b['c']['value']) for b in cs])
import time
for cid in ids.split():
  for path in ('wdt:P131', 'wdt:P131/wdt:P131', 'wdt:P131/wdt:P131/wdt:P131'):
    q = Q.replace('VALUES ?county { wd:Q115107 wd:Q115280 wd:Q115236 }', 'VALUES ?county { ' + cid + ' }').replace('?item wdt:P131+ ?county', '?item ' + path + ' ?county')
    try: rows = run(q)
    except Exception as e: print('fail', cid, path, e); continue
    time.sleep(2)
    for b in rows:
        out.append({'qid': b['item']['value'].rsplit('/', 1)[1], 'name': b.get('itemLabel', {}).get('value'), 'website': b['site']['value'],
                  'coord': b.get('coord', {}).get('value'), 'county': b.get('countyLabel', {}).get('value')})
json.dump(out, open(sys.argv[1], 'w')); print('items', len(out))
