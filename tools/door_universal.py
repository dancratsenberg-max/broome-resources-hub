#!/usr/bin/env python3
"""Dec 16, 2026 (Sarge): Find My Situation (/door/101-situations.html) gets the same top as every other page.
The page still had the old pre-glass header (second banner, two Support buttons, old serif fonts, a town/weather strip
and a folded Tools menu). This swaps that block for the BRH shell top from the county's Everyday Essentials page,
keeps the speak, translate and quick-exit scripts (the shell has the same element ids), drops the old weather script
(no weather strip in the shell), and adds the glass backdrop. Everything inside <main class="sit-main"> is kept.
The other /door/ pages are redirect stubs and are left alone. Idempotent (data-universal="1")."""
import re, sys
sys.path.insert(0, 'tools'); from sub_universal import shell_parts
MARK = 'data-universal="1"'
HEAD_ADD = ('<link rel="stylesheet" href="../assets/hub-glass.css">\n<link rel="stylesheet" href="../assets/shell.css">\n'
            '<link rel="stylesheet" href="/assets/door-universal.css?v=20261216g">\n')
def convert(p, top):
    h = open(p, encoding='utf-8').read()
    if MARK in h: return 'skip'
    hs = h.find('<header class="compact'); ms = h.find('<main class="sit-main"')
    if hs < 0 or ms < 0 or hs > ms: return 'no-landmarks'
    old = h[hs:ms]
    keep = [m.group(0) for m in re.finditer(r'<script\b[^>]*>.*?</script>', old, re.S) if "getElementById('wxrow')" not in m.group(0)]
    h = h[:hs] + top + '\n' + h[ms:]
    h = re.sub(r'<body([^>]*)>', lambda m: '<body' + (m.group(1).replace('class="', 'class="brhg-backdrop ', 1) if 'class="' in m.group(1)
               else m.group(1) + ' class="brhg-backdrop"') + f' data-page="situations" {MARK}>', h, count=1)
    h = h.replace('</head>', HEAD_ADD + '</head>', 1)
    tail = '\n'.join(keep) + '\n'
    if '../assets/shell.js' not in h and '/assets/shell.js' not in h: tail += '<script src="../assets/shell.js" defer></script>\n'
    h = h.replace('</body>', tail + '</body>', 1)
    open(p, 'w', encoding='utf-8').write(h); return 'ok'
if __name__ == '__main__':
    for c in sys.argv[1:] or ['broome', 'tioga', 'jefferson']:
        top, _ = shell_parts(c)
        p = f'sites/{c}/door/101-situations.html'
        if 'data-retired-101' in open(p, encoding='utf-8').read(): print(c, 'retired (Dec 28)'); continue
        print(c, convert(p, top))
