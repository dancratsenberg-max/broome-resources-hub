#!/usr/bin/env python3
"""United Way of Broome County volunteer site (Galaxy Digital) — JS-capable crawl for Frank.
Agency directory (all pages) + every agency detail page, needs (all pages) + every need detail page,
December 2026 calendar + event detail pages. Saves page text and links only. Polite: one page at a time."""
import asyncio, json, re, sys, time
from urllib.parse import urljoin
from playwright.async_api import async_playwright
BASE = 'https://www.uwbroomevolunteers.org'
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36 ResourceHubChecker'
out = {'crawled': time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime()), 'pages': {}, 'errors': {}}
async def grab(pg, url, wait=2500):
    try:
        await pg.goto(url, wait_until='networkidle', timeout=45000)
    except Exception:
        try: await pg.goto(url, wait_until='load', timeout=45000)
        except Exception as e: out['errors'][url] = str(e)[:200]; return None
    await pg.wait_for_timeout(wait)
    for sel in ['button:has-text("Accept")', 'button:has-text("I agree")', '#cookie-accept', '.cc-allow']:
        try:
            b = await pg.query_selector(sel)
            if b: await b.click(); await pg.wait_for_timeout(500)
        except Exception: pass
    txt = await pg.evaluate('document.body ? document.body.innerText : ""')
    links = await pg.evaluate('Array.from(document.querySelectorAll("a[href]")).map(a=>[a.href,(a.innerText||"").trim().slice(0,120)])')
    out['pages'][url] = {'final': pg.url, 'text': txt[:20000], 'links': links}
    return links
async def listing(pg, path, pat):
    found = {}
    for n in range(1, 8):
        for u in ([f'{BASE}{path}'] if n == 1 else [f'{BASE}{path}?page={n}', f'{BASE}{path}?p={n}']):
            links = await grab(pg, u)
            if not links: continue
            new = {h: t for h, t in links if re.search(pat, h) and h not in found}
            # also try clicking a "Load more"/next control on page 1
            if n == 1:
                for _ in range(6):
                    b = None
                    for sel in ['a:has-text("Load More")', 'button:has-text("Load More")', 'a:has-text("Next")', 'a[rel="next"]', 'li.next a']:
                        b = await pg.query_selector(sel)
                        if b: break
                    if not b: break
                    try:
                        await b.click(); await pg.wait_for_timeout(2500)
                        more = await pg.evaluate('Array.from(document.querySelectorAll("a[href]")).map(a=>[a.href,(a.innerText||"").trim().slice(0,120)])')
                        add = {h: t for h, t in more if re.search(pat, h) and h not in found and h not in new}
                        if not add: break
                        new.update(add); out['pages'][u + f'#more{_}'] = {'final': pg.url, 'text': (await pg.evaluate('document.body.innerText'))[:20000], 'links': more}
                    except Exception: break
            found.update(new)
            if new: break
    return found
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await (await b.new_context(user_agent=UA, viewport={'width': 1280, 'height': 1600})).new_page()
        agencies = await listing(pg, '/agency/', r'/agency/detail/\?agency_id=\d+')
        needs = await listing(pg, '/need/', r'/need/detail/\?need_id=\d+')
        events = {}
        for u in [f'{BASE}/calendar/', f'{BASE}/calendar/?date=2026-12-01', f'{BASE}/calendar/?month=12&year=2026', f'{BASE}/calendar?view=list']:
            links = await grab(pg, u) or []
            for h, t in links:
                if re.search(r'/(event|need)/detail/', h): events[h] = t
        for h in list(agencies) + list(needs) + [e for e in events if e not in needs]:
            await grab(pg, h, 1800)
            if re.search(r'/agency/detail/', h):  # agency pages list their needs
                for l, t in out['pages'].get(h, {}).get('links', []):
                    if re.search(r'/need/detail/\?need_id=\d+', l) and l not in needs and l not in out['pages']:
                        needs[l] = t; await grab(pg, l, 1500)
        out['counts'] = {'agency_links': len(agencies), 'need_links': len(needs), 'calendar_links': len(events), 'pages_saved': len(out['pages']), 'errors': len(out['errors'])}
        await b.close()
    json.dump(out, open(sys.argv[1], 'w'), ensure_ascii=False)
    print(json.dumps(out['counts']))
asyncio.run(main())
