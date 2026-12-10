# Community & Live Events special (mockup, Dec 6, 2026)

Not deployed. Built for Dan's full-site rebuild. Live site untouched.

## Files

| File | What it is |
|---|---|
| `index.html` | Live-ready page. Links `/assets/hub-glass.css` (Scott's locked spec). |
| `preview.html` | Same page with the CSS inlined, for previews. |
| `data-events.json` | The 95 events on the live Events Calendar on Dec 6, with resident topics, town and a free flag. One list feeds every view. |
| `tools/live-events-2026-12-06.json` | Raw rows parsed from the live `/events-calendar.html` (Firecrawl, Dec 6). |
| `tools/build_events_data.py` | Turns the raw rows into `data-events.json` (`python3 -I build_events_data.py IN OUT`). |

## What it merges

- County Info & Today (`/today.html`): today's events, open-today listings, weather, radio, news and sports tabs, What's Open, Trash, Report a Problem.
- Events Calendar (`/events-calendar.html`) and the Upcoming Events tool (`/tools/upcoming.html`).
- Month calendar (`/apps/tools/community-calendar-gemini-nov26.html`, Drive `brh-calendar.html` 1dBWtcbz07DW5IKCvoBORzMusHBa0nRNz). **Not wired today:** its `publicEvents` array is empty, so it shows no events. Feed it `data-events.json`.
- §27 Community Information & Media (radio, TV, papers, alerts, public calendars, historians) and dated items from §24 Holiday & Seasonal Help.

## Four doors

1. Today in the county 2. Events calendar (When: today, tomorrow, weekend, 7 days, all, pick a day · Time: morning, afternoon, evening · Free only · Town · list or day-and-time view) 3. Radio, news & sports (incl. local TV) 4. Share an event (form + snap-a-flyer slot).

## Data problems found on the live calendar

- Black Bears hockey (7 games) and the Harlem Globetrotters are filed as "Arts". Fixed to Sports in the build script.
- Black Bears Jan 9 shows 18:59. Set to 19:00 in the build script; confirm with the arena.
- Live Today page lists Faithful Feast (2nd Sunday) as open on Dec 6, the 1st Sunday, and fills "open today" with stores.
- "Some event records could not be displayed" on the live calendar.

## Rules followed (desk record brief, Dec 6)

Flyers stay leads until graded on the organizer's own site. No tile counts. Empty topic reads "We don't have these yet". No crisis content here. Save to My List goes through `window.BRHMyList` on the live site.

## Free plumbing proposal (nothing set up)

- GitHub Actions nightly: pull organizers' own feeds, drop past events, open a PR; new rows wait as leads for the desk.
- Cloudflare Worker + D1 (free tier): event posts and flyer uploads into the existing Community Groups review queue (new `event` type); hourly cron for National Weather Service forecast; `/events.ics` subscribe feed.
- Radio, TV and sports stay links. No hosted streams.

## Event feed Worker (Dec 7)

`feed-worker/` holds the timer-run Worker Dan asked for: hand-picked sources, review queue,
flyer leads by hand, public `/api/events` + `/events.ics` of approved events only. See
`feed-worker/README.md`. The page now merges approved feed events in when the Worker answers;
otherwise nothing changes. Not deployed.
