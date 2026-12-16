// Pulse page client: loads the newest edition, keeps the last good one, and always says the edition's date.
// Dependency-free; works in a browser (window.BRHPulseClient) and in Node tests. PROPOSED, not seated on any page.
// Dan, Dec 9: preserve the last successful edition if an update fails, and clearly display its date.
// Fence: this module never touches brh_mylist, Quick Exit or the crisis numbers; it writes only its own key.
(function (root) {
  var KEY = 'brh_pulse_last_';          // + county; the only storage key this module uses
  var STALE_HOURS = 15;                  // longest normal gap is 5 PM -> 6 AM (13 h); past 15 h the page says so
  var TZ = 'America/New_York';
  function valid(ed, county) {
    return !!ed && typeof ed === 'object' && ed.county === county && typeof ed.edition === 'string' && ed.edition.length > 0 &&
      !isNaN(Date.parse(ed.made_at)) && Array.isArray(ed.top) && Array.isArray(ed.sports) && Array.isArray(ed.coming_up);
  }
  function when(ms) {
    var d = new Date(ms);
    var day = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric' }).format(d);
    var time = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).format(d);
    return { day: day, time: time, text: day + ', ' + time };
  }
  function describe(ed, source, now) {
    var madeMs = Date.parse(ed.made_at), age = Math.max(0, now - madeMs), w = when(madeMs);
    var stale = age > STALE_HOURS * 3600e3;
    var label;
    if (source === 'cached') label = 'The newest update did not come through. Showing the ' + (ed.edition_name || 'last edition').toLowerCase() + ' from ' + w.text + '.';
    else if (stale) label = 'This is the ' + (ed.edition_name || 'last edition').toLowerCase() + ' from ' + w.text + '. A newer one is on its way.';
    else label = 'Updated ' + w.time + (ed.edition_name ? ' (' + ed.edition_name + ')' : '');
    return { ok: true, source: source, edition: ed, madeAt: ed.made_at, dateText: w.text, ageMinutes: Math.round(age / 60000), stale: stale || source === 'cached', label: label };
  }
  function read(storage, county) { try { var v = storage && storage.getItem(KEY + county); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function write(storage, county, ed) { try { if (storage) storage.setItem(KEY + county, JSON.stringify(ed)); } catch (e) { /* storage full or blocked: the live page still works */ } }
  // opts: { county, url, fetch, storage, now }
  function load(opts) {
    var county = opts.county, f = opts.fetch, now = opts.now != null ? opts.now : Date.now();
    var none = { ok: false, source: 'none', edition: null, madeAt: null, dateText: '', ageMinutes: null, stale: true, label: "We don't have today's news yet. Check back at 6 AM, noon or 5 PM." };
    function fallback() { var c = read(opts.storage, county); return valid(c, county) ? describe(c, 'cached', now) : none; }
    var p;
    try { p = Promise.resolve(f(opts.url, { headers: { accept: 'application/json' } })); } catch (e) { return Promise.resolve(fallback()); }
    return p.then(function (r) { return r && r.ok ? r.json() : null; }).then(function (ed) {
      if (!valid(ed, county)) return fallback();
      var cached = read(opts.storage, county);
      // never replace a newer saved edition with an older one (a stale proxy or an out-of-order response)
      if (!(valid(cached, county) && Date.parse(cached.made_at) > Date.parse(ed.made_at))) write(opts.storage, county, ed);
      else return describe(cached, 'cached', now);
      return describe(ed, 'live', now);
    }).catch(function () { return fallback(); });
  }
  var api = { load: load, valid: valid, describe: describe, STALE_HOURS: STALE_HOURS, KEY: KEY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BRHPulseClient = api;
})(typeof window !== 'undefined' ? window : this);
