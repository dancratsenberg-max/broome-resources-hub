#!/usr/bin/env python3
"""Put the Hub's existing mini-apps on the shelf (sub/) pages they fit. Otis, Dec 15, 2026.

  python3 tools/apps/place_apps.py <county>      idempotent; rewrites only the marked block

Each matched sub page gets one "Mini-apps for this shelf" group at the front of its existing
workspace nav (nav.brh78-nav). Only apps that exist in that county's own tree are linked.
Rules live in PLACEMENT below: a shelf matches a rule by exact shelf slug or by lane prefix.
Re-running replaces the block, so changing a rule and re-running is the whole edit.
"""
import glob, os, re, sys

# rule key: 'lane--' (whole lane) or 'lane--sub' (one shelf)  ->  [app path under /apps/, label]
PLACEMENT = [
    (['housing--', 'legal-help-and-rights--tenant-rights', 'disability-and-accessibility--accessible-housing', 'seniors--senior-housing'],
     [('tools/tenant-rights-checklist.html', 'Tenant Rights Checklist'), ('tools/housing-application-tracker.html', 'Housing Application Tracker'), ('tools/move-in-money-calculator.html', 'Move-In Money Calculator')]),
    (['employment-and-careers--', 'disability-and-accessibility--supported-employment', 'legal-help-and-rights--worker-rights'],
     [('tools/job-application-tracker.html', 'Job Application Tracker'), ('tools/resume-builder-paste-nov26.html', 'Resume Builder')]),
    (['healthcare--', 'dental-vision-and-hearing--', 'medication-and-coverage--', 'pregnancy-and-new-parents--'],
     [('tools/symptom-appointment-prep-pad.html', 'Symptom & Appointment Prep Pad'), ('tools/before-you-go.html', 'Before You Go')]),
    (['mental-health--', 'addiction-and-recovery--', 'meetings-and-support-groups--'],
     [('tools/mood-trigger-checkin.html', 'Mood & Trigger Check-In'), ('my-list/focus-calm-timer.html', 'Focus & Calm Timer')]),
    (['seniors--caregiver-support', 'disability-and-accessibility--caregiver-support', 'rehabilitation-and-daily-care--', 'seniors--respite', 'seniors--adult-day-care'],
     [('tools/caregiver-benefit-navigator.html', 'Caregiver & Benefit Navigator')]),
    (['money-bills-and-benefits--', 'banking-and-personal-finance--'],
     [('tools/needs-wants-musts-shoulds.html', 'Needs / Wants / Musts / Shoulds'), ('my-list/deadlines-tracker.html', 'Deadlines Tracker'), ('my-list/letter-helper.html', 'Plain-English Letter Helper')]),
    (['legal-help-and-rights--benefits-appeals', 'legal-help-and-rights--court-forms', 'legal-help-and-rights--legal-aid', 'government-and-public-services--county-offices'],
     [('my-list/deadlines-tracker.html', 'Deadlines Tracker'), ('my-list/letter-helper.html', 'Plain-English Letter Helper'), ('my-list/paper-photo-autofill.html', 'Paper-Photo Auto-Fill')]),
    (['food-assistance--food-pantries', 'food-assistance--mobile-food-pantries', 'food-assistance--emergency-food'],
     [('tools/open-right-now-pantry-finder.html', 'Open Right Now Pantry Finder')]),
    (['transportation-and-getting-around--'],
     [('tools/plan-my-trip.html', 'Plan My Trip')]),
]
MARK_A, MARK_B = '<!--otis-apps-->', '<!--/otis-apps-->'

def apps_for(shelf):
    out = []
    for keys, apps in PLACEMENT:
        if any(shelf == k or (k.endswith('--') and shelf.startswith(k)) for k in keys):
            for a in apps:
                if a not in out: out.append(a)
    return out[:5]

def run(c):
    n = skipped = 0
    for p in sorted(glob.glob(f'sites/{c}/sub/*.html')):
        shelf = os.path.basename(p)[:-5]
        if shelf.endswith('.orig'): continue
        s = open(p, encoding='utf-8').read()
        s0 = re.sub(re.escape(MARK_A) + '.*?' + re.escape(MARK_B), '', s, flags=re.S)
        have = [(u, l) for u, l in apps_for(shelf) if os.path.exists(f'sites/{c}/apps/{u}')]
        k = s0.find('<nav class="brh78-nav"')
        if not have or k < 0:
            if s0 != s: open(p, 'w', encoding='utf-8').write(s0)
            skipped += 1; continue
        k = s0.find('>', k) + 1
        blk = MARK_A + '<details open><summary>Mini-apps for this shelf</summary><div class="brh78-links">' + ''.join(f'<a href="/apps/{u}">{l.replace("&", "&amp;")}</a>' for u, l in have) + '</div></details>' + MARK_B
        s1 = s0[:k] + blk + s0[k:]
        if s1 != s: open(p, 'w', encoding='utf-8').write(s1); n += 1
    print({'county': c, 'pages_with_tools': n, 'no_match': skipped})

if __name__ == '__main__': run(sys.argv[1])
