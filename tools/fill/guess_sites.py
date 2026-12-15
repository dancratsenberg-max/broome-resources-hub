#!/usr/bin/env python3
"""Free lane for listings with no website: try a few likely domains built from the org's own name and keep a site
only when the page itself carries the listing's phone number or street address (verified match).
Polite: one GET per candidate, honest User-Agent, no retries against blocks, nothing that gets around bot protection.
Usage: guess_sites.py hunt_guess.json OUT.json"""
import asyncio, json, re, sys, aiohttp
UA = 'ResourceHubChecker/1.0 (+https://resourcehubs.org; checks public listings for a free community resource directory)'
J = json.load(open(sys.argv[1]))
PARK = re.compile(r'domain (is )?for sale|buy this domain|parked free|godaddy|sedo|hugedomains|this domain may be for sale|dan\.com', re.I)
def txt(h): return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', re.sub(r'(?is)<(script|style)[^>]*>.*?</\1>', ' ', h)))
async def one(s, j, sem):
    res = {'id': j['id'], 'county': j['county'], 'tried': [], 'hit': None}
    for d in j['cands']:
        for u in (f'https://{d}/', f'https://www.{d}/'):
            async with sem:
                try:
                    async with s.get(u, timeout=aiohttp.ClientTimeout(total=15), allow_redirects=True, ssl=False) as r:
                        st = r.status; h = (await r.text(errors='ignore'))[:400000] if st == 200 else ''
                except Exception as e:
                    st = type(e).__name__; h = ''
            res['tried'].append([u, st])
            if not h: continue
            t = txt(h); digits = re.sub(r'\D', '', t)
            if PARK.search(t[:5000]): break
            ev = []
            if j['phone'] and j['phone'] in digits: ev.append('phone')
            if j['num'] and j['street'] and re.search(r'\b' + re.escape(j['num']) + r'\s+' + re.escape(j['street']), t, re.I): ev.append('address')
            if ev:
                res['hit'] = {'url': str(r.url), 'evidence': ev, 'title': re.search(r'(?is)<title>(.*?)</title>', h).group(1).strip()[:150] if re.search(r'(?is)<title>(.*?)</title>', h) else ''}
                return res
            break
    return res
async def main():
    sem = asyncio.Semaphore(40)
    async with aiohttp.ClientSession(headers={'User-Agent': UA}) as s:
        out = await asyncio.gather(*[one(s, j, sem) for j in J])
    json.dump(out, open(sys.argv[2], 'w'))
    print('listings', len(out), 'verified hits', sum(1 for o in out if o['hit']))
asyncio.run(main())
