// The hand-picked source list. Only sources on this list are ever fetched.
// Adding or removing one is the desk's call (same as Dan's other selective rulings).
//
// kind:
//   ical   - an iCalendar feed (.ics). Best: has a stable UID per event.
//   tec    - WordPress "The Events Calendar" REST API (/wp-json/tribe/events/v1/events).
//   rss    - an RSS feed whose items carry event dates (ev:startdate, xCal, etc.).
//   jsonld - a web page with schema.org Event data inside <script type="application/ld+json">.
//   leads  - no feed we can read. Not fetched. The desk checks the page by hand
//            and enters anything worth listing as a flyer/lead.
// on: false = listed but not fetched yet (needs a desk check first).
// checked: what we saw on the date given, so the desk knows how sure we are.

export const SOURCES = [
  // ---------- Broome ----------
  { id: 'bcpl', name: 'Broome County Public Library', county: 'broome', town: 'Binghamton', topic: 'library',
    kind: 'jsonld', url: 'https://www.thebcpl.org/events/list', on: false,
    checked: '2026-12-07: Drupal 11 event list at /events/list, one page per event (/event/<name>-<id>). No iCal or RSS link found; /events/feed is 404. Turn on after checking that event pages carry schema.org Event data; otherwise keep as leads.' },
  { id: 'bu', name: 'Binghamton University events calendar', county: 'broome', town: 'Vestal', topic: 'shows',
    kind: 'leads', url: 'https://www.binghamton.edu/apps/calendar/', on: false,
    checked: '2026-12-07: custom calendar app (/apps/calendar/event/details/be-####). No feed link on the page. Ask BU web team whether an iCal export exists; until then, leads only. Mostly campus-only events, so the desk should pick public ones.' },
  { id: 'vpl', name: 'Vestal Public Library', county: 'broome', town: 'Vestal', topic: 'library',
    kind: 'leads', url: 'https://www.vestalpubliclibrary.org/', on: false,
    checked: '2026-12-07: Wix site, events posted as blog posts and a Google appointment page. No feed. Leads only.' },
  { id: 'wskg', name: 'WSKG Community Calendar', county: 'broome', town: '', topic: '',
    kind: 'leads', url: 'https://wskg.org/community-calendar', on: false,
    checked: '2026-12-07: Brightspot calendar that anyone can submit to (/community-calendar/events/create), so it is a lead source, not an organization\'s own site. Leads only.' },
  { id: 'sunybroome', name: 'SUNY Broome', county: 'broome', town: 'Binghamton', topic: '',
    kind: 'leads', url: 'https://sunybroome.edu/', on: false,
    checked: '2026-12-07: /events/ redirects to an event-planning page, no public calendar found. Leads only.' },

  // ---------- Tioga ----------
  { id: 'coburn', name: 'Coburn Free Library', county: 'tioga', town: 'Owego', topic: 'library',
    kind: 'ical', url: 'https://coburnfreelibrary.org/events/?ical=1', on: true,
    home: 'https://coburnfreelibrary.org/events/',
    checked: '2026-12-07: WordPress + The Events Calendar. iCal feed works (text/calendar, ~20 upcoming events, stable UIDs). Many events say LOCATION:NY only, so the town comes from this list.' },

  // ---------- Jefferson ----------
  { id: 'flower', name: 'Roswell P. Flower Memorial Library', county: 'jefferson', town: 'Watertown', topic: 'library',
    kind: 'tec', url: 'https://www.flowermemoriallibrary.org/wp-json/tribe/events/v1/events?per_page=50', on: true,
    home: 'https://www.flowermemoriallibrary.org/events/',
    checked: '2026-12-07: WordPress + The Events Calendar. REST feed works (104 upcoming events, venue + cost + categories). iCal also at /events/?ical=1.' },
  { id: 'sunyjefferson', name: 'SUNY Jefferson (Jefferson Community College)', county: 'jefferson', town: 'Watertown', topic: '',
    kind: 'ical', url: 'https://events.sunyjefferson.edu/page/ical/?keywords=&sc=&sl=', on: false,
    home: 'https://events.sunyjefferson.edu/',
    checked: '2026-12-07: calendar has an iCal subscribe link (/page/ical/). Mostly board meetings, admissions and away games, so keep OFF until the desk picks which categories count (home games and public workshops).' },
];

export const COUNTY_TOWNS = {
  broome: ['Binghamton', 'Johnson City', 'Endicott', 'Vestal', 'Endwell', 'Conklin', 'Kirkwood', 'Port Crane', 'Chenango Bridge', 'Chenango Forks', 'Deposit', 'Dickinson', 'Harpursville', 'Windsor', 'Whitney Point', 'Lisle', 'Maine', 'Union', 'Fenton', 'Sanitaria Springs', 'Castle Creek', 'Glen Aubrey'],
  tioga: ['Owego', 'Waverly', 'Apalachin', 'Candor', 'Newark Valley', 'Spencer', 'Nichols', 'Berkshire', 'Richford', 'Barton', 'Tioga Center', 'Lockwood'],
  jefferson: ['Watertown', 'Carthage', 'Clayton', 'Alexandria Bay', 'Cape Vincent', 'Sackets Harbor', 'Adams', 'Dexter', 'Brownville', 'Black River', 'Evans Mills', 'Philadelphia', 'Theresa', 'Chaumont', 'Henderson', 'Fort Drum', 'Mannsville', 'Belleville', 'Ellisburg', 'Antwerp', 'LaFargeville', 'Calcium', 'Glen Park', 'Herrings', 'Deferiet', 'West Carthage'],
};
