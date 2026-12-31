"""hub_rules.py: the one place for the Hub's hold and crisis rules (Sarge, Dec 31 2026).

Used by tools/validate_hub_json.py (Sarge and Antigravity run the same copy) and tools/asked_build.py.
Change a rule here and both follow.

Dan's holds (confirmed by Deeds, Dec 31 2026): RISE, Tioga A New Hope Center, Victims Assistance Center of
Jefferson County. Those three only. Never looked up, never touched, never published by a worker.
CVAC is not one of Dan's holds. It is a crisis-line org, so it stays off question answers (SITE_BLOCK).
"""
import re

HOLDS = re.compile(r'\bRISE\b|rise-ny\.org|a new hope center|anewhopecenter\.org|victims assistance center|\bVACJC\b|vacjc\.com', re.I)

# What asked_build has always kept off question answers: Dan's holds plus CVAC.
SITE_BLOCK = re.compile(HOLDS.pattern + r'|\bCVAC\b', re.I)

# Numbers and names that may appear only in the crisis boxes Sarge writes, never in worker data or answers.
CRISIS = re.compile(r'(?<!\d)(988|911|741741|741-741)(?!\d)|veterans crisis line', re.I)

# Never anywhere on the sites (after_build.sh fails a home page that has one).
BANNED = re.compile(r'741741|838255|273-?8255|Veterans press 1|Veterans Crisis Line|Crisis Text Line', re.I)

# Fenced lanes: Sarge writes these by hand. A worker file touching them gets a warning, not a pass.
FENCED = re.compile(r'domestic violence|\bDV\b|sexual assault|suicid|self-harm|human trafficking|overdose|narcan|naloxone|'
                    r'harm reduction|emergency shelter|abortion|reproductive|eating disorder|\bHIV\b', re.I)
