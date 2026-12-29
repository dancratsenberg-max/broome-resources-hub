"""Launcher fill (Sarge, Dec 29, 2026; Hollis's finding): live apps under /apps/ that the /apps/ page did not link.
Adds one marked block per county, only for files that exist and are not already linked. Re-runnable."""
import os, re, html
M = '<!-- launcher-fill -->'
G = [("Housing &amp; moving", [
  ("tools/move-in-money-calculator.html", "Move-In Money Calculator", "Estimate what you need up front and each month."),
  ("tools/housing-application-tracker.html", "Housing Application Tracker", "Keep track of where you applied and what comes next."),
  ("tools/landlord-repair-request.html", "Repair Request to My Landlord", "Write a dated repair request you can print or copy."),
  ("tools/bills-this-month.html", "Bills Due This Month", "List this month's bills and what to ask each provider.")]),
 ("Calls, papers &amp; appointments", [
  ("what-to-say/", "What to Say When You Call", "Make a short script to read or copy before a call."),
  ("papers-checklist/", "Papers Checklist", "Combine the \u201cwhat to bring\u201d lists from the guides you're using."),
  ("deadline-keeper/", "Appointment &amp; Deadline Keeper", "Keep dates you already have in one place."),
  ("tools/personal-calendar.html", "My Calendar", "A private calendar that stays on your device."),
  ("tools/before-you-go.html", "Before You Go", "A quick check before you head to an office or appointment."),
  ("my-day/", "Print My Day", "Print today's steps, places, papers and backup tips."),
  ("paper-scan/", "What Would Help You?", "A printable sheet: mark what you need, then fill it in here.")]),
 ("Finding &amp; comparing places", [
  ("basics-today/", "Basic Needs Today", "Pick something you need today and see listed places."),
  ("tools/open-right-now-pantry-finder.html", "Pantry Finder", "Find food pantries by day, time and town. Check the listing before you go."),
  ("tools/week-of-food.html", "Week of Food Planner", "Plan a week of community meals and pantry stops."),
  ("tools/free-things-this-week.html", "Free Things to Do This Week", "Free listings by kind: music, museums, classes and more."),
  ("tools/community-calendar-gemini-nov26.html", "Community Calendar", "Pick a date and see what's listed."),
  ("tools/compare-options.html", "Compare Options", "Put a few places side by side before you choose."),
  ("tools/what-else-can-help.html", "What Else Can Help?", "See related help for the section you're looking at."),
  ("tools/plan-my-trip.html", "Plan My Trip", "Line up your stops for one trip."),
  ("trip-stitcher/", "Trip Stitcher", "Group two or three saved places by town and listed hours."),
  ("my-list/broome-county-health-finder.html", "Broome County Health Finder", "Find a clinic by service or town.")]),
 ("Work", [("tools/job-application-tracker.html", "Job Application Tracker", "Track the jobs you applied for and your follow-ups.")])]
for c in ('broome', 'tioga', 'jefferson'):
    p = f'sites/{c}/apps/index.html'; t = open(p).read()
    t = re.sub(re.escape(M) + r'.*?' + re.escape(M) + r'\n?', '', t, flags=re.S)
    block, n = M + '\n<h2>More planners and helpers</h2>\n', 0
    for head, items in G:
        rows = []
        for href, title, desc in items:
            f = f'sites/{c}/apps/{href}' + ('index.html' if href.endswith('/') else '')
            if not os.path.exists(f) or f'href="{href}"' in t or f'href="{href}index.html"' in t: continue
            rows.append(f'<a href="{href}"><b>{title}</b><span>{html.escape(desc)}</span></a>\n'); n += 1
        if rows: block += f'<h3>{head}</h3><div class="grid">\n' + ''.join(rows) + '</div>\n'
    block += M + '\n'
    anchor = '<!-- batch2-minis -->' if '<!-- batch2-minis -->' in t else '</main>'
    t = t.replace(anchor, block + anchor, 1); open(p, 'w').write(t)
    print(c, n, 'added')
