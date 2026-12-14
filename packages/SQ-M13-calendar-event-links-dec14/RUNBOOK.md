# SQ-M13 — Community Calendar: exact event links + honest phone-calendar export (r83, Maxine MX-053 / MX-057 / MX-138 / MX-147), Dec 14

BEFORE: no way to send someone one event — copying the address reopened on today, "More on the Hub" opened the generic list.
"Add to phone calendar" had no time zone and invented a 1-hour end when none was listed (Dec 17 Diverse Abilities: 1-2 p.m.;
the library says 1-3). Two shows sharing an id on one day (Broome's 2:00 and 7:00 Nutcracker) both exported 7:00.
Start times like 9:30 dropped to all-day.
AFTER (02_files/<county>/assets/community-calendar.js — same file on all 3 Hubs):
- Each event has "Copy link": /calendar/?d=YYYY-MM-DD&ev=<id>&t=<start>. The calendar opens on that date with the event outlined
  and focused. If the event is no longer on that date, it says so. If copying is blocked, the link is shown to copy by hand.
- Phone calendar: New York time zone on every timed event; end time only when one is listed (otherwise "End time not listed -
  check with the organizer."); each show exports its own time; 9:30-style times kept. All-day events unchanged.
- Bad or unsafe link values are ignored (opens on today, as before). Quick Exit, private My List calendar, everything else unchanged.
TEST: node test_r83.js <this folder> -> 32 checks, 0 FAIL (runs the new file on a stub page with Dec 14 live data).
DESK: 04_desk/DESK-calendar-r83.csv (Nutcracker shared id; Dec 17 end time for Frank to confirm; 87 Broome events missing end times).
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge.
