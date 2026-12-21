/* sub-universal.js: find-in-this-folder box for the universal subfolder page (Sarge, Dec 16, 2026).
   Filters the listing cards already on the page by name, town, service or address. */
(function () {
  'use strict';
  var q = document.getElementById('su-q'), out = document.getElementById('su-count');
  if (!q) return;
  var t;
  q.addEventListener('input', function () {
    clearTimeout(t);
    t = setTimeout(function () {
      var v = q.value.trim().toLowerCase(), cards = document.querySelectorAll('.brh5-content details.lrow'), n = 0;
      cards.forEach(function (c) {
        var hit = !v || c.textContent.toLowerCase().indexOf(v) >= 0;
        c.style.display = hit ? '' : 'none';
        if (hit) n++;
      });
      out.textContent = v ? (n ? 'Showing ' + n + ' of ' + cards.length + ' listings' : 'Nothing here matches. Try the search at the top for the whole Hub.') : '';
    }, 150);
  });
})();

/* rail-art (Vinny, Dec 21, 2026): a small existing Hub picture beside each tool link in the right "Helpful tools" rail.
   Picked by the link's destination (stable action), so the same tool shows the same picture on every shelf and county.
   Text label, link and focus are unchanged; the picture is decorative (alt=""). Links with no mapped art stay text-only. */
(function () {
  'use strict';
  var ART = {"/apps/my-list/deadlines-tracker.html":"guides/peer-follow-up-card.jpg","/apps/my-list/focus-calm-timer.html":"tiles-sub/parks-and-outdoor-places--public-gardens.jpg","/apps/my-list/letter-helper.html":"guides/communication-workspace.jpg","/apps/tools/before-you-go.html":"pages/apps--tools--before-you-go.jpg","/apps/tools/caregiver-benefit-navigator.html":"pages/apps--tools--caregiver-benefit-navigator.jpg","/apps/tools/community-calendar-gemini-nov26.html":"pages/apps--tools--community-calendar-gemini-nov26.jpg","/apps/tools/compare-options.html":"pages/apps--tools--compare-options.jpg","/apps/tools/free-things-this-week.html":"tiles/tile-parks-recreation-free-day-out-v2.jpg","/apps/tools/housing-application-tracker.html":"tiles/housing-vouchers-and-application-help.jpg","/apps/tools/job-application-tracker.html":"tools/employment--tracker.jpg","/apps/tools/landlord-repair-request.html":"tiles/home-property-and-trades.jpg","/apps/tools/mood-trigger-checkin.html":"pages/apps--tools--mood-trigger-checkin.jpg","/apps/tools/move-in-money-calculator.html":"pages/apps--tools--move-in-money-calculator.jpg","/apps/tools/needs-wants-musts-shoulds.html":"pages/apps--tools--needs-wants-musts-shoulds.jpg","/apps/tools/open-right-now-pantry-finder.html":"pages/apps--tools--open-right-now-pantry-finder.jpg","/apps/tools/personal-calendar.html":"pages/apps--tools--personal-calendar.jpg","/apps/tools/plan-my-trip.html":"pages/apps--tools--plan-my-trip.jpg","/apps/tools/resume-builder-paste-nov26.html":"tools/employment--resume.jpg","/apps/tools/symptom-appointment-prep-pad.html":"pages/apps--tools--symptom-appointment-prep-pad.jpg","/apps/tools/tenant-rights-checklist.html":"pages/apps--tools--tenant-rights-checklist.jpg","/apps/tools/week-of-food.html":"guides/need-food.jpg","/apps/tools/what-else-can-help.html":"pages/apps--tools--what-else-can-help.jpg","/bus-planner.html":"pages/find-a-bus.jpg","/cat/employment-and-careers.html":"tiles/employment-and-careers.jpg","/cat/food-assistance.html":"tiles/food-assistance.jpg","/cat/groceries-and-food-stores.html":"tiles/groceries-and-food-stores.jpg","/cat/healthcare.html":"tiles/healthcare.jpg","/cat/medication-and-coverage.html":"tiles/medication-and-coverage.jpg","/cat/money-bills-and-benefits.html":"tiles/money-bills-and-benefits.jpg","/cat/transportation-and-getting-around.html":"tiles/transportation-and-getting-around.jpg","/community-tools.html":"tools/media-generation-community-tools-0-e5f6c9e0-17f1-4679-bd88-a837f9e2ba84.webp","/deadlines.html":"guides/peer-follow-up-card.jpg","/events-calendar.html":"tiles/tile-community-events-v2.jpg","/group-tools.html":"pages/group-tools.jpg","/guided-help.html":"guides/00-how-to-use-this-hub.jpg","/guides/budget-tools.html":"guides/budget-tools.jpg","/guides/first-time-clinic-visit.html":"guides/first-time-clinic-visit.jpg","/guides/first-time-food-pantry.html":"guides/first-time-food-pantry.jpg","/guides/first-time-rent-housing-help.html":"guides/first-time-rent-housing-help.jpg","/guides/need-addiction-recovery.html":"guides/need-addiction-recovery.jpg","/guides/need-disability.html":"guides/need-disability.jpg","/guides/need-id-legal.html":"guides/need-id-legal.jpg","/guides/need-jobs-money.html":"guides/need-jobs-money.jpg","/guides/need-kids-youth.html":"guides/need-kids-youth.jpg","/guides/need-mental-health.html":"guides/need-mental-health.jpg","/guides/need-seniors.html":"guides/need-seniors.jpg","/guides/need-veterans.html":"guides/need-veterans.jpg","/guides/stretch-your-food-budget.html":"guides/stretch-your-food-budget.jpg","/tools/community-tools.html":"tools/media-generation-community-tools-0-e5f6c9e0-17f1-4679-bd88-a837f9e2ba84.webp","/tools/my-list.html":"tools/media-generation-my-list-0-301f8a1e-03f0-443a-ae74-e3998c0b5d7b.webp","/tools/my-list.html#shelf54":"guides/paper-to-plan.jpg","/whats-open-now.html":"guides/00-help-today.jpg"};
  function key(a) {
    try { var u = new URL(a.getAttribute('href'), location.href); } catch (e) { return null; }
    if (u.origin !== location.origin) return null;
    var p = u.pathname.replace(/\/index\.html$/, '/');
    if (p === '/tools/my-list.html' && /^#shelf54=/.test(u.hash)) return p + '#shelf54';
    return p;
  }
  function dress(root) {
    root.querySelectorAll('a[href]:not(.tt-scam):not([data-rail-art])').forEach(function (a) {
      a.setAttribute('data-rail-art', '');
      var k = key(a), src = k && ART[k];
      if (!src || a.querySelector('img')) return;
      var i = document.createElement('img');
      i.className = 'rail-art'; i.alt = ''; i.loading = 'lazy'; i.decoding = 'async';
      i.width = 56; i.height = 40; i.src = '/images/' + src;
      i.addEventListener('error', function () { i.remove(); a.classList.remove('has-rail-art'); });
      a.classList.add('has-rail-art');
      a.insertBefore(i, a.firstChild);
    });
  }
  function init() {
    var rail = document.querySelector('aside.brh5-right');
    if (!rail) return;
    dress(rail);
    if ('MutationObserver' in window) new MutationObserver(function () { dress(rail); }).observe(rail, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
