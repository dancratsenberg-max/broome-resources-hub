# SQ-M15 — Events: finished events stop showing as "Happening today" (r87, Maxine MX-474 / MX-475), Dec 14 — Broome

BEFORE: late Sunday, "Happening today" and "This weekend" still listed Breakfast with Santa (ended noon) and Holiday High Tea
(ended 4 p.m.). The page only compared dates, never the listed end time. "Today" was also the phone's own date.
AFTER (02_files/broome/assets/events.js, built ON SQ-M7's file):
- An event whose listed end time has passed today drops out of Happening today, Today, This weekend, Next 7 days and All
  upcoming. Multi-day and select-date events still show for their later days. Today = New York date and time.
- An event with no end time listed is never guessed at; it stays (Christmas Village — see desk CSV).
- Month calendar, Save, Share an event, the approved-events feed: unchanged.
TEST: TZ=America/New_York node test_r87.js <this folder> -> 20 checks, 0 FAIL (includes the old file reproducing the bug).
  On a UTC machine: 19 checks, 0 FAIL (the old-file sanity check needs a New York clock).
DESK: 04_desk/DESK-events-r87.csv (Holiday Craft Corner end time for Frank to confirm; Christmas Village per-day hours;
  Tioga/Jefferson have no events page script — Engineering parity).
DEPLOY: desk, Broome only (Tioga/Jefferson don't have this file). Nothing deployed by Sarge.
