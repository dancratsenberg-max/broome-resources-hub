# SQ-SAFE1 (r92) — Safety & Crisis Help build order, all three Hubs

From: Sarge. For: the desk (Deeds). Built Mon Dec 14, 2026 from "FOR SARGE — Safety build order — Dec 14, 2026.md".
Status: TESTED, NOT DEPLOYED. Dan's go to deploy it for review: Dec 14, 3:15 PM. Live Safety pages checked unchanged since this morning, so nothing newer gets overwritten. The desk deploys. Masters were not read for writing and not changed.

## What to deploy
One file per Hub, nothing else:

| Hub | File in this packet | Goes to |
|---|---|---|
| Broome | 02_files/broome/topics/safety-and-crisis-help.html | /topics/safety-and-crisis-help.html |
| Tioga | 02_files/tioga/topics/safety-and-crisis-help.html | /topics/safety-and-crisis-help.html |
| Jefferson | 02_files/jefferson/topics/safety-and-crisis-help.html | /topics/safety-and-crisis-help.html |

* Built on SQ-T1 (r71). Deploy SQ-T1 first or in the same session: this page needs T1's signin-bar.js (Sign in left, one Support) and hub-data.js (rail pictures). On its own, the page still works; Support would still show twice until T1 is in.
* deploy_county.py, all three Hubs in the same session. No dashboard zip deploys.
* Rollback: put SQ-T1's file for that page back. Nothing else changes.

## What changed (build order item by item)
1. Call strip: the first thing under the top bar, Safety page only. Four big tap tiles: Call 911 · Call 988 / Text 988 · Text HOME to 741741 · Call 211. Same links as the homepage crisis block (tel:911, tel:988, sms:988, sms:741741?body=HOME), plus tel:211. These numbers appear nowhere else on the page. The homepage is unchanged and has no banner.
2. Smaller header: the river picture is off. The Before-you-go banner, the second Speak and the scope dropdown are hidden. (The page already hid the old duplicate brand, Access, language and tools row.) Sign in stays in the left corner (SQ-T1), now a quiet dark pill instead of gold. Support shows once (SQ-T1 bar). Speak shows once (the top bar). My List and My stuff use the same pill style. Quick Exit is untouched. The Spanish line stays under the bar, on a dark backing.
3. Lettering: the emblem is bigger (52px). The Hub name and the page title are black on a light backing. The page background itself is SQ-B1 (universal backgrounds); that package still needs deploying. Rail tools all have pictures (SQ-T1, plus the urgent tool).
4. Before you go: the banner is gone. The tool stays in the right rail on all three Hubs.
5. Search: the Category / Whole Hub dropdown is gone and Refine stays. A gold Search button is inside the box, with Ask the Hub beside it in the same gold. One plain line underneath: "Search: type a word to find listings on this page. Ask the Hub: type your question in your own words." The top bar's own Ask pill is hidden on this page, so Ask appears once.
6. Cards: urgent first. Lines with a phone that say 24-hour, hotline or crisis come first, local before national, then by topic. Every card face has a tap-to-call button (up to three numbers, with extras like "opt3" or "ext. 23373" kept). A card with no number on file says so and points to the call buttons at the top.
   * Numbers filled in: Abuse and Neglect Hotline 1-855-373-2122 (24/7; Justice Center's own site plus Erie County's page). Adult Protective Services 607-778-2635 and Elder Abuse Outreach 607.778.2411 (from the masters). BU VARCC: VARCC's own page lists no VARCC number and links CVAC, so the card shows CVAC's 24-hour line.
   * Tioga Crisis Outreach / Mobile Crisis: 607-687-4000 (Mon–Fri 9–5) and 607-687-1010 (after hours; ask for the on-call mental health crisis social worker). Sources: Tioga County Mental Hygiene's own pages, OMH's Tioga guide and 211.
   * Every card whose phone field held a sentence, a mailing address or nothing now shows its master phone (data of record). The original text stays inside the card.
   * Duplicates are folded into one card, with the others listed inside as "Also listed as": Red Cross ×3 (Broome), Family Violence Prevention Council ×3, Legal Aid DV/SA/Stalking (Binghamton + Utica office), Red Cross ×2 and Trevor ×2 (Tioga), Red Cross ×3, DoD SAFE ×2, Fort Drum SHARP ×2 and Victims Assistance Center ×3 (Jefferson).
   * "Advocacy Services ×2" are two different organizations: RISE (Broome), and NAEYC in Washington DC, which is not a safety resource. NAEYC is hidden, not merged.
7. Topic rail: the "topics" count now equals the rows in the rail (Broome 10 = 10). The list inside each open topic is urgent first too (it was A–Z). No more "We don't have them yet". An empty topic says "Where to turn" and opens to real routing:
   * Emergency transportation (all three): the 911 button, Medical rides (labeled as scheduled rides, not for emergencies), the 211 button.
   * Broome Sexual assault support: CVAC's 24-hour line 607-722-4256, then the 988 button.
   * Each also has a "Tell us what's missing" button.
8. The bottom-left icons (Delete this website / Forget / Empty cache / Show history) are not in any Hub file on any of the three Hubs. They come from a browser extension in the browser used for the walk (a Click&Clean-type add-on). Residents don't see them. There is nothing to remove on the site.
9. Contrast: the breadcrumb, counts, Spanish line, "how to search" line, card text and rails sit on a dark backing. The search box is light with a dark placeholder. Measured at 4.5:1 or better over white, beige, blue and black. Plain and Night views reset these. Rails stick in place on wider screens; on phones it's one column with no empty side columns.
10. "Tell us what's missing" is a real button: under the topic rail and inside every empty topic, linking to Contact & Corrections. The urgent tool now reads "A bed tonight, heat, food, money, safety or medical: places to call. Call first to check who is open." No more "red urgent lane". It sits above the fold (in the strip) and first in the rail, on all three Hubs. It links to Find My Situation's urgent-needs lane, which exists on all three; help-right-now.html exists only on Broome.
11. Poison Control 1-800-222-1222 (24/7, free, Upstate NY Poison Center) is first on Poison control on all three:
    * Broome P-973 (was on no Safety shelf)
    * Tioga TI-1999 (the desk note text is replaced)
    * Jefferson JE-10364 (its shelf was empty; the master has only the 315-464-7078 office line)
    CVAC holds 71 Robinson Street (P-070, P-919; P-1010's address field held research notes). The CVAC text line 607-725-8196 is labeled "answered by the next business day" and is never shown as a call. The 24-hour crisis line is listed first.

KEEP list intact: Quick Exit (top bar + floating), Access, the 14-language selector, the Spanish line, large targets (call buttons are 44px or taller, strip tiles 52px or taller), skip-to-content (still first on the page).

## Johnny's Safety audit and Runt's Dan-approved placement audit, merged (Dec 14 evening)
* Same record, second topic. Picking the topic shows these cards, and they still appear once in All listings:
  * Broome Sexual assault support now carries:
    * CVAC P-070
    * CVAC's Rape Crisis Services P-25834 (master-only until now)
    * SAFE Project P-26019
    * Guthrie Lourdes SAFE P-1752
    * RAINN P-767
    * NYS DV & Sexual Violence Hotline P-183
    * Legal Aid DV/SA/Stalking P-25821
    * BU VARCC P-866 and NYS Police Campus unit P-864 (campus)
    * DoD Safe Helpline P-1031 (military)
  * Tioga adds A New Hope Center TI-1162. Jefferson adds Victims Assistance Center JE-3127, plus JE-9399 and JE-9586 from the masters.
  * Broome Mobile crisis adds P-26580 and P-26584. Broome DV services adds RISE P-219; the shelter location stays confidential.
* Held back, pending the check Johnny asks for:
  * P-1035 NYSCASA (coalition role)
  * P-26018 (its master says Elder Abuse Issues)
  * P-20336 (CVAC duplicate of P-070, until the desk settles it)
  * P-394 / P-393 / P-17022 / P-26586 (MHAST/CPEP mobile crisis records; Sally lane)
  * JE-9844 (Legal Aid, Utica address: service-area check)
  * JE-9516 / JE-9409 (no master row readable)
* Poison: Tioga now shows TI-4021 Upstate NY Poison Center first, with TI-1999 folded into it. P-27128 duplicates P-973 in Broome's masters; desk merge.
* Order: training, courses, donations, smoke alarms, speakers bureau, impact panels, fire departments and search-and-rescue now sit below urgent help. Military- and campus-only lines (Fort Drum, SHARP, DoD, campus) come after civilian help at the same urgency. Where the record says who a line is for (Broome DoD, campus police unit, BU VARCC), the card face says it; the Jefferson Fort Drum/DoD records have no such text (desk list). Ambulance cards say "In an emergency, call 911" (their numbers are office lines).

## Hidden on the Safety page only (masters untouched; listed in the DESK csv)
* Broome, out of area: P-25661 (AHRC NYC), P-18870, P-20519, P-20537, P-20562 (Jefferson County EMS), P-1300 (Sidney, Delaware County).
* Broome, not a safety resource: P-26912 (NAEYC, Washington DC).
* Tioga, misfiled on Domestic violence: TI-4528 Social Security survivor benefits.

## Checks run (all pass)
* tools/test_r92.js: 1334 checks, 0 failures. Covers:
  * the strip's links, and crisis numbers appearing only in the strip
  * Quick Exit and the protected scripts unchanged
  * every card face has a call button or a where-to-turn line
  * every number traced to that county's own record or a sourced fix; no Broome number on Tioga or Jefferson
  * Poison Control first on all three; CVAC address and text label
  * urgent-first order, no duplicate names on a topic, the count matching the rail
  * the tools rail the same on all three Hubs; contrast
* tools/smoke_r92.js: 225/0. Also checks picking a topic and the rail list order. Runs the page's own card(), results(), renderStats() and renderShelves() with r92 on each county's live Safety data (crawled Dec 14).
* tools/check_r92_rest.py: with the r92 insertions removed, each page is byte-for-byte the SQ-T1 file.
* Rebuild from scratch: python3 tools/make_r92.py <SQ-T1 02_files> <this packet>.

## Needs a person
* Sally: phone-width re-walk on all three Hubs.
  * Is a listing or "Start here" above the fold under the strip?
  * Black lettering readable?
  * Which button was "dead"? Every link on all three pages answers 200; I could not find it without a browser.
* Sally: MHAST CFTSS Mobile Crisis / Mobile Crisis Intervention / Crisis Intervention (P-26580, P-26584, P-26582). MHAST's own site lists no number for them. They route to the strip for now.
* Desk SAFETY: P-26254 "Peer Support Warmline" shows 607-771-8888, which MHAST's own site calls its main office (M–F 8:30–4:30). The site lists the warm line as 607-240-7291 (24/7). That's one source, so it wasn't added. The page labels 771-8888 as the main office.
* Engineering: "Show me around" is not on topic pages; that's a shell change.
* Desk: DESK-safety-r92-listing-changes-dec14.csv has the master updates these page fixes point to, with sources.
