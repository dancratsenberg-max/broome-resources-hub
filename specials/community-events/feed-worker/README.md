# Hub event feed (Community & Live Events)

A small Cloudflare Worker on a timer, shaped like the site watcher. It reads a **hand-picked**
list of local event sources twice a day, drops new events into a **review queue**, and only
ever serves events the desk has **approved**. Approved events fill the Events calendar and the
Today door of the Community & Live Events special.

**Status: code and tests only. Not deployed. Nothing set up on Cloudflare.**

## How it works

1. **Timer** (`[triggers] crons`, about 5:23 AM and 4:23 PM Eastern) runs every source marked `on: true`
   in `src/sources.js`, one at a time.
2. **Read**: iCal first, then The Events Calendar REST (WordPress), RSS with event dates, or
   schema.org Event data on a web page. Sources with no readable feed are `leads`: never fetched,
   the desk checks them by hand.
3. **Clean up**: New York times, the town (from the address, or from the source when a feed only
   says "NY"), topic (same 12 topics as the special), free / paid / unknown. Past events and
   events more than 90 days out are skipped.
4. **Dedupe**: the same source id is never added twice. The same event from a second source
   (same day, town and title) is kept once and the second source is noted (`also_from`).
   A flyer the desk types in that matches a feed event is flagged as a likely duplicate.
5. **Review queue**: everything lands as `pending`. Nothing reaches the public list unchecked.
6. **Date-sensitive safety**:
   - If a source changes the date, time, place or name of an approved event, it goes **back to
     the desk** with a note of what changed, and leaves the public list until re-approved.
   - If an approved event in the next two weeks **disappears** from its source, it goes back to
     the desk as "maybe cancelled".
   - Past events expire off the list on every run.
   - A source that fails or returns nothing is logged and never wipes anything.

## Heads-ups from Hub Rapid Alerts (Dan, Dec 7)

`POST /api/bridge/heads-up` (signed with the `BRIDGE_SECRET` secret, HMAC over `timestamp|body`, 5-minute window).
When Dan OKs a heads-up for residents in the alerts system ("food trucks coming Thursday 10-2"), it lands here as
`origin = 'hub'`, source `hub-alerts`, one row per county, and shows on the calendar right away because Dan's OK is the
check. Set var `HUB_HEADSUPS = "desk"` to make it wait for the desk here too. `action: 'pull'` takes it down. It expires
with its day like everything else. If a feed or flyer has the same event, that row gets a "Keep one" note.
Tested end to end in `../../../rapid-alerts/test/run.mjs`.

## Flyer leads by hand

The desk page (`/desk`) has a form for flyers, posters and word of mouth (Dan's Dec 5 photos
are exactly this). A flyer is saved as a **lead**. Under the record brief's Source-Website Rule
it cannot be approved until the desk pastes the organization's own web page it was checked
against (`verified_url`). Leads can be saved without a date; they need one before approval.
The queue shows who entered it and where it was seen.

## Endpoints

| | Path | Who |
|---|---|---|
| Approved upcoming events, in the special's own event shape | `GET /api/events` (`?county=broome\|tioga\|jefferson`) | Public |
| Same as a calendar people can subscribe to | `GET /events.ics` (`?county=`) | Public |
| Review page | `GET /desk` | Desk |
| Queue | `GET /api/desk/queue?status=pending\|approved\|rejected\|expired\|all&source=` | Desk |
| Sources and last fetch | `GET /api/desk/sources` | Desk |
| Approve (with fixes) / turn down / fix | `POST /api/desk/events/:id/approve\|reject\|edit` | Desk |
| Enter a flyer lead | `POST /api/desk/flyer` | Desk |
| Fetch now | `POST /api/desk/run` `{ source? }` | Desk |

Desk calls need `Authorization: Bearer <DESK_KEY>` (a Worker secret). The desk page keeps the
key in the browser tab only. Reviewer name goes in `X-Desk-Name` and is saved on each approval.

## Starter source list (checked Dec 7, 2026)

| Source | County | What we found | Set to |
|---|---|---|---|
| Coburn Free Library, Owego | Tioga | WordPress + The Events Calendar, **iCal works** (stable ids) | **on** (ical) |
| Roswell P. Flower Memorial Library, Watertown | Jefferson | WordPress + The Events Calendar, **REST feed works** (104 upcoming, venue + cost) | **on** (tec) |
| SUNY Jefferson | Jefferson | iCal subscribe link on the calendar | off until the desk picks categories (mostly board meetings, admissions, away games) |
| Broome County Public Library | Broome | Drupal event pages, no iCal/RSS (`/events/feed` is 404) | off; turn on as `jsonld` if event pages carry schema.org data, else leads |
| Binghamton University | Broome | Custom calendar app, no feed link | leads |
| Vestal Public Library | Broome | Wix, no feed | leads |
| WSKG Community Calendar | Broome | Anyone can submit, so it is a **lead source**, not an organization's own site | leads |
| SUNY Broome | Broome | No public events calendar found | leads |

Honest gap: Broome has **no** source with a clean feed yet among the ones checked. Next to check
(not done yet): the Forum / Broome Arena, Anderson Center (BU), Roberson Museum, Phelps Mansion,
Bundy Museum, Broome County Parks, Endicott Performing Arts Center, Your Home Public Library
(JC), George F. Johnson Library (Endicott), Tioga County Tourism, Waverly Free Library,
Watertown Recreation, 1000 Islands region calendar. Adding one is one line in `src/sources.js`.

## Hooking it to the special

`index.html` and `preview.html` now ask `/api/events?county=broome` (or `window.BRH_EVENTS_FEED`
if set) after drawing the page, and add any approved events that aren't already there. If the
Worker isn't there, nothing changes. Two ways to connect it when it goes live:
- route the Worker on the site's domain at `/api/events*` and `/events.ics`, or
- set `window.BRH_EVENTS_FEED = 'https://brh-events.<account>.workers.dev/api/events?county=broome'`.

Tioga and Jefferson sites use the same Worker with `?county=tioga` / `?county=jefferson`.

## Run the tests

```
node test/run.mjs      # Node 22+, no installs. 23 checks. No network: fetch is faked.
```
Fixtures in `test/fixtures/` are trimmed copies of the real Coburn iCal and Flower Library feeds.

## Deploy (only with Dan's OK, on his Cloudflare)

See the top of `wrangler.toml`: create the D1 database, load `schema.sql`, set `DESK_KEY`, deploy.
Free tier is plenty (2 runs a day, a few hundred rows).

## Known limits

- Repeating iCal events written as one RRULE show only the first date. Both live starter feeds
  list each date separately, so this doesn't bite yet.
- Topic and free/paid are guesses from words; the desk can fix them on the review page.
- `jsonld` reads only the page given, not every event page it links to.

## The Pulse news channel (added Dec 9, ready to switch on)
Broome Pulse / Tioga Pulse / Jefferson Pulse now run inside this same Worker (`src/news.js`).
- **One timer** (`*/15 * * * *`) replaces the two old ones. The code reads New York time, so
  daylight time never moves anything: events at ~5:15 AM and ~4:15 PM, Pulse editions at 6 AM,
  noon and 5 PM, weather alerts every 15 minutes. One timer instead of several also
  keeps the account's count of cron triggers low (free accounts have a small cap).
- **No desk step** (Dan's ruling): headlines from the tied-in feeds in `NEWS_SOURCES` go up on
  their own, headline + newsroom name + link, never the article. Mixed feeds (Gray sister
  stations, AP wire) keep only stories that name the county or a town; national news only with a
  big-event word (`BIG_EVENT_WORDS`). The desk can still hide one item.
- **Last good edition stays up** if every source for a county fails; weather keeps its last alerts.
- **Sunday spotlight** rotates by week: athlete of the week (only one a newsroom named) / event
  coming up / county announcement / local business (`SPOTLIGHT_LIST`, optional).
- **Classifieds**: one store (`classifieds` table) for the Pulse classifieds, the Volunteering
  page's open requests (`type=vol,hand`) and the Jobs page (`type=job`). People send by email;
  the desk posts with one call. Jobs need pay shown; home addresses are refused in neighbor asks,
  free stuff, pets and thank-yous. Jobs expire 21 days, volunteer asks 30, the rest 14.

Routes: `GET /api/pulse?county=`, `GET /api/classifieds?county=&type=`;
desk (DESK_KEY): `GET /api/desk/news?county=`, `POST /api/desk/news/:id/hide|show`,
`POST /api/desk/pulse/run {county?, edition?}`, `POST /api/desk/classifieds {county,type,title,town,body,contact}`,
`POST /api/desk/classifieds/:id/down`.

### To switch it on (whoever holds Cloudflare: the desk / builder)
1. Add the new tables to the live database: `wrangler d1 execute brh-events --remote --file=schema-pulse.sql`
2. Deploy this folder: `wrangler deploy` (wrangler.toml already has the one 15-minute timer).
3. Fill the first edition now instead of waiting: `POST /api/desk/pulse/run` with the desk key.
4. Point the Pulse page at `https://<worker>/api/pulse?county=broome` (and tioga, jefferson).
Tests: `npm test` (23 event checks + 10 Pulse checks, no network).

## Daily comic: "Down the Block" (added Dec 9)
`src/comic.js`. Original cast (Rosa, a retired school-bus driver; Dev, a teen at the library
desk; Walt, a snowplow driver who's always wrong about the weather). Family-friendly, local, no
alcohol theme. At ~5:30 AM New York time the timer asks Workers AI (free-plan model, set by
COMIC_MODEL) for a 3-panel script; it's checked (shape, length, cast, a never-list of words) and
drawn as SVG from fixed character drawings. Two bad tries = a hand-written bank strip runs.
Cost: a few hundred of the 10,000 free Workers AI neurons a day, so $0 on the free plan.
Public `GET /api/comic`, `GET /comic.svg?date=`; desk `POST /api/desk/comic/pull` swaps today's strip.
Needs the `[ai]` binding in wrangler.toml (already added).
