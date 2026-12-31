"""hub_rules.py: the one place for the Hub's hold and crisis rules (Dec 31 2026).

Used by tools/validate_hub_json.py (every checker runs the same copy) and tools/asked_build.py.
Change a rule here and both follow.

HOLDS: listings that are only ever written by hand, never by a tool or a worker file.
SITE_BLOCK adds crisis-line orgs that stay off question answers.
"""
import re

HOLDS = re.compile(r'\bRISE\b|rise-ny\.org|a new hope center|anewhopecenter\.org|victims assistance center|\bVACJC\b|vacjc\.com', re.I)

# What asked_build has always kept off question answers: Dan's holds plus CVAC.
SITE_BLOCK = re.compile(HOLDS.pattern + r'|\bCVAC\b', re.I)

# Numbers and names that may appear only in the hand-written crisis boxes, never in worker data or answers.
CRISIS = re.compile(r'(?<!\d)(988|911|741741|741-741)(?!\d)|veterans crisis line', re.I)

# Never anywhere on the sites (after_build.sh fails a home page that has one).
BANNED = re.compile(r'741741|838255|273-?8255|Veterans press 1|Veterans Crisis Line|Crisis Text Line', re.I)

# Fenced lanes: written by hand. A worker file touching them gets a warning, not a pass.
FENCED = re.compile(r'domestic violence|\bDV\b|sexual assault|suicid|self-harm|human trafficking|overdose|narcan|naloxone|'
                    r'harm reduction|emergency shelter|abortion|reproductive|eating disorder|\bHIV\b', re.I)
