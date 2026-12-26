"""D1 feature pages (Deeds ruling D1-003..012): one page per feature in each county, gathering the shelves
(sub pages) and topic pages that already exist and match. No new facts: links to verified pages only.
Crisis-lane shelves are skipped (they live on the Safety & Crisis page). Usage: python3 tools/feature_pages.py all"""
import glob, os, re, sys, html as H
NAMES = {'broome': 'Broome', 'tioga': 'Tioga', 'jefferson': 'Jefferson'}
FEATURES = [
 ('free-and-low-cost', 'Free & low-cost help', 'Places and programs that cost nothing or very little.', r'free|low[- ]cost|sliding|pantr|clothing closet|community fridge|thrift|discount'),
 ('community-hubs', 'Community hubs', 'Libraries, community centers and other places where you can walk in, get online, warm up and find help.', r'librar|community cent|senior cent|youth cent|drop-in|public computer|wifi|wi-fi'),
 ('donations-and-giving', 'Donations & giving back', 'Where to donate items, food, blood or time.', r'donat|volunteer|blood|giving|drop-off'),
 ('free-classes', 'Free classes', 'Free and low-cost classes: GED, English, computers, money, cooking, parenting and more.', r'class|ged|esl|english|literacy|adult ed|continuing ed|workshop|training'),
 ('discounts-and-vouchers', 'Discounts & vouchers', 'Programs that lower what you pay: discounts, vouchers and reduced fares.', r'voucher|discount|reduced|coupon|rebate|lifeline|fare'),
 ('accessible-and-adaptive', 'Accessible & adaptive', 'Help and places for people with disabilities: equipment, accessible rec, independent living.', r'disabilit|accessib|adaptive|equipment loan|independent living|deaf|hearing aid|hearing loss|blind|low vision|wheelchair'),
 ('support-groups', 'Support groups', 'Groups where people meet with others going through the same thing.', r'support group|peer support|caregiver support|grief|parent support|alumni'),
 ('youth-activities', 'Youth activities', 'Things for kids and teens to do: programs, sports, camps and clubs.', r'youth|teen|kids|camp|after.?school|scout|4-h|boys.{0,8}girls|sports league'),
 ('transportation-accessible', 'Accessible transportation', 'Rides for seniors and people with disabilities, paratransit and medical rides.', r'paratransit|medical (ride|transport)|senior (ride|transport)|accessible (ride|transport)|dial-a-ride|medicaid (ride|transport)|transportation'),
]
SKIP = r'television|personal training|dog training|campground|youth mental health|al-anon|crisis|suicide|hotline|domestic|violence|abuse|shelter|overdose|naloxone|harm reduction|safety-and-crisis'
def title(p):
    t = open(p, encoding='utf-8', errors='ignore').read(); m = re.search(r'<h1[^>]*>(.*?)</h1>', t, re.S)
    return H.unescape(re.sub(r'\s+', ' ', re.sub('<[^>]+>', '', m.group(1))).strip()) if m else None
def build(c):
    CN = NAMES[c]; out = f'sites/{c}/features'; os.makedirs(out, exist_ok=True)
    pages = [(p, title(p)) for p in sorted(glob.glob(f'sites/{c}/sub/*.html')) + sorted(glob.glob(f'sites/{c}/topics/*.html'))]
    pages = [(p, t) for p, t in pages if t]; idx = []
    for slug, name, lead, rx in FEATURES:
        hits = [(p, t) for p, t in pages if re.search(rx, t, re.I) and not re.search(SKIP, t + os.path.basename(p), re.I) and 'not yet sorted' not in t.lower()]
        hits=[(p,t) for p,t in hits if '/sub/' not in p or re.search(r'/place/[A-Za-z]', open(p,encoding='utf-8',errors='ignore').read())]
        seen=set(); hits=[(p,t) for p,t in hits if not (t.lower() in seen or seen.add(t.lower()))]
        if not hits: continue
        li = ''.join(f'<li><a href="/{os.path.relpath(p, f"sites/{c}")}">{H.escape(t)}</a></li>' for p, t in hits[:80])
        open(f'{out}/{slug}.html', 'w', encoding='utf-8').write(f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{H.escape(name)} · {CN} County Resources Hub</title><link rel="stylesheet" href="/assets/guide-hub.css?v=20261217af"></head><body><nav class="hubbar" aria-label="Site"><a class="home" href="/index.html">{CN} Resources Hub</a><a href="/features/index.html">Features</a><a href="/search.html">Search</a></nav><main style="max-width:820px;margin:0 auto;padding:18px"><h1>{H.escape(name)}</h1><p class="lead">{H.escape(lead)} These are the Hub\'s {CN} County pages for it.</p><ul>{li}</ul><p>Not finding it? Try <a href="/search.html">search</a> or call <a href="tel:211">2-1-1</a>.</p></main></body></html>')
        idx.append((slug, name, len(hits)))
    open(f'{out}/index.html', 'w', encoding='utf-8').write(f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Features · {CN} County Resources Hub</title><link rel="stylesheet" href="/assets/guide-hub.css?v=20261217af"></head><body><nav class="hubbar" aria-label="Site"><a class="home" href="/index.html">{CN} Resources Hub</a></nav><main style="max-width:820px;margin:0 auto;padding:18px"><h1>Browse by feature</h1><ul>' + ''.join(f'<li><a href="/features/{s}.html">{H.escape(n)}</a></li>' for s, n, _ in idx) + '</ul></main></body></html>')
    return idx
if __name__ == '__main__':
    for c in (NAMES if sys.argv[1:] in ([], ['all']) else sys.argv[1:]): print(c, [(s, n) for s, _, n in build(c)])
