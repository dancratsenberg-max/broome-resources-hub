#!/usr/bin/env python3
"""Otis Dec 20 batch 3: HUB INTAKE rows 1219-1222, 1246-1250, 1283 (verified listing batch).

Every fact below was read on the provider's own page on Dec 20, 2026 (URLs in each record).
Packet claims the own page did NOT show were left out (see RECEIPT):
  - Tioga WIC: "satellite clinics discontinued" (page lists Owego + phone/online only; no closure wording)
  - DPAO FSS: "$3,000/yr, last resort" (dpao.org/services gives purpose + complement rule, no amount)
  - Excelsior: DREAM Act wording conflicts between packet and page summary -> omitted
Idempotent: run again and nothing changes.
    python3 tools/sweeps/otis_dec20_batch3.py
then: python3 tools/hub_build.py build <county> for broome, tioga, jefferson.
"""
import json

DAY = '2026-12-20'
TAG = 'Dec 20 Otis batch 3 (HUB INTAKE {row}): {why}'
HESC_PHONE = 'HESC 1-888-697-4372 (1-888-NYSHESC), Mon-Fri 8:30 AM-4:30 PM'
HESC_HOURS = 'HESC phone line: Monday-Friday 8:30 AM-4:30 PM, except holidays'
SHELVES_HESC = ['education-and-learning--scholarships', 'state-programs--jobs-school-and-training']

RESPITE_URL = 'https://www.nyscrc.org/help-paying-for-respite-care'
RESPITE = {
    'name': 'Respite Voucher Program — NY State Caregiving & Respite Coalition',
    'what': ('Up to $600 toward respite care, so a family caregiver can take a break. You choose and hire the helper: '
             'an agency, an individual, or a family member or friend. Run by the New York State Caregiving & Respite '
             'Coalition (Lifespan of Greater Rochester); you apply online or by mail, there is no local office.'),
    'who': ('Kinship caregivers raising a child under 18, and caregivers of an adult or child with a long-term chronic '
            'condition.'),
    'apply': ('Apply online (Long-Term Chronic Condition voucher or Kinship voucher) or download the PDF form in English '
              'or Spanish from the NYSCRC page. Vouchers currently go to first-time applicants first, in order of '
              'application date; a decision takes about 2 to 4 weeks. The page lists no county limit: call ahead to '
              'confirm before you hire a provider.'),
    'phone': '585-645-4572 (respite voucher questions)',
    'address': '', 'town': '', 'hours': '',
    'website': RESPITE_URL, 'source': RESPITE_URL, 'checked_url': RESPITE_URL,
    'lane': 'Seniors', 'sub': 'Respite', 'category': 'Respite',
    'shelves': ['seniors--respite', 'disability-and-accessibility--caregiver-support'],
    'all_counties': True,
    'services': ['Respite voucher up to $600', 'Kinship caregiver voucher', 'Long-term chronic condition voucher'],
}

SIDE_LINKS = [
    {'t': ('Family health coverage (CHAMPVA): spouse, child or survivor of a Veteran rated permanently and totally '
           'disabled from a service-connected disability, or who died from one. Not for anyone eligible for TRICARE. '
           'Apply with VA Form 10-10d'),
     'url': 'https://www.va.gov/family-and-caregiver-benefits/health-and-disability/champva/'},
    {'t': ("Military family health coverage (TRICARE): active duty, National Guard, Reserve, retirees, their families "
           "and survivors. The sponsor's service sets eligibility in DEERS"),
     'url': 'https://www.tricare.mil/Plans/Eligibility'},
]
SIDE_IDS = {'broome': ['P-041', 'P-413'], 'tioga': ['TI-1873', 'TI-2946'], 'jefferson': ['JE-4684', 'JE-3737', 'JE-6655']}


def hesc(county, prefix, nums):
    base = {'county': county, 'address': '', 'town': '', 'phone': HESC_PHONE, 'hours': HESC_HOURS,
            'lane': 'Education & Learning', 'sub': 'Scholarships', 'category': 'Scholarships',
            'shelves': SHELVES_HESC, 'all_counties': True, 'added': DAY, 'date_checked': DAY, 'refresh_card': True}
    R = [
        (1246, {
            'name': 'Tuition Assistance Program (TAP) — New York State (HESC)',
            'what': ('A New York State grant of $1,000 to $5,665 a year toward tuition at approved New York colleges. It '
                     'does not have to be paid back. Full-time, part-time and approved non-degree workforce credential '
                     'programs can qualify.'),
            'who': ('New York residents for 12 continuous months who are U.S. citizens or eligible noncitizens, or who '
                    'qualify through the NYS DREAM Act. NYS net taxable income limits: $125,000 for dependent students and '
                    'independent students with tax dependents; $60,000 for married independent students without '
                    'dependents; $30,000 for single independent students without dependents.'),
            'apply': ('File the FAFSA, then the TAP application (if the FAFSA did not send you there). Reapply every year. '
                      'Deadline for the 2026-27 school year: June 30, 2027.'),
            'links': [{'t': 'TAP application', 'url': 'https://www.tap.hesc.ny.gov/totw/'},
                      {'t': 'FAFSA', 'url': 'https://studentaid.gov/fafsa-apply/which-form'}],
            'website': 'https://hesc.ny.gov/find-aid/nys-grants-scholarships/tuition-assistance-program-tap'}),
        (1247, {
            'name': 'Excelsior Scholarship — tuition-free SUNY/CUNY (HESC)',
            'what': ('Covers the rest of tuition at a SUNY or CUNY college after Pell, TAP and other grants are applied. '
                     'Up to 2 years for an associate degree and 4 years for a bachelor\'s. Spring 2027 applications are '
                     'open now: deadline January 28, 2027.'),
            'who': ('Households with combined federal adjusted gross income of $125,000 or less. Full-time study: at least '
                    '12 credits a term and 30 credits a year. You must live in New York (and work there if employed) for '
                    'as many years as you received the award, or it turns into a no-interest loan.'),
            'apply': ('Spring term 2027 only: apply through HESC by January 28, 2027. Complete the 2026-27 FAFSA and TAP '
                      'application first.'),
            'links': [{'t': 'Excelsior Scholarship (apply and rules)',
                       'url': 'https://hesc.ny.gov/find-aid/nys-grants-scholarships/excelsior-scholarship-program'}],
            'website': 'https://hesc.ny.gov/find-aid/nys-grants-scholarships/excelsior-scholarship-program'}),
        (1248, {
            'name': 'NYS DREAM Act — state college aid eligibility (HESC)',
            'what': ('Lets eligible students, including undocumented students, get New York State college aid such as TAP '
                     'and other state scholarships. It is not an award by itself: apply for DREAM Act eligibility first, '
                     'then apply for each award.'),
            'who': ('Students who earned a high school diploma or GED in New York State, or who are charged in-state '
                    'tuition at SUNY or CUNY, including undocumented students.'),
            'apply': ('Apply for DREAM Act eligibility online (open for 2026-27 and 2027-28), then apply for each award you '
                      'want. The DREAM Act page offers email and chat help; HESC\'s main phone line also answers questions.'),
            'phone': 'HESC main line 1-888-697-4372, Mon-Fri 8:30 AM-4:30 PM',
            'links': [{'t': 'NYS DREAM Act application', 'url': 'https://nysdream.applyists.net/'}],
            'website': 'https://hesc.ny.gov/applying-aid/nys-dream-act'}),
        (1249, {
            'name': 'Enhanced Tuition Award (ETA) — HESC (closed for now)',
            'what': ('Up to $6,000 a year toward tuition at participating private New York colleges (TAP + ETA + a college '
                     'match). HESC says the program is now closed. Not taking applications; watch HESC for the next '
                     'application period.'),
            'who': ('Households with combined federal adjusted gross income of $125,000 or less; full-time, 30 credits a '
                    'year (24 for Opportunity Program students); must live in New York (and work there if employed) for '
                    'as many years as the award was received, or it becomes a no-interest loan.'),
            'apply': 'Closed now. Check the HESC page for the next application period.',
            'website': 'https://hesc.ny.gov/find-aid/nys-grants-scholarships/enhanced-tuition-award-eta'}),
        (1250, {
            'name': 'NYS STEM Incentive Program — tuition for top-10% graduates (HESC)',
            'what': ('Tuition award for New York high school graduates in the top 10.0% of their class who go straight to '
                     'SUNY or CUNY in an approved science, technology, engineering or math degree. Covers tuition up to '
                     'average SUNY in-state tuition, reduced by TAP and other tuition aid; does not cover fees. No income '
                     'limit.'),
            'who': ('Top 10.0% of a New York high school class (10.4% does not qualify); enroll full-time at SUNY or CUNY in '
                    'the fall right after graduation; keep a 2.5 GPA. You must live in New York and work in an approved '
                    'STEM job there for five years, or the award becomes a loan with interest.'),
            'apply': ('Apply during your high school senior year through HESC, after the FAFSA and TAP. Deadline for '
                      '2027-28: August 16, 2027.'),
            'website': 'https://hesc.ny.gov/find-aid/nys-grants-scholarships/nys-science-technology-engineering-and-mathematics-stem-incentive'}),
    ]
    out = []
    for n, (row, r) in zip(nums, R):
        x = dict(base); x.update(r)
        x['id'] = f'{prefix}-S{n}'; x['title'] = x['name']; x['description'] = x['what']
        x['source'] = x['checked_url'] = x['website']
        x['placed_by'] = TAG.format(row=row, why="built from HESC's own program page")
        out.append(x)
    return out


def run():
    M = {c: json.load(open(f'masters/{c}.json', encoding='utf-8')) for c in ('broome', 'tioga', 'jefferson')}
    I = {c: {r['id']: r for r in M[c]} for c in M}
    changed = {c: [] for c in M}

    def upd(c, i, **kw):
        r = I[c][i]; d = {k: v for k, v in kw.items() if r.get(k) != v}
        if d: r.update(d); changed[c].append(i)

    # 1219 Tioga WIC (TI-1862 twin was already pulled into TI-3656; phone already 607-687-3147)
    w = ('WIC (Women, Infants & Children) from Tioga Opportunities, Inc.: food benefits, nutrition education and '
         'breastfeeding support. Office at 110 Central Ave, Owego; phone appointments and online nutrition education '
         'are also offered. Translation available.')
    upd('tioga', 'TI-3656', name='WIC (Women, Infants & Children) — Tioga Opportunities, Inc.',
        title='WIC (Women, Infants & Children) — Tioga Opportunities, Inc.', what=w, description=w, overview=w,
        hours='Mon 11 AM-7 PM; Tue-Thu 9 AM-5 PM; Fri 7:30 AM-3:30 PM',
        who=('New York State residents who are pregnant, a mother of an infant up to 6 months, breastfeeding an infant up '
             'to 12 months, or a child up to age 5, and who meet the income guideline or receive SNAP, Medicaid or TANF.'),
        apply='Call 607-687-3147 to set up an appointment, in person in Owego or by phone.',
        phone='607-687-3147', date_checked=DAY, hours_checked=DAY,
        placed_by=TAG.format(row=1219, why='hours, eligibility and remote options from tiogaopp.org WIC page'))

    # 1220 Broome WIC: P-279 (state door) gets the county door + clinic sites
    upd('broome', 'P-279', phone='Broome County WIC 607-778-2881; NYS WIC line 800-522-5006',
        address=('Broome County Health Dept, 225 Front St, Binghamton; satellite clinics: Endicott (17 Nanticoke Ave), '
                 'Johnson City (24 Cherry St), Whitney Point (51 Keibel Rd)'),
        hours=('Binghamton: Mon-Fri and the 4th Saturday of each month. Endicott: 3rd Monday. Johnson City: 2nd Thursday. '
               'Whitney Point: 1st Thursday. Call for appointment times.'),
        apply=('Call Broome County WIC at 607-778-2881 to book a virtual or in-person appointment. Bring proof of '
               'identity, proof of where you live, and proof of income. You can name a caretaker or proxy to come for you.'),
        links=[{'t': 'Broome County WIC (county health department)', 'url': 'https://www.broomecountyny.gov/health/wic'}],
        date_checked=DAY,
        placed_by=TAG.format(row=1220, why='county door, clinic sites and documents from broomecountyny.gov/health/wic'))

    # 1221 Respite voucher: reuse existing IDs (no new cards)
    for c, i in (('tioga', 'TI-4453'), ('jefferson', 'JE-10322'), ('broome', 'P-27088')):
        kw = dict(RESPITE); kw['title'] = kw['name']; kw['description'] = kw['overview'] = kw['what']
        kw['date_checked'] = DAY; kw['refresh_card'] = True
        kw['placed_by'] = TAG.format(row=1221, why='statewide NYSCRC voucher, from nyscrc.org/help-paying-for-respite-care')
        if c == 'broome' and I[c][i].get('pulled'):
            kw['pulled_was'] = I[c][i]['pulled']; kw['added'] = DAY
        upd(c, i, **kw)
        if I[c][i].get('pulled') and c == 'broome': I[c][i].pop('pulled')
    if not I['tioga']['TI-3978'].get('pulled'):
        I['tioga']['TI-3978']['pulled'] = 'duplicate of TI-4453 (same NYSCRC respite voucher program). Dec 20 Otis, intake 1221.'
        changed['tioga'].append('TI-3978')

    # 1222 DPAO Family Support Services on the live JE-2920 card (JE-10118 stays pulled)
    r = I['jefferson']['JE-2920']
    links = [l for l in (r.get('links') or []) if 'services' not in l.get('url', '')]
    links.append({'t': 'DPAO services (Family Support Services section)', 'url': 'https://www.dpao.org/services/'})
    svc = list(r.get('services') or [])
    if 'Family Support Services: family reimbursement' not in svc: svc.append('Family Support Services: family reimbursement')
    upd('jefferson', 'JE-2920',
        apply=('Contact DPAO to learn about eligibility and available programs; intake specialists handle paperwork, '
               'coordinate assessments and match families to services. Family Support Services (family reimbursement) '
               'helps families caring at home for a family member with a developmental disability; the money is meant '
               'to work alongside other supports, not replace them. Call 315-782-3577 ext. 260 and ask about '
               'eligibility and amounts.'),
        phone='315-782-3577 (main); ext. 260 Family Support Services', links=links, services=svc, date_checked=DAY,
        overview=r.get('what'),  # old overview said the site text 'does not describe its activities'
        placed_by=TAG.format(row=1222, why='Family Support Services from dpao.org/services (amount not published)'))

    # 1246-1250 HESC: Tioga + Jefferson records
    for c, prefix, nums, county in (('tioga', 'TI', range(1908, 1913), 'Tioga'), ('jefferson', 'JE', range(1918, 1923), 'Jefferson')):
        for x in hesc(county, prefix, nums):
            if x['id'] in I[c]:
                old = I[c][x['id']]
                if {k: old.get(k) for k in x} != x: old.update(x); changed[c].append(x['id'])
            else:
                M[c].append(x); I[c][x['id']] = x; changed[c].append(x['id'])
    # Broome twins: the two that would otherwise mislead (ETA shown as if open; Excelsior with no deadline)
    upd('broome', 'P-569', name='Enhanced Tuition Award (ETA) — HESC (closed for now)',
        title='Enhanced Tuition Award (ETA) — HESC (closed for now)',
        what=hesc('Broome', 'P', range(1, 6))[3]['what'], description=hesc('Broome', 'P', range(1, 6))[3]['what'],
        who=hesc('Broome', 'P', range(1, 6))[3]['who'], apply='Closed now. Check the HESC page for the next application period.',
        phone=HESC_PHONE, date_checked=DAY, refresh_card=True,
        placed_by=TAG.format(row=1249, why='HESC page says program is closed'))
    upd('broome', 'P-084', apply=('Spring term 2027 only: apply through HESC by January 28, 2027. Complete the 2026-27 '
                                   'FAFSA and TAP application first.'),
        who=hesc('Broome', 'P', range(1, 6))[1]['who'],
        cost='Free to the student; household federal AGI $125,000 or less.',
        hours=HESC_HOURS, website='https://hesc.ny.gov/find-aid/nys-grants-scholarships/excelsior-scholarship-program',
        date_checked=DAY, refresh_card=True, placed_by=TAG.format(row=1247, why='Jan 28, 2027 spring deadline from HESC page'))

    # 1283 CHAMPVA / TRICARE side doors (no standalone listings; PCAFC caregiver line held for desk)
    for c, ids in SIDE_IDS.items():
        for i in ids:
            r = I[c][i]; L = list(r.get('links') or [])
            for l in SIDE_LINKS:
                if l['url'] not in [x.get('url') for x in L]: L.append(l)
            if L != (r.get('links') or []):
                r['links'] = L; r['side_doors'] = TAG.format(row=1283, why='CHAMPVA/TRICARE side doors from va.gov and tricare.mil')
                changed[c].append(i)

    for c in M:  # existing records whose words changed: refresh their search entry too
        for i in set(changed[c]):
            r = I[c][i]
            if not r.get('pulled') and not r.get('added') == DAY or c == 'broome' and i == 'P-27088': r['search_refresh'] = True
    for c in M:
        json.dump(M[c], open(f'masters/{c}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print(json.dumps({c: sorted(set(v)) for c, v in changed.items()}, indent=1))
    return changed


if __name__ == '__main__':
    run()
