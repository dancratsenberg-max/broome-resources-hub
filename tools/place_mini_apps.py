"""Place Johnny's smoke-tested mini apps (staging/johnny/apps) on their topic pages (Sarge, Dec 26).
Each app is copied to /mini/<file>; the topic page gets one 'Quick tools' block linking them (idempotent marker).
Held (duplicates of live tools, per Sarge's overlap check): see HELD. Fenced apps were never staged."""
import glob, os, re, shutil, html, sys
HELD = {'all--employment-and-careers--resume-starter.html': 'duplicates live Build-a-Resume',
        'all--plan-your-day--outing-planner.html': 'duplicates live Trip Stitcher / My Day',
        'all--transportation-and-getting-around--bus-trip-start.html': 'duplicates live Plan my trip',
        'all--healthcare--first-appointment-prep.html': 'duplicates live Symptom & appointment prep pad',
        'all--dental-vision-and-hearing--appointment-question-card.html': 'duplicates live Symptom & appointment prep pad'}
def run(c):
    apps = {}
    for f in sorted(glob.glob('staging/johnny/apps/*.html')):
        b = os.path.basename(f)
        if b in HELD: continue
        m = re.match(r'all--(.+?)--(.+)\.html$', b)
        if not m: continue
        t = open(f, encoding='utf-8').read(); h = re.search(r'<h1[^>]*>(.*?)</h1>', t, re.S)
        apps.setdefault(m.group(1), []).append((b, re.sub('<[^>]+>', '', h.group(1)).strip() if h else m.group(2)))
    os.makedirs(f'sites/{c}/mini', exist_ok=True); placed = 0; orphan = []
    for topic, lst in apps.items():
        page = next((p for p in (f'sites/{c}/topics/{topic}.html', f'sites/{c}/{topic}/index.html', f'sites/{c}/cat/{topic}.html') if os.path.exists(p)), None)
        if not page: orphan += [b for b, _ in lst]; continue
        for b, _ in lst: shutil.copy(f'staging/johnny/apps/{b}', f'sites/{c}/mini/{b}')
        block = '<section class="mini-tools" data-mini-tools><h2>Quick tools</h2><p>Small helpers that work right on this page. Nothing you type is saved or sent.</p><ul>' + ''.join(f'<li><a href="/mini/{b}">{html.escape(t)}</a></li>' for b, t in lst) + '</ul></section>'
        s = open(page, encoding='utf-8').read()
        s = re.sub(r'<section class="mini-tools" data-mini-tools>.*?</section>', '', s, flags=re.S)
        s = s.replace('</main>', block + '</main>', 1) if '</main>' in s else s.replace('</body>', block + '</body>', 1)
        open(page, 'w', encoding='utf-8').write(s); placed += len(lst)
    return placed, orphan
if __name__ == '__main__':
    for c in ('broome', 'tioga', 'jefferson'): print(c, run(c))
