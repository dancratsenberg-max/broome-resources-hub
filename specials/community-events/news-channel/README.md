# Broome Pulse / Tioga Pulse / Jefferson Pulse: the Hub's local news channel (design, Dec 9 2026)

**Status: Dan approved the look (Dec 9). The updater is built and tested in ../feed-worker (src/news.js), ready to switch on; not deployed from here.** Dan said Dec 9 "I'm definitely going to have
you make that news channel" and answered the four calls (below). Building waits for the build
thread to pick it up; nothing is deployed from here.

## Dan's rulings (Dec 9, 2:28 AM UTC)
1. **No desk check.** Headlines from tied-in sources (station/paper/team/league feeds) go up
   automatically. "That's just another bottleneck."
2. **County-relevant only.** Crime and court stories from the real news sources are fine.
   National news shows only for major events ("COVID-level"); the Worker drops national/wire items
   unless they mention the county or a big-event word list the desk can edit.
3. **Names:** same name per county with "Pulse" at the end: Broome Pulse, Tioga Pulse,
   Jefferson Pulse.
4. **Sunday spotlight** (Dan, 2:30 AM UTC): keep it as a weekly feature on local businesses,
   events or high school students, e.g. Athlete of the Week like Jefferson County has. Design:
   rotates each Sunday (athlete / local business / event coming up / local group), filled
   automatically. Athletes only when a station, paper or school has named them (we link their
   story, never pick a minor ourselves); businesses and groups from Hub listings (neutral rotation,
   no paid placement); events from the brh-events feed. Dan (2:31 AM UTC): the county highlights
   things too (e.g. the new warming/overnight shelter); county announcements count as a spotlight
   and news source.

## What Dan asked for (Dec 9)
The news feed is a standout part of Community & Live Events, next to upcoming events: "our own
news channel", pulling about 3 times a day from news stations, local radio, Facebook and other
sources, covering sports, high school and college.

## Where it sits
Community & Live Events gets a third door, **Broome Pulse**, between Events calendar and Share an
event. (It replaces the old "Radio, news & sports" door and keeps everything in it: 13 radio
stations, 4 TV stations, papers, alerts, team links.) The Today door shows the Pulse's top three
quick hits. Tioga and Jefferson get the same page as Tioga Pulse and Jefferson Pulse.

## The page, top to bottom (phone)
1. Masthead, edition badge, "Updated 12:05 PM · next update 5 PM".
2. Edition switch: Morning 6 AM / Noon 12 PM / Evening 5 PM.
3. Quick hits strip (swipe): weather alert, roads, school closings, a score.
4. Channel chips (sticky): Everything, Top stories, Sports, Schools & college, From local groups,
   Listen & watch, Coming up.
5. "Before you head out" (Pulse spec's Morning Drive): weather, one road item, one helpful Hub find.
6. Top local stories: source, topic tag, headline, our one-line summary, "Read the full story".
7. Scoreboard: High school / College / Local teams.
8. Schools & college: closings card (turns gold on storm days), college news.
9. From local groups: Facebook finds from Runt's three-a-day sweeps (Job 30). The Worker can't
   read Facebook, so these come in through Runt, then post.
10. Listen & watch: radio and TV cards.
11. Coming up this week: from the event feed Worker (approved events only).
12. Sunday spotlight: rotating weekly feature (Athlete of the Week / business / event / group).
13. Send the Hub a news tip or flyer (goes to the desk's lead form).

## Sources (Runt's News Hunt Round 2 folded in, Dec 9)
Runt's pile (Drive: "News Hunt Round 2" Broome / Tioga / Jefferson, 65 new + 58 from Round 1 =
123 candidates, none website-verified by him) plus the feeds I checked. **Auto** = the Worker
reads it 3x a day and posts it with no desk step (Dan's ruling 1). **Runt** = can't be read by a
machine; comes in through Runt's sweeps. **Check** = promising, feed not found yet.

### Checked and working (auto)
| County | Source | Feed |
|---|---|---|
| all | NWS weather alerts | api.weather.gov/alerts/active?zone=NYC007 / NYC107 / NYC045 (every 15 min) |
| Broome | WIVT NewsChannel 34 (+ sports) | binghamtonhomepage.com/feed/ , /sports/feed/ |
| Broome | WBNG 12 | wbng.com/arc/outboundfeeds/rss/?outputType=xml (mixes Gray sister stations: county filter) |
| Broome | WICZ Fox 40 | wicz.com/search/?f=rss |
| Broome | WNBF News Radio | wnbf.com/feed/ |
| Broome | Binghamton Bearcats | binghamtonbearcats.com/rss |
| Tioga | Morning Times (Sayre) | morning-times.com/search/?f=rss&t=article (heavy AP wire: county filter) |
| Jefferson | WWTI ABC50 | informnny.com/feed/ (AP national mixed in: county filter) |
| Jefferson | WWNY 7 | wwnytv.com/arc/outboundfeeds/rss/?outputType=xml (Gray mix: filter) |
| Jefferson | NNY360 / Watertown Daily Times | nny360.com/search/?f=rss&t=article (local, incl. high school roundups, blotters) |
| Jefferson | Section III athletics (Frontier League) | section3.org/rss.aspx (works) |
| Broome | Broome County government announcements | broomecountyny.gov/feed/ (RSS works: health dept, county news, also civil-service exam notices to filter out) |
| all | Events | brh-events Worker (deployed by the desk Dec 8) |

### Not working / left out
| Source | Result |
|---|---|
| WSKG | wskg.org/index.rss exists but is empty |
| Section IV (Broome/Tioga high school) | sectionivathletics.com is the right site (Runt) but /rss.aspx is 404; section4.org doesn't resolve. Use station sports feeds + Valley/Tioga Sports Report via Runt |
| Valley Sports Report | /feed/ is 404 |
| Binghamton University news | binghamton.edu/news/feed/ is 404 (B-line and Pipe Dream still to check) |
| Reddit r/Binghamton | 403 to automated reads |
| NewsXR / MyBroome Now | AI-assembled and stale since Aug (Runt): left out |

### Still to check (from Runt's list)
County governments: Tioga (tiogacountyny.com) and Jefferson (co.jefferson.ny.us) announcement feeds.
Broome: OurSports Central (Rumble Ponies, Black Bears releases), Spectrum News 1 Southern Tier,
Press & Sun-Bulletin, B-line / BingUNews, Pipe Dream, SUNY Broome Hornets, WSQX/WHWK/WINR,
Greater Binghamton Business Journal. Tioga: Owego Pennysaver, Tioga County Courier, WEBO, Choice
102/WAVR, Tioga County Sports Report, Southern Tier Sports Report. Jefferson: Newzjunky,
ClickNNY (incl. Jefferson high school scores page), Watertown Post, SUNY Jefferson newsroom and
Cannoneers, FPHL / Watertown Wolves, Spectrum News Watertown, WWNY via Gray filter.

### Through Runt (Facebook)
Runt's Job 30 News Sweep already runs ~6:30 AM, noon and 6 PM, reading Facebook groups and pages
(Broome 20 / Tioga 19 / Jefferson 24 join candidates; pages like WBNG, Rumble Ponies, Valley Sports
Report, Tioga Downs, Newzjunky, Watertown NY Weather). His finds feed "From local groups". Fort
Drum spouse groups are closed: left out.

## Update times
6:00 AM, 12:00 PM, 5:00 PM Eastern. NWS alerts every 15 minutes (cheap, and they matter).
Cron in UTC drifts an hour with daylight time; the Worker should check the New York hour instead
of trusting UTC, so it doesn't land at 5 AM in winter (the Pulse spec's known issue 3).

## Plumbing (proposal, not built)
What exists on Cloudflare (read-only check, Dec 9): Workers `brh-events` (created Dec 8),
`hub-site-watcher`, `broome-resources-hub`; D1 `brh-events`, `brh-community`, `hub-site-watcher`,
`brh-submissions`; KV `broome-hub-misses`, `broome-hub-events`. **No Pulse Worker or PULSE_DATA
KV exists yet.**

Recommendation: grow `brh-events` instead of a new Worker. It already has the cron, D1, the desk
review page and an RSS/iCal parser with no outside libraries (the Pulse spec's rss-parser and
node-ical were untested in Workers, and GitHub Actions was blocked on Dec 3). Add a `news` table
and three crons; headlines from the tied-in feeds publish automatically as links (Dan's
ruling), with a county filter and the big-event word list for national items. Serve `/api/pulse?county=` with the
current edition, keeping the last good edition if a source fails.

## Calls for Dan: answered Dec 9 (see Dan's rulings at the top)
Nothing open.

## Classifieds (Dan, Dec 9: "like a real paper")
Types: Help wanted (jobs), Volunteers needed, Neighbor needs a hand, Free stuff, Lost & found pets,
Yard & rummage sales, Thank-yous. Left out on purpose: rentals, selling items for money, personal
ads (scam magnets). Sent in by the same mailto form the Volunteering page already uses, to the
county inbox, subject "Classified: <kind>". The desk gives it a quick look and posts it once; it
shows in the Pulse and, for volunteer asks and jobs, on the Volunteering and Jobs pages too
(`/api/classifieds?type=`). Expiry: jobs 21 days, volunteer asks 30, the rest 14.

## Fun (optional)
Daily comic slot (Dan's own comics from the Rambling Thoughts book site; the Oct 27 book notes list a
banked "daily comic" feature, but no comic files were found in Drive and the book site has no comic
page now), On this day in the county (local history), trivia. No horoscope: it needs a paid feed or
made-up text and isn't local.
