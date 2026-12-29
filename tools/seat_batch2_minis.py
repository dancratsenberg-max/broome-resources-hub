"""Seat Scott's Batch 2 mini apps (44, QA PASS, fence CLEAR, Dec 24) at /apps/mini/ on every county and list them on /apps/.
Sarge, Dec 29, 2026. Re-runnable: python3 tools/seat_batch2_minis.py <folder with the 44 html + batch2-placement-map.json>"""
import json, os, re, sys, html
SRC = sys.argv[1]
pm = [p for p in json.load(open(os.path.join(SRC, 'batch2-placement-map.json')))['placements'] if p['source'] == 'Batch 2 Built']
BACK = '<p style="max-width:760px;margin:0 auto 10px"><a href="/apps/" style="color:#1d4ed8;font-weight:600">&lsaquo; All tools</a> &middot; <a href="/index.html" style="color:#1d4ed8">Home</a></p>\n'
MARK = '<!-- batch2-minis -->'
def nice(slug): return slug.replace('-and-', ' & ').replace('-', ' ').title().replace(' & ', ' &amp; ')
cards = {}
for c in ('broome', 'tioga', 'jefferson'):
    d = os.path.join('sites', c, 'apps', 'mini'); os.makedirs(d, exist_ok=True)
    for p in pm:
        s = open(os.path.join(SRC, 'batch2-built', p['filename'])).read()
        assert not re.search(r'741\W?741|838\W?255|Veterans Crisis|(?<!\d)988(?!\d)', s), p['filename']
        s = s.replace("sourceApp: 'Batch 2 Mini Apps'", "sourceApp: 'Hub tools'")
        s = re.sub(r'(<body[^>]*>\s*)', lambda m: m.group(1) + BACK, s, 1)
        open(os.path.join(d, p['filename']), 'w').write(s)
        sub = re.search(r'<p class="sub">(.*?)</p>', s, re.S) or re.search(r'<h1[^>]*>.*?</h1>\s*<p[^>]*>(.*?)</p>', s, re.S)
        desc = re.sub(r'<[^>]+>', '', sub.group(1)).strip() if sub else ''
        cards.setdefault(p['category_slug'], {})[p['filename']] = (html.unescape(re.sub(r'<[^>]+>', '', p['title'])), desc)
    idx = os.path.join('sites', c, 'apps', 'index.html'); t = open(idx).read()
    t = re.sub(re.escape(MARK) + r'.*?' + re.escape(MARK), '', t, flags=re.S)
    block = MARK + '\n<h2>More tools, by topic</h2>\n<p>Checklists, calculators and planners. What you type stays on your device.</p>\n'
    for cat in sorted(cards):
        block += f'<h3>{nice(cat)}</h3><div class="grid">\n' + ''.join(
            f'<a href="mini/{fn}"><b>{html.escape(ti)}</b><span>{html.escape(de)}</span></a>\n' for fn, (ti, de) in sorted(cards[cat].items(), key=lambda x: x[1][0])) + '</div>\n'
    block += MARK + '\n'
    t = t.replace('</main>', block + '</main>', 1); open(idx, 'w').write(t)
    print(c, len(pm), 'seated;', len(cards), 'topics')
