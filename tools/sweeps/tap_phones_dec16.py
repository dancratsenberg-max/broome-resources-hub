#!/usr/bin/env python3
"""Dec 16, 2026 (Sarge): idea C-6, tappable phone numbers on folder, category and topic pages.
Wraps 10-digit US phone numbers that sit in plain page text in <a href="tel:+1..."> so one tap dials on a phone.
Leaves alone: numbers already inside a link, numbers in <script>/<style>/<head>/<textarea>/<option>/<button>/<summary>,
tag attributes, and fax numbers (the word "fax" just before the number). 911/988/741741 are never touched (not 10 digits).
Idempotent: a wrapped number is inside a link, so a second run changes nothing.
Usage: python3 tools/sweeps/tap_phones_dec16.py [broome tioga jefferson] [--dry]"""
import glob, re, sys

PH = re.compile(r'(?<![\w/=.-])(?:1[-. ])?\(?([2-9]\d{2})\)?[-. ]?([2-9]\d{2})[-. ](\d{4})(?![\w-])')
TAG = re.compile(r'(<!--.*?-->|<[^>]+>)', re.S)
SKIP = {'a', 'script', 'style', 'head', 'textarea', 'option', 'button', 'summary', 'title', 'select'}

def link_text(txt):
    def rep(m):
        before = txt[max(0, m.start() - 14):m.start()].lower()
        if 'fax' in before: return m.group(0)
        a, b, c = m.groups()
        return f'<a class="tap-tel" href="tel:+1{a}{b}{c}">{m.group(0)}</a>'
    return PH.sub(rep, txt)

def fix(html):
    out, depth, n = [], {k: 0 for k in SKIP}, 0
    for part in TAG.split(html):
        if part.startswith('<'):
            m = re.match(r'<(/?)([a-zA-Z0-9]+)', part)
            if m and m.group(2).lower() in SKIP and not part.endswith('/>'):
                k = m.group(2).lower(); depth[k] = max(0, depth[k] + (-1 if m.group(1) else 1))
            out.append(part)
        elif part and not any(depth.values()):
            new = link_text(part); n += new.count('class="tap-tel"'); out.append(new)
        else:
            out.append(part)
    return ''.join(out), n

def main(c, dry):
    pages = total = 0
    for f in sorted(glob.glob(f'sites/{c}/**/*.html', recursive=True)):  # Dec 25 (Deeds ruling C-6): whole site, not just sub/cat/topics
        t = open(f, encoding='utf-8').read()
        new, n = fix(t)
        if new != t:
            pages += 1; total += n
            if not dry: open(f, 'w', encoding='utf-8').write(new)
    print({'county': c, 'pages': pages, 'numbers_linked': total})

if __name__ == '__main__':
    dry = '--dry' in sys.argv
    for c in [a for a in sys.argv[1:] if not a.startswith('--')] or ['broome', 'tioga', 'jefferson']: main(c, dry)
