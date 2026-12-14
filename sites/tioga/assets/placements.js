/* r5 c6 (Vinny): graded master rows placed onto shelves, from data/placements-<county>.json.
   Adds them to the listings feed the shelf pages already read, so they render, filter, map and save
   like every other card. Listing ids are unchanged; nothing is removed. */
(function () {
  if (!window.fetch || window.__brhPlaced) return;
  window.__brhPlaced = true;
  var orig = window.fetch.bind(window);
  window.fetch = function (u, o) {
    var s = typeof u === 'string' ? u : (u && u.url) || '';
    var m = s.match(/\/data\/(tioga|jefferson)\/listings\.json(\?|$)/);
    var p = orig(u, o);
    if (!m) return p;
    var extra = orig('/data/placements-' + m[1] + '.json').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
    return Promise.all([p, extra]).then(function (a) {
      var res = a[0], pl = a[1];
      if (!res.ok || !pl || !pl.length) return res;
      return res.clone().json().then(function (list) {
        var key = {};
        list.forEach(function (r) { key[r.id + '|' + r.lane + '|' + r.sub] = 1; });
        pl.forEach(function (r) { if (!key[r.id + '|' + r.lane + '|' + r.sub]) list.push(r); });
        return new Response(JSON.stringify(list), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }).catch(function () { return res; });
    });
  };
})();
