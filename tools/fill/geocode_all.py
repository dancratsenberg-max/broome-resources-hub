#!/usr/bin/env python3
"""Coordinates for every listing with a street address (U.S. Census batch geocoder, keyless, public).
Used only to compute honest 'Nearby' lists on place pages. Reads masters/*.json, writes OUT json {id: [lat, lon, match]}.
Usage: geocode_all.py OUT"""
import csv, io, json, re, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
UA = 'ResourceHubChecker/1.0 (+https://resourcehubs.org)'
rows = []
for c in ['broome', 'tioga', 'jefferson']:
    for r in json.load(open(f'masters/{c}.json', encoding='utf-8')):
        if r.get('pulled'): continue
        a = (r.get('address') or '').split(';')[0].strip()
        if not re.match(r'^\d+[A-Za-z]?\s+\S', a): continue
        z = re.search(r'\b(1[34]\d{3})\b', a); zp = z.group(1) if z else ''
        street = re.split(r',', a)[0].strip()
        town = r.get('town') or (a.split(',')[1].strip() if a.count(',') >= 1 else '')
        rows.append([r['id'], street[:100], town[:40], 'NY', zp])
print('addresses', len(rows), flush=True)
def batch(chunk):
    buf = io.StringIO(); csv.writer(buf).writerows(chunk)
    body = ('--X\r\nContent-Disposition: form-data; name="benchmark"\r\n\r\nPublic_AR_Current\r\n'
            '--X\r\nContent-Disposition: form-data; name="addressFile"; filename="a.csv"\r\nContent-Type: text/csv\r\n\r\n' + buf.getvalue() + '\r\n--X--\r\n').encode()
    for i in range(3):
        try:
            req = urllib.request.Request('https://geocoding.geo.census.gov/geocoder/locations/addressbatch', data=body, headers={'Content-Type': 'multipart/form-data; boundary=X', 'User-Agent': UA})
            return urllib.request.urlopen(req, timeout=1200).read().decode()
        except Exception as e:
            print('retry', i, repr(e)[:200], flush=True); time.sleep(20)
    return ''
out = {}
chunks = [rows[i:i + 2500] for i in range(0, len(rows), 2500)]
with ThreadPoolExecutor(4) as ex:
    for txt in ex.map(batch, chunks):
        for row in csv.reader(io.StringIO(txt)):
            if len(row) > 5 and row[2] == 'Match' and ',' in row[5]:
                lon, lat = row[5].split(',')
                out[row[0]] = [round(float(lat), 5), round(float(lon), 5), row[3]]
        print('so far', len(out), flush=True)
json.dump(out, open(sys.argv[1], 'w'))
print('matched', len(out))
