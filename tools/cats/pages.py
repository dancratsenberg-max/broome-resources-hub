"""Shared page builders for new categories and folders (Sarge, Dec 18, 2026)."""
import re, html
COUNTIES = ['broome', 'tioga', 'jefferson']
CNAME = {'broome': 'Broome', 'tioga': 'Tioga', 'jefferson': 'Jefferson'}
SITE = {'broome': 'Broome Resources Hub', 'tioga': 'Tioga Resources Hub', 'jefferson': 'Jefferson Resources Hub'}
e = lambda s: html.escape(str(s or ''), quote=True)

# ---------- page builders ----------
def topic_page(c, cat):
    tpl = open(f'sites/{c}/topics/housing-vouchers-and-application-help.html', encoding='utf-8').read()
    old_n = 'Housing Vouchers &amp; Application Help'; n = e(cat['name'])
    s = tpl.replace('housing-vouchers-and-application-help', cat['slug']).replace(old_n, n)
    s = s.replace(f'data-livepage="conn/{cat["slug"]}.html"', f'data-livepage="topics/{cat["slug"]}.html"')
    s = re.sub(r'<meta name="description" content="[^"]*">',
               f'<meta name="description" content="{e(cat["name"])}: {e(cat["blurb"])} Free local listings in {CNAME[c]} County, NY, from the {SITE[c]}.">', s, count=1)
    return s

def sub_page(c, cat, t, topics):
    tpl = open(f'sites/{c}/sub/legal-help-and-rights--reentry-rights.html', encoding='utf-8').read()
    lane, oldt = 'legal-help-and-rights', 'Reentry rights'
    i = tpl.find('<section class="brh5-content"'); j = tpl.find('</section>', i)
    body = tpl[i:j]
    body = re.sub(r'<details class="lrow".*?</details>', '', body, flags=re.S)
    body = re.sub(r'<div data-placed-cards>.*?<!--/placed-->', '', body, flags=re.S)
    body = re.sub(r'<div class="empty".*?</div>', '', body, flags=re.S)
    body += '<div class="empty">No listings here yet for this county. Check back, or use the search bar.</div>'
    s = tpl[:i] + body + tpl[j:]
    # own folder list
    a = s.find('<nav class="brh5-nav">'); b = s.find('</nav>', a) + 6
    nav = (f'<nav class="brh5-nav"><a class="brh5-back" href="../topics/{cat["slug"]}.html">All {e(cat["name"])}</a>' +
           ''.join(f'<a class="brh5-folder{" brh5-active" if x["slug"] == t["slug"] else ""}" href="../sub/{cat["slug"]}--{x["slug"]}.html">{e(x["label"])} </a>' for x in topics) +
           '</nav>')
    s = s[:a] + nav + s[b:]
    lane_n = 'Legal Help &amp; Rights'
    s = s.replace(f'../cat/{lane}.html', f'../topics/{cat["slug"]}.html').replace(f'/cat/{lane}.html', f'/topics/{cat["slug"]}.html')
    s = s.replace(f'{lane}--reentry-rights', f'{cat["slug"]}--{t["slug"]}')
    s = s.replace(lane_n, e(cat['name'])).replace(f'All Legal Help And Rights', f'All {e(cat["name"])}')
    s = s.replace(f'>{oldt}<', f'>{e(t["label"])}<').replace(f'{oldt} ·', f'{e(t["label"])} ·').replace(f'content="{oldt}:', f'content="{e(t["label"])}:')
    s = s.replace(f'aria-label="{oldt}"', f'aria-label="{e(t["label"])}"').replace(f'aria-label="{oldt} resources"', f'aria-label="{e(t["label"])} resources"')
    s = s.replace(f'Find in {oldt}', f'Find in {e(t["label"])}').replace(f'/ </span>{oldt}</div>', f'/ </span>{e(t["label"])}</div>')
    s = re.sub(r'<div class="su-stats">.*?</div>', '<div class="su-stats"></div>', s, count=1, flags=re.S)
    if t.get('note'):
        s = s.replace('<section class="brh5-content"', f'<p class="nc-note" style="margin:0 0 12px;padding:10px 12px;border-radius:10px;background:rgba(255,255,255,.08)">{e(t["note"])}</p><section class="brh5-content"', 1) if False else s
    return s

def homepage_tile(c, cat):
    p = f'sites/{c}/index.html'; s = open(p, encoding='utf-8').read()
    if f"['{cat['slug']}'," in s: return False
    g = cat['home_group']
    m = re.search(r"\{id:'" + g + r"',n:'[^']*',d:'[^']*',c:\[\n(.*?)\]\}", s, flags=re.S)
    if not m: return False
    if cat.get('replace_tile') and f"['{cat['replace_tile']}'," in m.group(1):
        new = re.sub(r"\['" + re.escape(cat['replace_tile']) + r"',[^\]]*\]", f"['{cat['slug']}','{cat['tile']}','Help & Community Services']", m.group(1), count=1)
    else:
        body = m.group(1).rstrip()
        new = body + f",['{cat['slug']}','{cat['tile']}','Help & Community Services']\n  " if not body.endswith(']]') else body
    s = s[:m.start(1)] + new + s[m.end(1):]
    open(p, 'w', encoding='utf-8').write(s); return True

