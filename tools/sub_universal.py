#!/usr/bin/env python3
"""Universal subfolder page (Sarge, Dec 16, 2026; Dan: "use the Everyday Essentials page as the starting point").

Every /sub/ shelf page still carried the old pre-glass header: a second banner with its own Home and Support
buttons, old fonts, its own search bar and weather strip, and a toolbar of folded menus. This swaps all of that
for the same top every other page uses (the BRH shell from the county's topic pages), adds an Everyday
Essentials style title band (breadcrumb, big title, listing counts, a find-in-this-folder box), and restyles the
three columns as glass panels. The listing cards, the left folder list, the refine filters, the right tools panel
and every script that works on the cards are kept exactly as they were.

Idempotent: a converted page carries data-universal="1" and is skipped. Run after any desk rebuild of /sub/.
Usage: python3 tools/sub_universal.py [broome tioga jefferson]"""
import glob, html, re, sys

MARK = 'data-universal="1"'

def shell_parts(c):
    t = open(f'sites/{c}/topics/everyday-essentials.html', encoding='utf-8').read()
    a = t.index('<!-- BRH SHELL TOP'); b = t.index('<!-- /BRH SHELL TOP -->') + len('<!-- /BRH SHELL TOP -->')
    top = t[a:b]
    fa = t.index('<!-- BRH SHELL BOTTOM'); fb = t.index('</footer>', fa) + len('</footer>')
    foot = t[fa:fb] + '\n<button type="button" class="brhg-pill sh-top" id="sh-top" aria-label="Back to top">↑ Top</button>'
    return top, foot

HEAD_ADD = ('<link rel="stylesheet" href="../assets/hub-glass.css">\n<link rel="stylesheet" href="../assets/shell.css">\n'
            '<link rel="stylesheet" href="/assets/sub-universal.css">\n')

def convert(p, top, foot):
    h = open(p, encoding='utf-8').read()
    if MARK in h:
        # Dec 27 (Sarge): counts were frozen at first conversion; refresh them on every run
        cards = len(re.findall(r'<details class="lrow"', h))
        timed = len(re.findall(r'<details class="lrow"[^>]*data-schedule="\[\{', h))
        stats = (f'<div class="su-stats"><span><b>{cards}</b> listings</span>' +
                 (f'<span><b>{timed}</b> with known hours</span>' if timed else '') + '</div>')
        h2 = re.sub(r'<div class="su-stats">.*?</div>', stats, h, count=1, flags=re.S)
        if h2 != h:
            open(p, 'w', encoding='utf-8').write(h2); return 'recount'
        return 'skip'
    hs = h.find('<header class="compact'); ms = h.find('<main class="brh5-workspace"')
    if hs < 0 or ms < 0 or hs > ms: return 'no-landmarks'
    old = h[hs:ms]
    apps = re.search(r'<!--otis-apps-->.*?<!--/otis-apps-->', old, re.S)
    apps = apps.group(0) if apps else ''
    # title + crumbs come out of the old heading inside <main>
    hm = re.search(r'<div class="brh5-heading">(.*?)<h1>(.*?)</h1>\s*</div>', h[ms:ms + 4000], re.S)
    crumbs, title = ('', '')
    if hm:
        crumbs, title = hm.group(1), hm.group(2)
    cards = len(re.findall(r'<details class="lrow"', h))
    timed = len(re.findall(r'<details class="lrow"[^>]*data-schedule="\[\{', h))
    tplain = re.sub(r'<[^>]+>', '', title).strip()
    band = (f'<section class="su-band wrap" aria-label="{html.escape(html.unescape(tplain))}">{crumbs}'
            f'<div class="su-head"><h1>{title}</h1><div class="su-stats"><span><b>{cards}</b> listings</span>'
            (f'<span><b>{timed}</b> with known hours</span>' if timed else '')+'</div></div>'
            f'<form class="su-find" role="search" onsubmit="return false"><input class="brhg-input" type="search" id="su-q" '
            f'placeholder="Find in {html.escape(html.unescape(tplain))}" aria-label="Find in this folder" autocomplete="off">'
            f'<a class="brhg-pill brhg-pill--gold" href="/ask/">✨ Ask</a></form><p class="su-count" id="su-count" aria-live="polite"></p></section>\n')
    h = h[:hs] + top + '\n' + band + h[ms:]
    # old heading inside main is now in the band
    if hm:
        s = h.find('<main class="brh5-workspace"')
        h = h[:s] + h[s:s + 6000].replace(hm.group(0), '', 1) + h[s + 6000:]
    # the shelf's own mini-apps move to the top of the right tools panel
    if apps:
        h = re.sub(r'(<aside class="brh5-panel brh5-right"[^>]*>)', r'\1<div class="su-apps">' + apps.replace('\\', r'\\') + '</div>', h, count=1)
    # body: glass backdrop + page marker
    h = re.sub(r'<body([^>]*)>', lambda m: '<body' + (m.group(1).replace('class="', 'class="brhg-backdrop ', 1) if 'class="' in m.group(1)
               else m.group(1) + ' class="brhg-backdrop"') + f' data-page="sub" {MARK}>', h, count=1)
    h = h.replace('</head>', HEAD_ADD + '</head>', 1)
    tail = foot + '\n<script src="../assets/shell.js" defer></script>\n<script src="/assets/sub-universal.js" defer></script>\n'
    if '../assets/shell.js' in h: tail = tail.replace('<script src="../assets/shell.js" defer></script>\n', '')
    h = h.replace('</body>', tail + '</body>', 1)
    open(p, 'w', encoding='utf-8').write(h)
    return 'ok'

if __name__ == '__main__':
    for c in sys.argv[1:] or ['broome', 'tioga', 'jefferson']:
        top, foot = shell_parts(c)
        out = {}
        for p in sorted(glob.glob(f'sites/{c}/sub/*.html')):
            r = convert(p, top, foot); out[r] = out.get(r, 0) + 1
        print(c, out)
