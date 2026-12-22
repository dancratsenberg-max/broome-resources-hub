
const CACHE = 'brh-broome-r7cal-c11-r24-c19-r28-r30-r32-v47-sarge-dec17ar-ps1-cp1';
const CORE = ['./assets/private-search.js','./index.html','./my-list/index.html','./mylist-store.js','./urgent66.js','./page-translate.js','./assets/hub-glass.css','./assets/hub-pop.css','./assets/shell.css','./assets/shell.js','./assets/signin-bar.js','./assets/my-list-drawer.js','./assets/reader-helper.js','./assets/local-qr.js','./assets/voice-dictate.js','./assets/translate-cover.js','./assets/seasonal.js','./assets/card-tools.js','./assets/card-plus.js','./assets/brh-schedule.js','./assets/offline-boot.js','./assets/new-this-week.js','./data/new-this-week.json','./calendar/index.html','./assets/community-calendar.js','./assets/community-calendar.css','./data/community-calendar.json','./assets/crisis_tiers.browser.js','./assets/crisis-seat.js','./assets/trade-vocabulary.js','./assets/query-bridge.js','./live-events.html','./tools/read-my-letter/index.html','./offline-readiness.html','./images/scenic-river.webp','./phase12-needs.json','./guide/peer-advocacy-workspace.html','./tools/volunteer.html','./guide/volunteer-connect.html','./assets/volunteer318.js','./residents/groups.html','./leaders-groups.html','./group-tools.html','./community-spaces.css','./assets/groups317.js','./apps/my-list/my-list-workspace.html','./apps/my-list/radio-player.html','./trash-schedule.html','./assets/endicott-street-archive310.js','./tools/ayuda.html','./apps/tools/move-in-money-calculator.html','./assets/move-in308.js','./scan.html','./apps/my-list/focus-calm-timer.html','./assets/scan307.js','./jsqr.js','./apps/my-list/help-finder.html','./tools/access.html','./apps/my-list/verified-resources.json','./assets/chrome305.css','./data/situations302-saved.json','./assets/navigator-preview238.js','./assets/navigator-safety239.mjs','./assets/frosted-surface-theme.css','./assets/help-write.css','./assets/help-write.js','./assets/homepage-grid-fix.css','./assets/homepage91.js','./conn/community-organizations-leaders-and-groups.html','./phase11.css','./phase14-filters.css','./door/seniors-and-veterans.html','./assets/seniors-veterans-hub.css','./assets/seniors-veterans-hub.js','./assets/community-groups-hub.css','./assets/community-groups-hub.js','./events-calendar.html','./assets/events-glass.css','./assets/events-calendar.js','./data/events96-index.json','./data/events96-saved.json','./assets/signature-background95.css','./assets/situations-hub.css','./assets/situations-matcher.js','./assets/my-list-workspace93.css','./assets/category-ui-patch.css','./assets/my-list-drawer.js','./assets/category-mini-apps.js','./data/mini-apps-index.json','./assets/reader-helper.js','./assets/card-tools.js','./assets/voice-dictate.js','./assets/local-qr.js','./assets/smart-helpers.css','./mylist-store.js','./action84.js', './shared85.js', './restore69.js', './urgent66.js', './hub-features.js', './phase14-filters.js', './images/icon-192.png', './images/icon-512.png', './phase20-search.js', './phase20-search-index.json', './data/search-contacts.json', './data/broome/towns.json', './phase12-search.js', './phase13-header.css', './backup56.js', './shelf54.js', './phase11.js', './page-translate.js', './dashboard49.js', './workspace50.js', './quick33.js', './next41.js', './next42.js', './next43.js', './export47.js', './next46.js', './planner39.js', './week48.js', './sites29.js', './guide/navigator-plans.mjs', './', './index.html', './door/101-situations.html', './tools/my-list.html',
              './workspace18.js', './calendar19.js', './apps/tools/personal-calendar.html', './staple-skin.css', './phase17-glass.css', './search.html', './manifest.json', './images/logo.webp', './offline-shelf.html',
              './data/broome/listings.json', './data/broome/schedule-feed.json',
              './data/broome/shelf-map.json'];
const OFFLINE_PAGE = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1"><title>Offline \u00b7 Resources Hub</title></head>' +
  '<body style="font:16px system-ui,sans-serif;margin:24px;color:#173653;max-width:34em">' +
  '<h1>You are offline</h1><p>This page has not been saved on this device yet. Pages you visit on the Hub ' +
  'are saved automatically, so the main pages will be here next time even without a connection.</p>' +
  '<p><a href="/">Open the Hub home page</a></p><nav aria-label="Offline tools"><p>Try these saved tools. Availability depends on what this device has cached.</p><ul><li><a href="/offline-readiness.html">Check offline availability</a></li><li><a href="/tools/my-list.html">My List</a></li><li><a href="/search.html">Search saved directory</a></li><li><a href="/door/101-situations.html">101 Situations</a></li><li><a href="/guide/peer-advocacy-workspace.html">Peer advocate workspace</a></li></ul></nav>' +
  '<p><a href="/#crisis-help">Immediate help and crisis contacts</a></p>' +
  '</body></html>';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(async c => {
      let next = 0;
      async function download() {
        while (next < CORE.length) {
          const u = CORE[next++];
      try {
        const request = new Request(new URL(u, self.location.href), {cache:'reload', credentials:'same-origin'});
        const response = await fetch(request);
        // Precache must obey the same response privacy policy as runtime caching.
        if (canCache(response) && expectedAssetType(request.url, response)) await c.put(request, response);
      } catch (_) { /* Individual unavailable assets must not prevent installation. */ }
        }
      }
      await Promise.all(Array.from({length: 4}, download));
    })
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE && k.startsWith('brh-')).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
function withBanner(resp) {
  const ct = resp.headers.get('content-type') || '';
  if (!ct.includes('text/html')) return resp;
  return resp.text().then(txt => {
    const banner = '<div style="background:#7a1f1f;color:#fff;padding:10px 14px;' +
      'font:600 15px system-ui,sans-serif;text-align:center">You are offline \u2014 this is the last copy ' +
      'saved on this device. Hours and availability may have changed, so call to check.</div>';
    let out = txt;
    if (out.includes('</header>')) out = out.replace('</header>', '</header>' + banner);
    else out = out.replace(/<body[^>]*>/, m => m + banner);
    const h = new Headers(resp.headers);
    ['content-length', 'content-encoding', 'etag', 'last-modified', 'content-md5', 'digest', 'content-digest', 'accept-ranges'].forEach(name => h.delete(name));
    h.set('cache-control', 'no-store');
    return new Response(out, {status: resp.status, headers: h});
  });
}
function canCache(r) {
  return r.ok && r.status !== 206 && !/\b(no-store|private)\b/i.test(r.headers.get('cache-control') || '') && !r.headers.has('set-cookie');
}
// A Pages fallback can return HTML with HTTP 200 for a missing static asset.
// Never cache that response under a script, stylesheet or data URL.
function expectedAssetType(url, response) {
  const path = new URL(url, self.location.href).pathname;
  const type = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (/\.(js|mjs)$/i.test(path)) return /^(text|application)\/(javascript|ecmascript|x-javascript)$/.test(type);
  if (/\.css$/i.test(path)) return type === 'text/css';
  if (/\.json$/i.test(path)) return type === 'application/json' || type === 'application/manifest+json' || /\+json$/.test(type);
  if (/\.(png|jpe?g|gif|webp|avif|svg|ico)$/i.test(path)) return type.startsWith('image/');
  if (/\.html$/i.test(path) || path.endsWith('/')) return type === 'text/html' || type === 'application/xhtml+xml';
  return true;
}
// Invalidate every static alias when a page is removed or becomes restricted.
function navigationKeys(pathname, key) {
  const path = pathname.replace(/\/$/, '');
  if (!path || path === '/index.html') return [key, '/', '/index.html'];
  if (path.endsWith('/index.html')) {
    const parent = path.slice(0, -11);
    return [key, parent, parent + '/', parent + '.html'];
  }
  const base = path.endsWith('.html') ? path.slice(0, -5) : path;
  return [key, base, base + '/', base + '.html', base + '/index.html'];
}
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || e.request.headers.has('range') || /^\/api(?:\/|$)/.test(url.pathname) || e.request.headers.has('authorization') || (e.request.cache === 'no-store' || (e.request.mode !== 'navigate' && ['reload','no-cache'].includes(e.request.cache) && !/\.(js|mjs|css|json)$/i.test(url.pathname))) || /\bno-store\b/i.test(e.request.headers.get('cache-control') || '')) return;
  if (e.request.mode === 'navigate') {
    // Search is a public shell. Keep search terms and town context out of cache keys.
    const searchShell = url.pathname === '/search' || url.pathname === '/search.html';
    // Never persist query-bearing navigation URLs (they may contain personal input).
    const cacheableNavigation = !url.search;
    const cacheKey = searchShell ? '/search.html' : e.request;
    e.respondWith(
      fetch(e.request).then(r => {
        if (cacheableNavigation && canCache(r)) {
          const copy = r.clone();
          e.waitUntil(caches.open(CACHE).then(c => c.put(cacheKey, copy)).catch(() => {}));
        } else if (cacheableNavigation && (r.ok || [401,403,404,410].includes(r.status))) {
          e.waitUntil(caches.open(CACHE).then(c => Promise.all(navigationKeys(url.pathname, cacheKey).map(k => c.delete(k)))).catch(() => {}));
        }
        return r;
      }).catch(() => caches.open(CACHE)
        .then(cache => (searchShell || cacheableNavigation) ? cache.match(cacheKey) : undefined)
        .then(async m => {
          if (!m && (url.pathname === '/' || url.pathname === '/index.html')) {
            const cache = await caches.open(CACHE);
            m = await cache.match('./index.html');
          }
          if (!m && cacheableNavigation && url.pathname !== '/') {
            const cache = await caches.open(CACHE);
            // Pages serves clean URLs as aliases of static HTML pages.
            const path = url.pathname.replace(/\/$/, '');
            const candidates = path.endsWith('.html') ? [path.slice(0,-5), path.slice(0,-5) + '/'] : [path + '.html', path + '/index.html', path, path + '/'];
            for (const candidate of candidates) {
              if (!candidate || candidate === url.pathname) continue;
              m = await cache.match(candidate);
              if (m) break;
            }
          }
          if (m) return withBanner(m);
          if (/\/(cat|sub)\//.test(url.pathname)) {
            return caches.open(CACHE).then(c => c.match('./offline-shelf.html'))
              .then(r3 => r3 || new Response(OFFLINE_PAGE, {status:503, headers: {'content-type': 'text/html; charset=utf-8','cache-control':'no-store'}}));
          }
          return new Response(OFFLINE_PAGE, {status:503, headers: {'content-type': 'text/html; charset=utf-8','cache-control':'no-store'}});
        })));
    return;
  }
  if (url.search) return; // Query-bearing subresources stay outside the Hub cache.
  if (/^\/data\/(community-calendar|new-this-week|events|events96-index|events96-saved)\.json$/.test(url.pathname)) {
    // R31: dates and cancellations must not be a visit behind. Network first, saved copy only when offline.
    e.respondWith(fetch(e.request, {cache: 'no-cache'}).then(r => {
      if (canCache(r) && expectedAssetType(url.href, r)) { const cp = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, cp)).catch(() => {})); }
      return r;
    }).catch(() => caches.open(CACHE).then(c => c.match(e.request)).then(m => m || Response.error())));
    return;
  }
  if (/\.(js|mjs|css|json)$/i.test(url.pathname) && !url.pathname.includes('/api/')) {
    const cacheReady = caches.open(CACHE);
    const network = cacheReady.then(async c => {const r = await fetch(e.request,{cache:'no-cache'}); if(canCache(r) && expectedAssetType(url.href,r)) await c.put(e.request,r.clone()).catch(()=>{}); else if(r.ok || r.status===401 || r.status===403 || r.status===404 || r.status===410) await c.delete(e.request).catch(()=>{}); return r.ok && !expectedAssetType(url.href,r) ? Response.error() : r;}).catch(()=>null);
    e.waitUntil(network.then(()=>{}));
    const cached = cacheReady.then(async c=>{const m=await c.match(e.request); if(m && (!canCache(m) || !expectedAssetType(url.href,m))) {await c.delete(e.request).catch(()=>{}); return undefined;} return m;});
    if (['reload','no-cache'].includes(e.request.cache)) {
      e.respondWith(network.then(r=>r||cached.then(m=>m||Response.error())));
    } else {
      e.respondWith(cached.then(m=>m||network.then(r=>r||Response.error())));
    }
    return;
  }
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request)).then(m => m || fetch(e.request).then(r => {
    const copy = r.clone();
    if (canCache(r) && expectedAssetType(url.href,r)) e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {}));
    return r;
  })));
});
