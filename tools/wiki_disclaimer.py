#!/usr/bin/env python3
"""Disclaimer on every wiki page (Sarge, Dec 24, 2026; Dan's standing rule).
1. Writes sites/<county>/disclaimer.html (built from that county's terms page shell).
2. Adds one standard line, linking to it, to every wiki-type page: organization pages (org/), situation
   guides (situations/guide/), how-to guides (guides/), answers (answers/), health topics, program pages
   and Plan Your Day. Idempotent: pages that already carry the line are left alone.
Builders call this at the end of a build (publish_orgs.py and build_plan.py do). Run: python3 tools/wiki_disclaimer.py [county|all]
"""
import glob, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAMES = {'broome': 'Broome', 'tioga': 'Tioga', 'jefferson': 'Jefferson'}
MARK = 'data-hub-disclaimer'
DIRS = ['mini', 'org', 'finders', 'quick-checks', 'situation', 'situations/guide', 'guides', 'answers', 'health-topics', 'programs', 'plan-your-day', 'topics']

def line(c):
    return (f'<p class="hub-disclaimer" {MARK} style="margin:28px auto 8px;max-width:1100px;padding:10px 14px;border-radius:10px;'
            f'background:#fffaf0;color:#14213d;border:1px solid #b8860b;font-size:.95rem">'
            f'We check every place against its own website or official source, but places change and we make mistakes. '
            f'<strong>Call ahead before you go.</strong> <a href="/disclaimer.html" style="color:#14406e">Read our disclaimer</a> · '
            f'<a href="mailto:{c}@resourcehubs.org" style="color:#14406e">Tell us if something is wrong</a></p>')

def disclaimer_page(c):
    t = open(f'{ROOT}/sites/{c}/terms.html', encoding='utf-8').read()
    i, j = t.find('<main'), t.find('</main>')
    m = re.match(r'<main[^>]*>', t[i:]).group(0)
    body = f'''{m}
 <p class="crumb"><a href="./index.html">Home</a> › Disclaimer</p>
 <h1 class="brhg-h">Disclaimer</h1>
 <h2>What the Hub is</h2>
 <p>The {NAMES[c]} Resources Hub is a free guide to places, programs and services in and around {NAMES[c]} County, NY. We point you to help. We don't run the services, and we aren't part of any agency, program or business listed here.</p>
 <h2>How we check</h2>
 <p>We check each listing against the organization's own website or another official source, such as a government page, and we note the date we checked. When we can't confirm something, like hours or who qualifies, we say "call ahead" instead of guessing.</p>
 <h2>Things change, and we make mistakes</h2>
 <p>Phone numbers, hours, addresses, rules and costs change, sometimes without notice. Information here can be out of date or wrong. <strong>Always call ahead before you go</strong>, and follow what the provider tells you.</p>
 <h2>When sources disagree</h2>
 <p>Sometimes a place's website, its Facebook page, a flyer and a calendar listing give different dates, times or phone numbers. We go with the organization's own current source, and when two sources still disagree we tell you to call ahead, or list both. The provider's word on the day is what counts.</p>
 <h2>Events and dates</h2>
 <p>Event dates, times and places can change or be canceled after we list them. Check with the organizer before you go.</p>
 <h2>Not professional advice</h2>
 <p>Nothing on the Hub is legal, medical, financial or mental health advice. For a decision that matters, talk to the provider or a qualified professional.</p>
 <h2>Other websites</h2>
 <p>Links to other sites are there to help you. We don't control those sites and aren't responsible for what they say or do.</p>
 <h2>See something wrong?</h2>
 <p>Tell us at <a href="mailto:{c}@resourcehubs.org">{c}@resourcehubs.org</a> or use <a href="/tools/contact.html">Contact &amp; corrections</a>. A real person reads it, and we fix or take down what's wrong.</p>
 <p>See also: <a href="/terms.html">Copyright and terms of use</a> · <a href="/privacy.html">Privacy</a></p>
'''
    out = t[:i] + body + t[j:]
    out = re.sub(r'<title>.*?</title>', f'<title>Disclaimer · {NAMES[c]} Resources Hub</title>', out, count=1, flags=re.S)
    out = re.sub(r'<link rel="canonical"[^>]*>', f'<link rel="canonical" href="https://{c}.resourcehubs.org/disclaimer.html">', out, count=1)
    open(f'{ROOT}/sites/{c}/disclaimer.html', 'w', encoding='utf-8').write(out)

def stamp(c):
    L = line(c); n = 0
    for d in DIRS:
        for f in glob.glob(f'{ROOT}/sites/{c}/{d}/**/*.html', recursive=True) + ([f'{ROOT}/sites/{c}/place-view.html'] if d == 'org' else []):
            s = open(f, encoding='utf-8').read()
            if MARK in s or ('/disclaimer.html' in s and 'Read our disclaimer' in s): continue
            if '</main>' in s: s = s.replace('</main>', L + '</main>', 1)
            elif '</body>' in s: s = s.replace('</body>', L + '</body>', 1)
            else: continue
            open(f, 'w', encoding='utf-8').write(s); n += 1
    return n

if __name__ == '__main__':
    for c in (NAMES if sys.argv[1:] in ([], ['all']) else sys.argv[1:]):
        disclaimer_page(c)
        print(c, 'pages stamped:', stamp(c))


QE = '<script defer src="/assets/quick-exit.js"></script>'
def quick_exit(c):
    """Dec 24 (Tally ALL-25): Quick Exit on every guide, org, health topic, answers and Plan Your Day page."""
    n = 0
    for d in ['mini', 'finders', 'quick-checks', 'who-do-i-call', 'org', 'situations', 'guides', 'answers', 'health-topics', 'programs', 'plan-your-day', 'topics', 'warm']:
        for f in glob.glob(f'{ROOT}/sites/{c}/{d}/**/*.html', recursive=True) + ([f'{ROOT}/sites/{c}/place-view.html'] if d == 'org' else []):
            s = open(f, encoding='utf-8').read()
            if 'quick-exit.js' in s or 'id="brh-quick-exit"' in s or '</body>' not in s: continue
            s = s.replace('</body>', QE + '</body>', 1); open(f, 'w', encoding='utf-8').write(s); n += 1
    print(c, 'quick exit added:', n)
