#!/usr/bin/env python3
"""make_r88.py <in> <out> <brhtel88.js>
Call links in the remaining places dial the FIRST real phone number in the text (Maxine MX-091/MX-095 follow-up; SQ-M5 fixed
topic pages, Places, Find My Situation). Before: the link was built by deleting every non-digit, so "607-771-8888 opt3" dialed
60777188883 and "607-778-1100 / 607-778-3885" dialed 20 digits. Text shown on screen is unchanged. If no 10-digit number is
found (211, 988 ...), the old behaviour is kept. Works on .js files and on inline scripts in .html. Idempotent."""
import sys, re
src, out, hp = sys.argv[1:4]
with open(src, encoding='utf-8') as fh: s = fh.read()
with open(hp, encoding='utf-8') as fh: HELP = fh.read().strip()
EXPR = r"(String\([^()\n]*\)|[A-Za-z_$][\w$.]*)"
PAT = re.compile(EXPR + r"\.replace\(/\[\^(?:\\d\+|\+\\d|0-9\+)\]/g,\s*(?:''|\"\")\)")
def fix(code):
    n = 0; outp = []; last = 0
    for m in PAT.finditer(code):
        t = code.rfind('tel:', 0, m.start())
        if t < 0 or m.start() - t > 60: continue
        outp.append(code[last:m.start()]); outp.append('brhTel(' + m.group(1) + ')'); last = m.end(); n += 1
    outp.append(code[last:]); return ''.join(outp), n
if 'r88: dial the first real number' in s: res = s; total = 0
elif src.endswith('.js'):
    body, total = fix(s)
    if total:
        m = re.match(r"(\s*(?:/\*.*?\*/\s*|//[^\n]*\n\s*)*)(['\"]use strict['\"];?)?", body, re.S)
        cut = m.end(); res = body[:cut] + ('\n' if m.group(2) else '') + HELP + '\n' + body[cut:]
    else: res = body
else:
    total = 0; parts = re.split(r'(<script\b[^>]*>)(.*?)(</script>)', s, flags=re.S); res = ''
    i = 0
    while i < len(parts):
        if i + 3 < len(parts) + 0 and i % 4 == 1:
            open_tag, code, close = parts[i], parts[i+1], parts[i+2]
            if 'src=' not in open_tag and 'application/json' not in open_tag and 'application/ld+json' not in open_tag:
                code2, n = fix(code)
                if n: total += n; code2 = HELP + '\n' + code2
                code = code2
            res += open_tag + code + close; i += 3
        else: res += parts[i]; i += 1
print('%s: %d call link(s) fixed' % (src, total))
with open(out, 'w', encoding='utf-8') as fh: fh.write(res)
