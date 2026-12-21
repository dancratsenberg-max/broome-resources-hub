#!/usr/bin/env python3
"""Otis Dec 20 batch 4: Annabelle Continuous Batch 1 (HUB INTAKE rows 1229-1232, 1234, 1235, 1241-1245).

Builder corrections to the packet (see RECEIPT):
  - 1230: JE-10450 and TI-4107 ("Medicaid") are KTS Pooled Trust cards, not county DSS. Pointer seated on
    JE-2500 (Jefferson County Social Services) and TI-2598 (Tioga DSS assistance programs) instead.
    Broome number 607-778-8850 is not on the DSS page; the DSS page's own line 607-778-1100 is used.
  - 1231/1232: MSP dollar figures are Frank's 2026 NYSDOH figures; shown with "confirm with DSS".
  - 1234: JE-4653 carried a staff name in 'who'; removed.
  - P-S1905 (Dry Bones one-day dinner, Dec 20 only) is pulled: the date has passed.
Holds kept: TI-3952/JE-10296 (+twins), row 1233/P-102, rows 1236-1240, PCAFC Tioga/Jefferson.
Idempotent.
"""
import json

DAY = '2026-12-20'
def tag(row, why): return f'Dec 20 Otis batch 4 (HUB INTAKE {row}): {why}'
DSS = {'broome': ('Broome County DSS', '607-778-1100'), 'tioga': ('Tioga County DSS', '607-687-8300'),
       'jefferson': ('Jefferson County DSS', '315-785-3000')}
SPEND = ('Medicaid Excess Income ("spenddown"): if your income is over the Medicaid limit, your medical bills can count '
         'toward the extra income each month, or you can pay the extra amount to DSS for a month you need care. Ask '
         '{dss} for the Excess Income Program ({ph}); there is no separate online application.')
ETNOTE = ('SNAP Employment & Training: if you get SNAP, job training and job-search help is arranged through county DSS; '
          'there is no separate application. {txt}')

def new(c, i, name, what, who, apply, shelves, src, row, phone='', links=None, extra=None):
    x = {'id': i, 'name': name, 'title': name, 'county': c.title(), 'what': what, 'description': what, 'overview': what,
         'who': who, 'apply': apply, 'phone': phone, 'address': '', 'town': '', 'shelves': shelves,
         'website': src, 'source': src, 'checked_url': src, 'all_counties': True, 'added': DAY, 'date_checked': DAY,
         'refresh_card': True, 'placed_by': tag(row, 'built from the official page')}
    if links: x['links'] = links
    if extra: x.update(extra)
    return x

ITIN = dict(name='ITIN — tax ID number for people who can\'t get a Social Security number (IRS)',
    what=('An ITIN is a tax processing number from the IRS for people who must file a U.S. tax return but cannot get a '
          'Social Security number. You apply with Form W-7, sent in with your federal tax return.'),
    who='People who need to file a U.S. tax return (or are a spouse or dependent on one) and are not eligible for a Social Security number.',
    apply=('Mail Form W-7 with your tax return and proof of identity and foreign status to the IRS (Austin, TX), or apply in '
           'person at an IRS Taxpayer Assistance Center that offers ITIN service (free, by appointment; appointments can '
           'take weeks), at a VITA free tax site that offers ITIN help (limited locations), or through a fee-based '
           'acceptance agent. Expect about 7 weeks, longer in tax season. Local free tax sites: call ahead to ask whether '
           'they help with ITINs.'),
    shelves=['money-bills-and-benefits--free-tax-preparation', 'legal-help-and-rights--immigration-and-citizenship'],
    src='https://www.irs.gov/tin/itin/how-to-apply-for-an-itin', row=1242,
    links=[{'t': 'How to apply for an ITIN (IRS)', 'url': 'https://www.irs.gov/tin/itin/how-to-apply-for-an-itin'}])
DUA = dict(name='Disaster Unemployment Assistance — not open now (NYS Department of Labor)',
    what=('Temporary benefits for people who lost work or self-employment as a direct result of a federally declared major '
          'disaster and who can\'t get regular unemployment. NYS Department of Labor says the program is NOT open right now; '
          'it only opens after a disaster declaration that includes it, and DOL then posts the filing window.'),
    who='Workers and self-employed people in a declared disaster area who are not eligible for regular unemployment insurance.',
    apply='Not open now. If a disaster is declared for your county, check the DOL page for the filing window; DOL looks at regular unemployment first.',
    shelves=['employment-and-careers--unemployment-assistance'], src='https://dol.ny.gov/disaster-unemployment', row=1244)
STORE = dict(name='Storage of furniture and belongings — county DSS storage allowance',
    what=('If you get (or apply for) Temporary Assistance or Emergency Assistance to Adults and you must store your furniture '
          'and belongings because of an eviction, a move, or a stay in temporary housing (shelter, motel, shared housing), '
          'county DSS can pay for storage when you have no other place to keep them. This is a DSS benefit, not a '
          'self-storage business.'),
    who='Temporary Assistance (including emergency assistance) applicants and recipients, and Emergency Assistance to Adults, with a storage need and no other storage option.',
    apply=('Ask {dss} ({ph}). Only items you had when the need began count (not things already in storage); furniture is '
           'limited to what the household needs. Storage lasts until the need or the eligibility ends. Call ahead to '
           'confirm how your DSS handles requests.'),
    shelves=['housing--eviction-prevention', 'money-bills-and-benefits--public-benefits', 'home-property-and-trades--storage'],
    src='https://otda.ny.gov/policy/directives/2017/ADM/17-ADM-02.pdf', row=1245)

def run():
    M = {c: json.load(open(f'masters/{c}.json', encoding='utf-8')) for c in ('broome', 'tioga', 'jefferson')}
    I = {c: {r['id']: r for r in M[c]} for c in M}
    ch = {c: [] for c in M}
    def upd(c, i, **kw):
        r = I[c][i]; d = {k: v for k, v in kw.items() if r.get(k) != v}
        if d: r.update(d); r['refresh_card'] = True; r['search_refresh'] = True; ch[c].append(i)
    def add(c, x):
        if x['id'] in I[c]:
            o = I[c][x['id']]
            if {k: o.get(k) for k in x} != x: o.update(x); ch[c].append(x['id'])
        else: M[c].append(x); I[c][x['id']] = x; ch[c].append(x['id'])
    def addline(c, i, field, line, row, why):
        r = I[c][i]; cur = (r.get(field) or '').strip()
        if line not in cur: upd(c, i, **{field: (cur + ' ' + line).strip(), 'date_checked': DAY, 'placed_by': tag(row, why)})

    # 1229 EPIC county records: wrong Minneapolis phone
    epic = dict(phone='1-800-332-3742 (EPIC helpline; TTY 1-800-290-9138)',
        what=('EPIC (Elderly Pharmaceutical Insurance Coverage) is New York State\'s help with prescription costs for people 65 '
              'and older. It works with your Medicare Part D plan.'),
        who=('New York residents 65 or older with income under $75,000 (single) or $100,000 (married), enrolled or eligible '
             'to enroll in a Medicare Part D plan, and not getting full Medicaid.'),
        apply='Apply any time of year, online or on paper (EPIC, P.O. Box 15018, Albany, NY 12212-5018). Helpline 1-800-332-3742.',
        date_checked=DAY, placed_by=tag(1229, 'phone corrected from (612) 329-4039 to the EPIC helpline; eligibility from health.ny.gov'))
    epic['description'] = epic['what']
    upd('tioga', 'TI-4090', **epic); upd('jefferson', 'JE-10433', **epic)

    # 1230 Excess income pointer on the real DSS records
    for c, i in (('broome', 'P-029'), ('tioga', 'TI-2598'), ('jefferson', 'JE-2500')):
        addline(c, i, 'apply', SPEND.format(dss=DSS[c][0], ph=DSS[c][1]), 1230, 'Medicaid Excess Income pointer (health.ny.gov)')

    # 1231 P-160 MSP (Broome)
    msp_who = ('Medicare members in New York with limited income. New York limits (2026, per NYSDOH; confirm with DSS): '
               'QMB up to about $1,836 a month for one person or $2,489 for a couple; QI up to about $2,474 for one person '
               'or $3,355 for a couple.')
    upd('broome', 'P-160', who=msp_who,
        apply=('Apply through Broome County DSS (607-778-1100) or NY State of Health. Free help comparing options: HIICAP '
               'Medicare counseling. Medicaid Helpline 1-800-541-2831.'),
        phone='Broome County DSS 607-778-1100; Medicaid Helpline 1-800-541-2831',
        website='https://www.health.ny.gov/health_care/medicaid/program/update/savingsprogram/medicaresavingsprogram.htm',
        date_checked=DAY, placed_by=tag(1231, 'NY income limits and helpline (NYSDOH)'))

    # 1232 MSP Tioga + Jefferson (new)
    msp_what = ('Medicare Savings Programs pay some or all of your Medicare Part B premium, and at the QMB level also Medicare '
                'deductibles and coinsurance, for people with limited income. You apply through county DSS.')
    src = 'https://www.health.ny.gov/health_care/medicaid/program/update/savingsprogram/medicaresavingsprogram.htm'
    add('tioga', new('tioga', 'TI-S1916', 'Medicare Savings Programs (MSP) — help paying Medicare premiums', msp_what, msp_who,
        ('Apply through Tioga County DSS (607-687-8300). Free counseling first: Tioga Opportunities Medicare counseling '
         '607-687-4222, or Action for Older Persons HIICAP 607-722-1251; statewide HIICAP 1-800-701-0501. Medicaid Helpline '
         '1-800-541-2831.'),
        ['medication-and-coverage--insurance-enrollment', 'state-programs--health-coverage-and-care'], src, 1232,
        phone='Tioga County DSS 607-687-8300; Medicaid Helpline 1-800-541-2831'))
    add('jefferson', new('jefferson', 'JE-S1926', 'Medicare Savings Programs (MSP) — help paying Medicare premiums', msp_what, msp_who,
        ('Apply through Jefferson County DSS (315-785-3000). Free counseling first: Jefferson County HIICAP 315-785-5010; '
         'statewide HIICAP 1-800-701-0501. Medicaid Helpline 1-800-541-2831.'),
        ['medication-and-coverage--insurance-enrollment', 'state-programs--health-coverage-and-care'], src, 1232,
        phone='Jefferson County DSS 315-785-3000; Medicaid Helpline 1-800-541-2831'))

    # 1234 JE-4653 Nutrition Navigators wording, staff name out
    upd('jefferson', 'JE-4653', name='SNAP application help — Food Bank of Central New York (Nutrition Navigators)',
        title='SNAP application help — Food Bank of Central New York (Nutrition Navigators)',
        who='Jefferson County residents who want help checking eligibility for SNAP or applying.',
        apply=('Call the Food Bank of Central New York and ask for SNAP application help. The number is the food bank\'s main '
               'line, so call ahead to be routed to the Jefferson County outreach worker.'),
        date_checked=DAY, placed_by=tag(1234, 'Nutrition Navigators wording; staff name removed from public card'))

    # 1235 PSLF
    pslf_what = ('Federal forgiveness of the remaining Direct Loan balance after 120 qualifying monthly payments while you work '
                 'full-time for a qualifying employer (government or a 501(c)(3) nonprofit).')
    pslf_apply = ('Use the PSLF Help Tool at studentaid.gov/pslf to check your employer and submit the PSLF form; you apply '
                  'yourself. No local office or phone door.')
    upd('broome', 'P-28034', what=pslf_what, description=pslf_what,
        who='Borrowers with federal Direct Loans who work full-time for a government or nonprofit employer.',
        apply=pslf_apply, address='Online federal program (U.S. Department of Education, Federal Student Aid)',
        date_checked=DAY, placed_by=tag(1235, 'studentaid.gov/pslf'))
    for c, i in (('tioga', 'TI-4288'), ('jefferson', 'JE-10820')):
        upd(c, i, apply=pslf_apply, date_checked=DAY, placed_by=tag(1235, 'studentaid.gov/pslf'))

    # 1241 PCAFC on P-970 (Broome only)
    upd('broome', 'P-970',
        apply=('Call the Caregiver Support Line 1-855-260-3274 (Mon-Fri 8 AM-8 PM ET). Comprehensive family caregiver program '
               '(PCAFC): the Veteran needs a service-connected rating of 70% or more and in-person personal care for at least '
               'six continuous months. Apply with VA Form 10-10CG online, by mail (10-10CG Evidence Intake Center, PO Box 5154, '
               'Janesville, WI 53547-5154), or through the caregiver support team at your VA facility. Don\'t send medical '
               'records with the application.'),
        date_checked=DAY, placed_by=tag(1241, 'PCAFC rules from caregiver.va.gov'))

    # 1243 SNAP E&T pointer
    addline('tioga', 'TI-1826', 'apply', ETNOTE.format(txt='Ask Tioga County DSS: 607-687-8300.'), 1243, 'SNAP E&T pointer')
    addline('jefferson', 'JE-4614', 'apply', ETNOTE.format(txt='Jefferson County work-rules (ABAWD) line: 315-786-3675.'), 1243, 'SNAP E&T pointer')

    # 1242 ITIN, 1244 DUA, 1245 storage: one record per county
    ids = {'broome': ('P-S1907', 'P-S1908', 'P-S1909'), 'tioga': ('TI-S1913', 'TI-S1914', 'TI-S1915'),
           'jefferson': ('JE-S1923', 'JE-S1924', 'JE-S1925')}
    for c in M:
        a, b, s = ids[c]
        add(c, new(c, a, **ITIN))
        add(c, new(c, b, **DUA))
        st = dict(STORE); st['apply'] = STORE['apply'].format(dss=DSS[c][0], ph=DSS[c][1]); st['phone'] = f'{DSS[c][0]} {DSS[c][1]}'
        add(c, new(c, s, **st))

    # P-S1905 Dry Bones one-day dinner (Dec 20 only)
    r = I['broome'].get('P-S1905')
    if r and not r.get('pulled'):
        r['pulled'] = 'one-day event Dec 20, 2026 has passed (Dec 20 Otis, per Sarge handoff)'; ch['broome'].append('P-S1905')

    for c in M:
        json.dump(M[c], open(f'masters/{c}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print(json.dumps({c: sorted(set(v)) for c, v in ch.items()}))

if __name__ == '__main__':
    run()
