"""Create empty /sub/ shelf pages for new shelf slugs that cards now point at (Sarge Dec 26, D1 filing).
Copies an empty shelf page as the shell, swaps in the lane and sub names taken from a sibling page in the
same lane. The build then fills the cards. Usage: python3 tools/new_sub_shells.py <county> slug=Name ..."""
import glob, os, re, sys, html as H
def lane_of(c, lane_slug):
    for f in glob.glob(f'sites/{c}/sub/{lane_slug}--*.html'):
        m = re.search(r'<title>[^<·]*·\s*([^<·]+?)\s*·', open(f, encoding='utf-8', errors='ignore').read())
        if m: return H.unescape(m.group(1).strip())
def run(c, items):
    tpl_f = f'sites/{c}/sub/addiction-and-recovery--alumni-networks.html'
    tpl = open(tpl_f, encoding='utf-8').read(); made = []
    for slug, name in items:
        out = f'sites/{c}/sub/{slug}.html'
        if os.path.exists(out): continue
        lane_slug = slug.split('--')[0]; lane = lane_of(c, lane_slug)
        if not lane or not os.path.exists(f'sites/{c}/cat/{lane_slug}.html'): print('skip (no lane)', c, slug); continue
        s = re.sub(r'<a class="brh5-folder" href="\.\./sub/[^"]+">[^<]*</a>', '', tpl)
        s = s.replace('All Addiction And Recovery', 'All ' + H.escape(lane))
        s = s.replace('addiction-and-recovery--alumni-networks', slug).replace('Alumni networks', H.escape(name)).replace('alumni networks', H.escape(name.lower()))
        s = s.replace('Addiction &amp; Recovery', H.escape(lane)).replace('Addiction & Recovery', lane).replace('addiction-and-recovery', lane_slug)
        open(out, 'w', encoding='utf-8').write(s); made.append(slug)
    return made
if __name__ == '__main__':
    c = sys.argv[1]; items = [a.split('=', 1) for a in sys.argv[2:]]
    print(c, run(c, items))
