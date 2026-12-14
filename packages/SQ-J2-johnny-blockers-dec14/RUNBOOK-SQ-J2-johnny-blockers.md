# SQ-J2: Johnny's other blockers (Sarge, Dec 14 2026)
Source: FOR-SARGE-Johnny-Live-Dec14.md items 1-4. BUILD AND PACKAGE ONLY. Not deployed. All 3 Hubs, same session. Masters untouched.

## 1. Ask: "A child told me they were abused" (Jefferson BLOCKER; same code on all 3)  -> ask/index.html + new ask/child-safety.js
- When a child is the one at risk (abuse, neglect, molest, inappropriate touching), a panel "If a child told you about abuse" shows before any other answer,
  listing that county's OWN listings (name + number exactly as listed):
  Broome: NYS Child Abuse and Maltreatment Hotline (P-677), Broome County Child Advocacy Center (P-23027), Childhelp national hotline (P-978)
  Tioga: NYS Child Abuse/Neglect Hotline (TI-2871), Tioga County Child Protective Services (TI-2902), Tioga County Child Advocacy Center (TI-2273, no phone listed)
  Jefferson: Child Advocacy Center of Northern NY (JE-9358), National Child Abuse Hotline (JE-5637)
  Reporting line and support hotlines are labeled separately ("Report abuse or neglect" vs "Talk to someone").
- "My son hits me" / "my teenage son abuses me" keep the adult safety panel, no child panel.
- Housing-hazard situations (mold, unsafe home/rental) never appear under a safety answer (they were showing for "my boyfriend hits me" in Tioga/Jefferson).
- Crisis ("don't want to be alive") answer unchanged.
## 2. Ask: child developmental / family change / respite (same code on all 3)
- autistic / developmental / special needs / IEP -> "Autism and developmental disability support" first, no child care.
- child struggling after a move, divorce, family change -> family support / keep-in-school / mental health, no child care. "move" only counts when a child is mentioned (moving costs, movies unaffected).
- caregiver / respite / "take care of my mom" -> respite and caregiver situations.
## 3. Search links: Tioga Mobile Crisis dead link (and the same staleness everywhere) -> data/search-contacts.json
- Cause: search "Website" links come from data/search-contacts.json, which was stale against the listings (TI-3780 listing was fixed, contacts still had the dead tiogacountyny.com page).
- Rebuilt from each county's own listings: stale links updated to the listing's website, cut-off ("...") / dead-domain / no-scheme links removed. No links added. Phones untouched.
  Changes: Broome 455, Tioga 141, Jefferson 149 (see <county>-contact-link-changes.csv).
## 4. Search + Ask: "food pantrie" typo
- phase20-search.js typo table gains pantrie/pantri/pantrey... -> searches like "food pantry". Ask treats the same misspellings as "pantry" (incl. "Places for that").
- tools/make_r57.py is anchor-based: if the r47 parity packet's phase20-search.js is deployed first, run make_r57.py on that file instead of shipping this copy.

## Test (Dec 14)
test_j2.py: 74,316 checks, 0 FAIL (runs each Hub's real Ask code in Node before/after; regression sentences unchanged; links; typo table; parity).
Run: python3 -I test_j2.py <packet> <dir with <county>-listings.json>

## Gaps / decisions (not filled)
- Jefferson has no NYS child abuse REPORTING hotline listing (Broome P-677 / Tioga TI-2871 exist). Needs a Jefferson listing (Frank verify, desk add), then add it to tools/child-safety-config.json and rebuild.
- Tioga Child Advocacy Center (TI-2273) has no phone in the listing.
- Jefferson's Ask data is missing 14 situations Broome has (utility shutoffs, medical rides, eviction, rent, lost job, work today...). That is why Jefferson's Ask answered "power shut off" with phone charging and "ride to the doctor" with work rides. Queued as the next build (from Jefferson's own listings).
- Exact "food pantry" plain search still ranks a past seasonal event first in Tioga (Thanksgiving baskets). Queued: demote expired seasonal listings.
- DAN DECISION (pending since Dec 13): Jefferson's Ask crisis panel shows "Jefferson Mobile Crisis (MHAST) (607) 771-8888", a 607 (Broome-area) number. Not changed here.

## Desk steps
1. Tests FAIL 0. 2. Copy 02_files/<county>/ over each tree (ask/index.html, ask/child-safety.js, data/search-contacts.json, phase20-search.js).
3. Parity check before/after; deploy all 3 same session. 4. Sally re-walk Johnny's sentences on phone width; Maxine spot-check 20 changed links.
Rollback: redeploy previous deployment per Hub.
