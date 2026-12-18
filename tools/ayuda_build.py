#!/usr/bin/env python3
"""Ayuda en español for Tioga and Jefferson (Sarge, Dec 17). Broome's page was hand-made; the other two linked to
a page that didn't exist. Names, phones, addresses and hours come ONLY from Frank's verified county office sheet
(tools/situations/county_facts/<county>.json, via localize.facts); the Spanish lines only say what kind of help
each office gives. Crisis lines stay on the Safety strip, per the rules. Run: python3 tools/ayuda_build.py"""
import os, re, sys, html
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools/situations')); import localize as L
N = {'tioga': 'Tioga', 'jefferson': 'Jefferson'}
ROLES = [  # (roles to try, Spanish description)
 (['20 2-1-1 region'], 'La línea gratuita de ayuda para todo el condado: comida, vivienda, servicios públicos, salud y beneficios. Llame al 211 y pida ayuda en español.'),
 (['1 DSS - main line'], 'La oficina del condado para Asistencia Temporal, SNAP (cupones de alimentos), Medicaid y HEAP (ayuda para la calefacción).'),
 (['1 DSS - SNAP'], 'SNAP (cupones de alimentos): solicitudes, renovaciones y preguntas sobre su caso.'),
 (['1 DSS - Medicaid'], 'Medicaid: solicitudes, renovaciones y preguntas sobre su cobertura.'),
 (['20 Food bank'], 'El banco de alimentos regional que abastece a las despensas y comedores locales.'),
 (['3 WIC'], 'WIC: alimentos saludables, apoyo con la lactancia y fórmula para embarazadas, madres y niños menores de 5 años.'),
 (['3 County Health Department'], 'Salud pública del condado: vacunas, pruebas y programas de salud.'),
 (['19 Hospital', '19 Walk-in / urgent care'], 'Atención médica. En una emergencia, llame al 911.'),
 (['19 Walk-in / urgent care'], 'Atención médica sin cita para enfermedades y lesiones que no son emergencias.'),
 (['7 County mental health / Community Services', '7 County mental health'], 'Servicios de salud mental del condado: consejería y ayuda para encontrar tratamiento.'),
 (['8 Outpatient addiction treatment'], 'Tratamiento ambulatorio para el uso de alcohol y drogas.'),
 (['15 Public housing / Section 8', '15 Public housing'], 'Vivienda pública y vales de alquiler.'),
 (['15 Section 8'], 'Vales de la Sección 8 (Housing Choice Voucher) para ayudar con el alquiler.'),
 (['4 Civil legal aid'], 'Ayuda legal civil gratuita para personas de bajos ingresos: desalojos, beneficios, discapacidad y más.'),
 (['2 Office for the Aging / NY Connects', '2 Office for the Aging'], 'Ayuda para personas mayores de 60 años y sus cuidadores: comidas, transporte, seguros y servicios en el hogar.'),
 (['5 Independent living center'], 'Apoyo y defensa para personas con discapacidades: vivienda, beneficios, equipo y vida independiente.'),
 (['6 Crime victims / sexual assault'], 'Apoyo gratuito y confidencial para víctimas de delitos y agresión sexual.'),
 (['10 Veterans Service Agency'], 'Ayuda para veteranos y sus familias con beneficios del VA.'),
 (['11 Workforce / career center'], 'Ayuda para buscar trabajo, capacitación y currículum.'),
 (['12 Public library (main)'], 'Computadoras e internet gratis, impresiones, clases y un lugar cálido durante el día.'),
 (['9 Family Court'], 'Tribunal de Familia: custodia, manutención y órdenes de protección.'),
]
def page(c):
    F = L.facts(c); n = N[c]; items = []; seen = set()
    for roles, es in ROLES:
        f = next((F[r] for r in roles if r in F), None)
        if not f: continue
        name = re.split(r';|: ', f['name'])[0]
        name = re.sub(r'\s*\([^()]*$', '', name)              # an unclosed '(' left by a cut
        name = re.sub(r'\s*\([^()]{25,}\)', '', name).strip(' ,')  # long notes in parentheses
        if name in seen or f['phone'] in seen: continue
        seen.add(name); seen.add(f['phone'])
        addr = '' if re.match(r'(?i)p\.?\s*o\.?\s*box', f['addr']) else f['addr']
        hrs = f['hours']
        for a, b in [('Mon-Fri', 'lunes a viernes'), ('Mon-Thu', 'lunes a jueves'), ('Weekdays', 'días de semana'), ('24/7/365 by phone', 'las 24 horas por teléfono'), ('24 hours, 7 days', 'abierto las 24 horas'), ('by appointment', 'con cita')]: hrs = hrs.replace(a, b)
        extra = '<br>'.join(x for x in [html.escape(addr), html.escape(hrs)] if x)
        src = f'<br><a href="{html.escape(f["url"])}">Página oficial</a>' if f.get('url', '').startswith('http') else ''
        items.append(f'<div class="deadline"><h2>{html.escape(name)}</h2><p>{es}</p><p><strong>Teléfono:</strong> {html.escape(f["phone"])}' + (f'<br>{extra}' if extra else '') + f'{src}</p></div>')
    b = open(os.path.join(ROOT, 'sites/broome/ayuda.html'), encoding='utf-8').read()
    head, rest = b.split('<div class="wrap">', 1)
    tail = rest[rest.rfind('</div>', 0, rest.find('</body>')):] if '</body>' in rest else '</div></body></html>'
    head = head.replace('Broome Resources Hub', f'{n} Resources Hub').replace('Broome County', f'{n} County').replace('condado de Broome', f'condado de {n}')
    body = (f'<div class="wrap">\n<h1>Ayuda en español — {len(items)} lugares esenciales</h1>\n'
            f'<p>Estos son lugares y líneas importantes del condado de {n}. Los nombres, teléfonos y direcciones vienen de las páginas oficiales de cada oficina (revisados el 17 de diciembre de 2026). '
            f'<strong>Si algo no está claro, llame al 211 y pida ayuda en español — es gratis y confidencial.</strong> Llame antes de ir: los horarios pueden cambiar.</p>\n' + '\n'.join(items) +
            f'\n<p class="note">¿Algo está mal? Escríbanos a <a href="mailto:{c}@resourcehubs.org">{c}@resourcehubs.org</a>.</p>\n')
    out = (head + body + tail).replace('content="{N} Hub"', f'content="{n} Hub"').replace('content="Broome Hub"', f'content="{n} Hub"')
    out = re.sub(r'broomeresourceshub@gmail\.com|broome@resourcehubs\.org', f'{c}@resourcehubs.org', out)
    left = re.findall(r'.{20}(?:Broome|Binghamton|607-7\d\d).{20}', out)
    open(os.path.join(ROOT, 'sites', c, 'ayuda.html'), 'w', encoding='utf-8').write(out)
    print(c, len(items), 'places; leftover Broome text:', left[:3])
for c in N: page(c)
