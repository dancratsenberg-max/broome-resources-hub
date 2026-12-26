"""Quick-checks (Sarge, Dec 26; Deeds ruling B-28 rent, B-37 legal + L500-12 Clean Slate, B-38 child care, B-27 benefits).
A few plain questions, then the right page. Every answer points to one of OUR verified guides in that county
(a guide this county doesn't have is skipped) plus 2-1-1. No eligibility promises, nothing stored, no crisis numbers.
Usage: python3 tools/quick_checks.py all"""
import json, os, sys, html as H
NAMES = {'broome': 'Broome', 'tioga': 'Tioga', 'jefferson': 'Jefferson'}
CHECKS = {
 'rent-help': ('Rent help quick-check', 'Behind on rent, facing eviction, or need money to move in? Answer one question and get the right page.',
  'What is happening right now?', [
   ('I got court papers or an eviction notice', ['eviction', 'going-to-court', 'legal'], 'Don\'t ignore court papers. You usually have the right to show up and tell your side, and free legal help may be available.'),
   ('I\'m behind on rent but haven\'t gotten papers yet', ['emergency-cash', 'eviction', 'benefits-appeal'], 'Acting before a court case starts gives you the most options. DSS emergency help and local agencies can sometimes cover back rent.'),
   ('My heat or utilities are about to be shut off', ['utility-shutoff', 'heat'], 'In New York, HEAP and DSS emergency help can sometimes stop a shut-off. Call the utility too: ask about a payment plan.'),
   ('I need money for a security deposit or first month', ['security-deposit', 'housing', 'emergency-cash'], 'DSS can sometimes help with a deposit, often as a voucher or a loan. Ask before you sign a lease.'),
   ('The landlord won\'t make repairs', ['repairs-landlord', 'legal'], 'Write down the problem, take photos and keep copies of what you send the landlord.'),
   ('I have nowhere to stay tonight', ['shelter', 'help-homeless'], 'Call DSS or 2-1-1 now. After hours, the county\'s after-hours line is on the shelter page.')]),
 'legal-help': ('Legal help quick-check', 'Not sure what kind of legal help you need? Pick what fits and we\'ll point you to the right page.',
  'What is it about?', [
   ('Housing: eviction, landlord or repairs', ['eviction', 'repairs-landlord', 'legal'], 'Free civil legal help often covers housing cases.'),
   ('A court date I have to go to', ['going-to-court', 'legal'], 'Bring your papers and arrive early. Ask the clerk where to go and whether free help is in the building.'),
   ('A past record that\'s holding me back (Clean Slate, sealing)', ['record-sealing', 'job-with-record'], 'New York\'s Clean Slate Act seals many older convictions automatically once the waiting period passes. Some records you can ask a court to seal sooner. The record-sealing page explains both. <a href="/tools/legal-help-triage.html#clean-slate">Take the Clean Slate check</a> to see if yours may qualify.'),
   ('Benefits were cut or denied', ['benefits-appeal', 'benefits-cut', 'snap-cut', 'medicaid-lost'], 'You can usually ask for a fair hearing. There are deadlines, so act soon.'),
   ('Child support or custody', ['child-support', 'legal'], 'Family Court handles support and custody. Free help may be available depending on income.'),
   ('Something else', ['legal'], 'The legal help page lists the free and low-cost legal services in the county.')]),
 'child-care-help': ('Child care help quick-check', 'Looking for child care or help paying for it? Pick what fits.',
  'What do you need?', [
   ('Help paying for child care', ['childcare', 'benefits-appeal'], 'New York\'s child care assistance runs through DSS. Income limits and work or school rules apply; the child care page explains how to apply.'),
   ('Finding a child care provider near me', ['childcare'], "Ask any provider whether they're licensed or registered with the state, and whether they take child care assistance."),
   ('Starting a home child care business', ['home-child-care-business'], 'Home child care in New York needs a state license or registration.'),
   ('Child support', ['child-support'], 'Child support goes through the county child support office and Family Court.')]),
 'benefits-help': ('Benefits quick-check', 'Food, cash, health coverage or heating help: pick what fits and get the right page. This doesn\'t decide who qualifies. The office does that.',
  'What do you need help with?', [
   ('Food (SNAP)', ['snap-help', 'snap-cut'], 'You can apply for SNAP online through myBenefits or at DSS.'),
   ('Money today or this week', ['emergency-cash', 'no-money-today'], 'DSS emergency assistance and local agencies can sometimes help in a crisis.'),
   ('Health coverage (Medicaid, Essential Plan)', ['medicaid-lost'], 'NY State of Health handles most Medicaid and Essential Plan applications.'),
   ('Heating or utilities (HEAP)', ['heat', 'utility-shutoff'], 'HEAP opens each fall. Emergency HEAP can help if a shut-off is coming.'),
   ('My benefits were cut or denied', ['benefits-appeal', 'benefits-cut'], 'Ask for a fair hearing soon: there are deadlines.')]),
}
def e(s): return H.escape(s, quote=True)
def build(c):
    CN = NAMES[c]; os.makedirs(f'sites/{c}/quick-checks', exist_ok=True); idx = []
    for slug, (title, lead, q, opts) in CHECKS.items():
        items = []
        for i, (label, guides, note) in enumerate(opts):
            links = []
            for g in guides:
                p = f'sites/{c}/situations/guide/{g}.html'
                if os.path.exists(p):
                    import re; t = open(p, encoding='utf-8').read(); m = re.search(r'<h1[^>]*>(.*?)</h1>', t, re.S)
                    links.append(f'<li><a href="/situations/guide/{g}.html">{re.sub("<[^>]+>", "", m.group(1)).strip() if m else g}</a></li>')
            links.append('<li>Not sure? Call <a href="tel:211">2-1-1</a> any time. It\'s free, and they know {cn} County.</li>'.replace('{cn}', CN))
            items.append(f'<details class="qc"><summary>{e(label)}</summary><p>{e(note)}</p><ul>{"".join(links)}</ul></details>')
        page = f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{e(title)} · {CN} County Resources Hub</title><link rel="stylesheet" href="/assets/guide-hub.css?v=20261217af"><style>main{{max-width:820px;margin:0 auto;padding:18px}}.qc{{border:1px solid var(--rule);border-radius:12px;padding:10px 14px;margin:10px 0;background:rgba(255,255,255,.06)}}.qc summary{{font-weight:700;cursor:pointer;font-size:1.08rem}}</style></head>
<body><nav class="hubbar" aria-label="Site"><a class="home" href="/index.html">{CN} Resources Hub</a><a href="/situations/index.html">Find My Situation</a><a href="/search.html">Search</a></nav>
<main><h1>{e(title)}</h1><p class="lead">{e(lead)}</p><h2>{e(q)}</h2>{"".join(items)}
<p class="checked">This quick-check points you to the Hub's pages for {CN} County. It doesn't decide what you qualify for; the office or agency does that.</p></main></body></html>'''
        open(f'sites/{c}/quick-checks/{slug}.html', 'w', encoding='utf-8').write(page); idx.append((slug, title))
    open(f'sites/{c}/quick-checks/index.html', 'w', encoding='utf-8').write(f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Quick-checks · {CN} County Resources Hub</title><link rel="stylesheet" href="/assets/guide-hub.css?v=20261217af"></head><body><nav class="hubbar"><a class="home" href="/index.html">{CN} Resources Hub</a></nav><main style="max-width:820px;margin:0 auto;padding:18px"><h1>Quick-checks</h1><ul>' + ''.join(f'<li><a href="/quick-checks/{s}.html">{e(t)}</a></li>' for s, t in idx) + '</ul></main></body></html>')
    return len(idx)
if __name__ == '__main__':
    for c in (NAMES if sys.argv[1:] in ([], ['all']) else sys.argv[1:]): print(c, build(c))
