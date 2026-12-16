#!/usr/bin/env python3
"""Dec 16, 2026 (Sarge): food & basics shelf sweep on the Broome master.
Restaurants, stores, food businesses and event slates had been filed on the
help shelves (Community dinners, Community fridges, Holiday meals), so they
showed up as "free meals" on topic pages and in the Community Calendar.
Jefferson and Tioga places filed in the Broome master are pulled (they live
in their own county masters). Every move keeps moved_from; every pull says why.
Idempotent: safe to run again."""
import json
NOTE = 'Dec 16, 2026 Sarge food-shelf sweep'
MOVE = {
 # restaurants / fast food / carts / catering
 'P-21421':'restaurants-and-dining--fast-food','P-21498':'restaurants-and-dining--fast-food',
 'P-27865':'restaurants-and-dining--fast-food','P-4270':'restaurants-and-dining--fast-food',
 'P-4492':'restaurants-and-dining--restaurants','P-6758':'restaurants-and-dining--restaurants',
 'P-6799':'restaurants-and-dining--restaurants','P-5327':'restaurants-and-dining--bars',
 'P-2447':'restaurants-and-dining--restaurants','P-1964':'restaurants-and-dining--restaurants',
 'P-4753':'restaurants-and-dining--food-trucks','P-4797':'restaurants-and-dining--catering',
 # stores and food businesses
 'P-1998':'groceries-and-food-stores--supermarkets','P-2408':'groceries-and-food-stores--specialty-food-producers',
 'P-6431':'groceries-and-food-stores--convenience-stores','P-4485':'groceries-and-food-stores--farm-stands',
 'P-5376':'wholesale-distribution-and-logistics--distribution','P-5418':'wholesale-distribution-and-logistics--distribution',
 'P-6390':'wholesale-distribution-and-logistics--distribution','P-6403':'manufacturing-and-industry--food-manufacturing',
 'P-6437':'manufacturing-and-industry--food-manufacturing','P-6571':'wholesale-distribution-and-logistics--distribution',
 'P-8971':'restaurants-and-dining--restaurants',
 # other kinds of help filed under meals
 'P-3136':'healthcare--nutrition-and-dietitians','P-7818':'veterans--veteran-posts',
 # event slates filed under community fridges / holiday meals
 **{f'P-{n}':'community-information-and-media--public-calendars' for n in
    [22306,22307,22308,22309,22310,22311,22312,22313,22314,22315,22316,22317,22318,22319,22321,22324,
     22322,22323,22329,22330,22331,22332]},
}
PULL = {
 'P-19549':'Not a Broome place (Watertown, Jefferson County); it lives in the Jefferson master (JE-4650 / JE-5534).',
 'P-19632':'Not a Broome place (Watertown, Jefferson County); belongs in the Jefferson master.',
 'P-19157':'Not a Broome place (Evans Mills, Jefferson County); it lives in the Jefferson master (JE-4645).',
 'P-19283':'Not a Broome place (LaFargeville, Jefferson County); it lives in the Jefferson master (JE-4642).',
 'P-19335':'Not a Broome place (Redwood, Jefferson County); it lives in the Jefferson master (JE-4648).',
 'P-19480':'Not a Broome place (Fort Drum, Jefferson County); it lives in the Jefferson master (JE-4632).',
 'P-8580':'Not a Broome place (Owego, Tioga County); belongs in the Tioga master.',
 'P-22327':'Not a Broome place (Owego, Tioga County); belongs in the Tioga master.',
}

JEF = ['P-18845','P-18905','P-18958','P-18981','P-19103','P-19372','P-19402','P-19464','P-19508','P-19575','P-19916']
TIO = ['P-1225','P-19946','P-19984','P-20271','P-20272','P-20279','P-20306','P-20331','P-26855','P-4734','P-8575',
       'P-8576','P-8577','P-8578','P-8579','P-8582','P-8583','P-9757']
for i in JEF: PULL.setdefault(i, 'Not a Broome place (Jefferson County); belongs in the Jefferson master.')
for i in TIO: PULL.setdefault(i, 'Not a Broome place (Tioga County: Owego, Apalachin, Waverly, Newark Valley or Spencer); belongs in the Tioga master.')
PULL.setdefault('P-4927', 'Not a Broome place (a company in Elmsford, NY that ships frozen meals); not local free food help.')

def main():
    p = 'masters/broome.json'
    m = json.load(open(p, encoding='utf-8'))
    moved = pulled = 0
    for r in m:
        i = r['id']
        if i in MOVE and not r.get('pulled'):
            tgt = MOVE[i]
            if r.get('shelves') != [tgt]:
                r['moved_from'] = r.get('moved_from') or r.get('shelves')
                r['shelves'] = [tgt]
                r['placed_by'] = NOTE
                moved += 1
        if i in PULL and not r.get('pulled'):
            r['pulled'] = PULL[i] + ' ' + NOTE + '.'
            pulled += 1
    json.dump(m, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print(json.dumps({'moved': moved, 'pulled': pulled}))
if __name__ == '__main__':
    main()
