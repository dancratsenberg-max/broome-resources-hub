#!/usr/bin/env python3
"""Find the town for street addresses that have none (Annabelle's pile 2).
- With a ZIP: U.S. Census geocoder (keyless), batch.
- Street only: OpenStreetMap Nominatim, restricted to the listing's county, 1 request/second (their usage policy).
Output: town + county the geocoder returned; caller keeps a result only if the county matches the listing's county."""
import csv, io, json, sys, time, urllib.parse, urllib.request
jobs = json.load(open(sys.argv[1])); out = {}
UA = 'ResourceHubChecker/1.0 (+https://resourcehubs.org)'
z = [j for j in jobs if j['zip']]
if z:
    buf = io.StringIO(); w = csv.writer(buf)
    for j in z: w.writerow([j['id'], j['street'], '', 'NY', j['zip']])
    body = ('--X\r\nContent-Disposition: form-data; name="benchmark"\r\n\r\nPublic_AR_Current\r\n--X\r\nContent-Disposition: form-data; name="vintage"\r\n\r\nCurrent_Current\r\n'
            '--X\r\nContent-Disposition: form-data; name="addressFile"; filename="a.csv"\r\nContent-Type: text/csv\r\n\r\n' + buf.getvalue() + '\r\n--X--\r\n').encode()
    req = urllib.request.Request('https://geocoding.geo.census.gov/geocoder/geographies/addressbatch', data=body, headers={'Content-Type': 'multipart/form-data; boundary=X', 'User-Agent': UA})
    try:
        for row in csv.reader(io.StringIO(urllib.request.urlopen(req, timeout=600).read().decode())):
            if len(row) > 4 and row[2] == 'Match':
                parts = [p.strip() for p in row[4].split(',')]
                out[row[0]] = {'town': parts[1].title() if len(parts) > 1 else '', 'county_fips': row[9] if len(row) > 9 else '', 'src': 'U.S. Census geocoder'}
    except Exception as e: print('census error', e)
for j in jobs:
    if j['id'] in out: continue
    q = urllib.parse.urlencode({'street': j['street'], 'county': j['county_name'], 'state': 'New York', 'country': 'USA', 'format': 'jsonv2', 'addressdetails': 1, 'limit': 1})
    try:
        r = json.load(urllib.request.urlopen(urllib.request.Request('https://nominatim.openstreetmap.org/search?' + q, headers={'User-Agent': UA}), timeout=30))
        if r:
            a = r[0].get('address', {})
            out[j['id']] = {'town': a.get('village') or a.get('town') or a.get('city') or a.get('hamlet') or a.get('suburb') or '', 'county': a.get('county', ''), 'src': 'OpenStreetMap'}
    except Exception as e: pass
    time.sleep(1.1)
json.dump(out, open(sys.argv[2], 'w'))
print(json.dumps({'jobs': len(jobs), 'found': len(out)}))
