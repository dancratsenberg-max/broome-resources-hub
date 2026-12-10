// Feature check tool (tools/feature_check.mjs). Synthetic trees only; the real build is not in the repo and is never touched.
// Each live-expected feature has a mutation test: remove it from an otherwise-passing tree and the check must fail BY NAME.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runFeatureCheck, FEATURES, BROOME_SCOPE } from '../tools/feature_check_lib.mjs';
import { treeHash } from './bundle_lib.mjs';
import { mkWork, put } from './helpers.mjs';

const CLI = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'tools', 'feature_check.mjs');
const WRITERS = ['mylist-store.js', 'assets/my-list-drawer.js', 'restore69.js'];

const INDEX = `<!doctype html><html lang="en"><head><title>Hub</title>
<script src="/page-translate.js"></script><script src="/urgent66.js"></script><script src="/mylist-store.js"></script><script src="/assets/voice.js"></script></head>
<body>
<div id="crisis-strip" class="crisis-strip">In danger? Call <a href="tel:911">911</a>. Call or text <a href="tel:988">988</a>. Text HOME to 741741.</div>
<a class="quick-exit" href="https://weather.com">Quick Exit</a>
<section class="tile"><h2>Help Right Now</h2></section>
<section id="tools" class="tools"><a href="/tools/rent.html">Rent calc</a><a href="/tools/">All tools</a></section>
<section><h2>County Today</h2></section><section><h2>Live Events</h2><a href="/events-calendar.html">Events</a></section>
<footer><a href="mailto:hello@example.invalid">Contact</a></footer>
</body></html>`;

function goodTree(prefix = 'brh-fc-') {
  const w = mkWork(prefix);
  put(w, 'index.html', INDEX);
  put(w, 'page-translate.js', '// translate hook');
  put(w, 'urgent66.js', "const r=/want to die|crisis-help/i;");
  put(w, 'mylist-store.js', "window.BRHMyList={add(){}};const PRIMARY_KEY='brh_mylist';localStorage.setItem('brh_mylist','[]');");
  put(w, 'assets/voice.js', 'const R=window.SpeechRecognition||window.webkitSpeechRecognition;');
  put(w, 'events-calendar.html', '<h1>Events</h1>');
  put(w, 'tools/index.html', '<h1>Tools</h1>'); put(w, 'tools/rent.html', '<h1>Rent</h1>');
  put(w, 'today.html', '<h1>Today</h1>');
  put(w, 'my-town.html', '<h1>My Town</h1>');
  for (let i = 1; i <= 18; i++) put(w, `my-town/town${i}.html`, `<h1>Town ${i}</h1>`);
  put(w, 'ayuda.html', '<html lang="es"><body>Llame al 211</body></html>');
  put(w, 'ev-charging.html', '<h1>EV charging</h1>');
  put(w, 'data/listings.json', '[{"id":"P-1","tags":["anxiety","comfort","kids"]}]');
  put(w, 'guides/index.html', '<h2>Suggested sites</h2>');
  put(w, 'alerts/index.html', '<h1>Hub Alerts</h1>');
  return w;
}
const check = (w, o = {}) => runFeatureCheck(w, { county: 'broome', mylistWriters: WRITERS, ...o });
const status = (r, key) => r.results.find(x => x.key === key).status;
const edit = (w, rel, fn) => put(w, rel, fn(fs.readFileSync(path.join(w, rel), 'utf8')));

describe('a complete Broome tree', () => {
  const w = goodTree(), r = check(w);
  test('passes whole, every feature present by name, no warnings', () => {
    assert.deepEqual(r.results.filter(x => x.status !== 'PASS').map(x => `${x.key}: ${x.note} ${x.warnings}`), []);
    assert.equal(r.passed, true); assert.equal(r.results.length, 17); assert.deepEqual(r.warnings, []);
  });
  test('scope table: 10 everywhere + 7 Broome scope (alerts is new-build)', () => {
    assert.equal(Object.keys(FEATURES).length, 17);
    assert.deepEqual([...BROOME_SCOPE].sort(), ['anxiety_comfort_tags', 'county_today', 'ev_charging', 'invite_only_alerts', 'my_town', 'spanish_page', 'suggested_sites']);
  });
  test('inspecting the tree writes nothing to it', () => { const before = treeHash(w); check(w); assert.equal(treeHash(w), before); });
});

describe('each missing feature fails by name', () => {
  const cases = {
    crisis_strip: w => edit(w, 'index.html', h => h.replace(/ Text HOME to 741741\./, '')),
    quick_exit: w => edit(w, 'index.html', h => h.replace(/<a class="quick-exit"[\s\S]*?<\/a>/, '')),
    help_right_now: w => edit(w, 'index.html', h => h.replace('Help Right Now', 'Get help')),
    crisis_interception: w => fs.rmSync(path.join(w, 'urgent66.js')),
    translate_hook: w => { edit(w, 'index.html', h => h.replace('<script src="/page-translate.js"></script>', '')); fs.rmSync(path.join(w, 'page-translate.js')); },
    footer_contact: w => edit(w, 'index.html', h => h.replace('mailto:hello@example.invalid', '/contact')),
    events_feed: w => { fs.rmSync(path.join(w, 'events-calendar.html')); edit(w, 'index.html', h => h.replace('Live Events', 'Events').replace('events-calendar.html', 'e.html')); },
    tools_section: w => { fs.rmSync(path.join(w, 'tools'), { recursive: true }); edit(w, 'index.html', h => h.replace('All tools', 'More')); },
    voice_search: w => fs.rmSync(path.join(w, 'assets/voice.js')),
    mylist_store: w => { fs.rmSync(path.join(w, 'mylist-store.js')); },
    county_today: w => { fs.rmSync(path.join(w, 'today.html')); edit(w, 'index.html', h => h.replace('County Today', 'Today')); },
    my_town: w => fs.rmSync(path.join(w, 'my-town.html')),
    spanish_page: w => fs.rmSync(path.join(w, 'ayuda.html')),
    ev_charging: w => fs.rmSync(path.join(w, 'ev-charging.html')),
    anxiety_comfort_tags: w => put(w, 'data/listings.json', '[{"id":"P-1","tags":["kids"]}]'),
    suggested_sites: w => fs.rmSync(path.join(w, 'guides'), { recursive: true }),
    invite_only_alerts: w => fs.rmSync(path.join(w, 'alerts'), { recursive: true }),
  };
  test('every feature has a mutation case', () => assert.deepEqual(Object.keys(cases).sort(), Object.keys(FEATURES).sort()));
  for (const [key, mutate] of Object.entries(cases)) test(`missing ${key} -> FAIL naming it`, () => {
    const w = goodTree(); mutate(w); const r = check(w);
    assert.equal(status(r, key), 'FAIL', `${key} should fail: ${JSON.stringify(r.results.find(x => x.key === key))}`);
    assert.equal(r.passed, false); assert.ok(r.failed.includes(FEATURES[key].label));
  });
});

describe('the desk markers, one by one', () => {
  test('either form of an either/or marker passes', () => {
    const w = goodTree(); edit(w, 'index.html', h => h.replace('Quick Exit', 'x').replace('class="quick-exit"', 'class="quick-exit"').replace('Help Right Now', 'x').replace('class="tile"', 'class="help-right-now"'));
    assert.equal(status(check(w), 'quick_exit'), 'PASS'); assert.equal(status(check(w), 'help_right_now'), 'PASS');
  });
  test('events: "events.json" or "Live Events" alone is enough', () => {
    const w = goodTree(); fs.rmSync(path.join(w, 'events-calendar.html')); edit(w, 'index.html', h => h.replace('events-calendar.html', 'e.html'));
    assert.equal(status(check(w), 'events_feed'), 'PASS'); // "Live Events" still on the page
    edit(w, 'index.html', h => h.replace('Live Events', 'Events')); put(w, 'assets/feed.js', "fetch('/events.json')");
    assert.equal(status(check(w), 'events_feed'), 'PASS');
  });
  test('tools: "All tools" alone, or mini-apps-index, passes', () => {
    const w = goodTree(); fs.rmSync(path.join(w, 'tools'), { recursive: true }); assert.notEqual(status(check(w), 'tools_section'), 'FAIL'); // "All tools" on index.html (links no longer resolve: a warning)
    edit(w, 'index.html', h => h.replace('All tools', 'x')); assert.equal(status(check(w), 'tools_section'), 'FAIL');
    put(w, 'apps.html', 'mini-apps-index'); assert.notEqual(status(check(w), 'tools_section'), 'FAIL');
  });
  test('county today: any of its markers; "Community & Live Events" counts', () => {
    const w = goodTree(); fs.rmSync(path.join(w, 'today.html')); edit(w, 'index.html', h => h.replace('County Today', 'Community & Live Events'));
    assert.equal(status(check(w), 'county_today'), 'PASS');
  });
  test('crisis interception needs the file AND a phrase', () => {
    const w = goodTree(); put(w, 'urgent66.js', '// nothing'); assert.equal(status(check(w), 'crisis_interception'), 'FAIL');
    put(w, 'urgent66.js', "/don't want to be alive/"); assert.equal(status(check(w), 'crisis_interception'), 'PASS');
  });
  test('ayuda needs "Llame al 211" in it; ev needs its string; alerts needs "Hub Alerts"', () => {
    const w = goodTree();
    put(w, 'ayuda.html', '<html lang="es">Llame al 911</html>'); assert.equal(status(check(w), 'spanish_page'), 'FAIL');
    put(w, 'ev-charging.html', '<h1>Chargers</h1>'); assert.equal(status(check(w), 'ev_charging'), 'FAIL');
    put(w, 'ev-charging.html', '<h1>EV Charging Finder</h1>'); assert.equal(status(check(w), 'ev_charging'), 'PASS'); // case-insensitive (Dec 9)
    put(w, 'ev-charging.html', '<h1>Chargers</h1>');
    put(w, 'ev-map.html', 'Electric Vehicle map'); fs.rmSync(path.join(w, 'ev-charging.html')); assert.equal(status(check(w), 'ev_charging'), 'PASS');
    put(w, 'alerts/index.html', '<h1>Alerts</h1>'); assert.equal(status(check(w), 'invite_only_alerts'), 'FAIL');
  });
  test('anxiety must be in the data layer: an html page does not count', () => {
    const w = goodTree(); put(w, 'data/listings.json', '[]'); put(w, 'page.html', 'anxiety support'); assert.equal(status(check(w), 'anxiety_comfort_tags'), 'FAIL');
  });
  test('anxiety without "comfort" passes with a warning, not a failure', () => {
    const w = goodTree(); put(w, 'data/listings.json', '[{"id":"P-1","tags":["anxiety"]}]');
    const r = check(w); const x = r.results.find(y => y.key === 'anxiety_comfort_tags'); assert.equal(x.status, 'WARN'); assert.equal(r.passed, true);
  });
});

describe('My Town: a complete Broome tree carries 18 one-pagers', () => {
  test('17 one-pagers fails and says the count', () => {
    const w = goodTree(); fs.rmSync(path.join(w, 'my-town/town18.html'));
    const x = check(w).results.find(r => r.key === 'my_town'); assert.equal(x.status, 'FAIL'); assert.match(x.note, /17 My Town one-pager/);
  });
  test('the hub page my-town.html and index pages do not count as one-pagers', () => {
    const w = goodTree(); put(w, 'my-town/index.html', 'x'); fs.rmSync(path.join(w, 'my-town/town18.html'));
    assert.equal(status(check(w), 'my_town'), 'FAIL');
  });
  test('the minimum is adjustable', () => { const w = goodTree(); fs.rmSync(path.join(w, 'my-town/town18.html')); assert.equal(status(check(w, { minMyTown: 17 }), 'my_town'), 'PASS'); });
  test('hub page present but without the words "My Town" fails', () => { const w = goodTree(); put(w, 'my-town.html', '<h1>Towns</h1>'); assert.equal(status(check(w), 'my_town'), 'FAIL'); });
});

describe('structural observations are warnings, never failures', () => {
  test('a second crisis strip: PASS with a one-spot warning', () => {
    const w = goodTree(); edit(w, 'index.html', h => h.replace('<footer>', '<div class="crisis-bar">988 911 741741</div><footer>'));
    const r = check(w), x = r.results.find(y => y.key === 'crisis_strip'); assert.equal(x.status, 'WARN'); assert.match(x.warnings[0], /one-spot/); assert.equal(r.passed, true);
  });
  test('a crisis number loose on the page: warning', () => {
    const w = goodTree(); edit(w, 'index.html', h => h.replace('<footer>', '<p>Call 988 any time.</p><footer>'));
    assert.equal(status(check(w), 'crisis_strip'), 'WARN');
  });
  test('a tools link that does not resolve: warning naming it', () => {
    const w = goodTree(); edit(w, 'index.html', h => h.replace('/tools/rent.html', '/tools/gone.html'));
    const x = check(w).results.find(y => y.key === 'tools_section'); assert.equal(x.status, 'WARN'); assert.match(x.warnings[0], /gone\.html/);
  });
  test('urgent66.js not loaded by index.html: warning', () => {
    const w = goodTree(); edit(w, 'index.html', h => h.replace('<script src="/urgent66.js"></script>', ''));
    assert.equal(status(check(w), 'crisis_interception'), 'WARN');
  });
});

describe('store law', () => {
  test('a new direct brh_mylist writer fails and is named', () => {
    const w = goodTree(); put(w, 'assets/rogue.js', "localStorage.setItem('brh_mylist', '[]')");
    const x = check(w).results.find(r => r.key === 'mylist_store'); assert.equal(x.status, 'FAIL'); assert.match(x.note, /assets\/rogue\.js/);
  });
  test('a reader of brh_mylist is not a writer', () => {
    const w = goodTree(); put(w, 'assets/reader.js', "const x = localStorage.getItem('brh_mylist')"); assert.equal(status(check(w), 'mylist_store'), 'PASS');
  });
});

describe('county scope', () => {
  test('Tioga and Jefferson: Broome-scope features NOT_APPLICABLE; alerts too unless --new-build', () => {
    const w = goodTree();
    for (const rel of ['my-town', 'guides', 'alerts']) fs.rmSync(path.join(w, rel), { recursive: true });
    for (const f of ['my-town.html', 'ayuda.html', 'today.html', 'ev-charging.html']) fs.rmSync(path.join(w, f));
    put(w, 'data/listings.json', '[]');
    for (const county of ['tioga', 'jefferson']) {
      const r = check(w, { county }); assert.equal(r.passed, true, r.failed.join());
      assert.deepEqual(r.results.filter(x => x.status === 'NOT_APPLICABLE').map(x => x.key).sort(), [...BROOME_SCOPE].sort());
    }
  });
  test('--new-build requires the alerts sign-up on a non-Broome tree', () => {
    const w = goodTree(); fs.rmSync(path.join(w, 'alerts'), { recursive: true });
    assert.equal(status(check(w, { county: 'tioga', newBuild: true }), 'invite_only_alerts'), 'FAIL');
    assert.equal(status(check(w, { county: 'tioga' }), 'invite_only_alerts'), 'NOT_APPLICABLE');
  });
  test('a county-wide feature missing still fails a non-Broome tree', () => {
    const w = goodTree(); fs.rmSync(path.join(w, 'urgent66.js')); assert.equal(status(check(w, { county: 'tioga' }), 'crisis_interception'), 'FAIL');
  });
  test('an unknown county is an error, not a pass', () => assert.throws(() => check(goodTree(), { county: 'cortland' }), /unknown county/));
});

describe('overlay rules (--live)', () => {
  const overlay = (build, live) => runFeatureCheck(build, { mylistWriters: WRITERS, liveDir: live }).overlay;
  function pair() {
    const live = goodTree('brh-live-'); put(live, 'vendor/tesseract/core.js', 'tess'); const build = goodTree('brh-build-');
    put(build, 'vendor/tesseract/core.js', 'tess');
    put(build, 'index.html', INDEX.replace(/<\/body>(?![\s\S]*<\/body>)/, '<script src="/new.js"></script>\n</body>'));
    return { live, build };
  }
  test('clean overlay passes: identical root scripts, insertion before the last </body>', () => {
    const { live, build } = pair(); const o = overlay(build, live);
    assert.deepEqual(o.filter(x => x.status === 'FAIL'), []);
    assert.ok(o.some(x => x.label.includes('/vendor/tesseract/core.js')));
  });
  for (const f of ['mylist-store.js', 'urgent66.js', 'page-translate.js', 'vendor/tesseract/core.js']) test(`a changed byte in /${f} fails`, () => {
    const { live, build } = pair(); fs.appendFileSync(path.join(build, f), ' ');
    assert.equal(overlay(build, live).find(x => x.label.endsWith(`/${f}`)).status, 'FAIL');
  });
  test('a root script missing from the build fails', () => {
    const { live, build } = pair(); fs.rmSync(path.join(build, 'urgent66.js'));
    assert.equal(overlay(build, live).find(x => x.label.endsWith('/urgent66.js')).status, 'FAIL');
  });
  test('an edit to index.html outside the insertion point fails', () => {
    const { live, build } = pair(); put(build, 'index.html', fs.readFileSync(path.join(build, 'index.html'), 'utf8').replace('Help Right Now', 'Help Now'));
    assert.equal(overlay(build, live).find(x => x.label.startsWith('index.html')).status, 'FAIL');
  });
  test('an insertion AFTER the last </body> fails', () => {
    const { live, build } = pair(); const h = fs.readFileSync(path.join(live, 'index.html'), 'utf8');
    put(build, 'index.html', h.replace('</html>', '<script src="/late.js"></script></html>'));
    assert.equal(overlay(build, live).find(x => x.label.startsWith('index.html')).status, 'FAIL');
  });
  test('a </body> inside a script string does not move the anchor: the LAST one counts', () => {
    const live = goodTree('brh-live-'); const lh = INDEX.replace('</body>', '<script>var s="</body>";</script></body>'); put(live, 'index.html', lh);
    const build = goodTree('brh-build-'); const k = lh.lastIndexOf('</body>');
    put(build, 'index.html', lh.slice(0, k) + '<script src="/new.js"></script>' + lh.slice(k));
    assert.equal(overlay(build, live).find(x => x.label.startsWith('index.html')).status, 'PASS');
  });
  test('the overlay check also never writes to either tree', () => {
    const { live, build } = pair(); const a = treeHash(live), b = treeHash(build); overlay(build, live);
    assert.equal(treeHash(live), a); assert.equal(treeHash(build), b);
  });
});

describe('CLI', () => {
  const cli = (...a) => spawnSync(process.execPath, [CLI, ...a], { encoding: 'utf8' });
  test('exit 0 and PASS on a complete tree', () => { const r = cli(goodTree()); assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /RESULT: PASS/); assert.match(r.stdout, /render check is a separate step/); });
  test('exit 1 and the failed feature named on a broken tree', () => {
    const w = goodTree(); fs.rmSync(path.join(w, 'ev-charging.html')); const r = cli(w);
    assert.equal(r.status, 1); assert.match(r.stdout, /FAIL\s+EV charging page/); assert.match(r.stdout, /RESULT: FAIL/);
  });
  test('says plainly when overlay checks were not run', () => assert.match(cli(goodTree()).stdout, /overlay checks NOT run/));
  test('--json output parses and carries the verdict', () => { const j = JSON.parse(cli(goodTree(), '--json').stdout); assert.equal(j.passed, true); assert.equal(j.overlayRun, false); });
  test('bad arguments exit 2, never a pass', () => {
    assert.equal(cli().status, 2); assert.equal(cli('/nonexistent/path').status, 2); assert.equal(cli(goodTree(), '--county', 'cortland').status, 2);
  });
});

describe('approved homepage redesign (--approved-redesign)', () => {
  const mk = (liveIdx, buildIdx) => { const live = goodTree(), build = goodTree(); put(live, 'index.html', liveIdx); put(build, 'index.html', buildIdx); return { live, build }; };
  const run = (b, l, on) => runFeatureCheck(b, { mylistWriters: WRITERS, liveDir: l, approvedRedesign: on }).overlay.find(x => x.label.startsWith('index.html'));
  const LIVE = INDEX;
  const REDESIGN = `<!doctype html><html><head><title>New</title></head><body><main><h1>New home</h1></main>
<div class="crisis"><a href="tel:911">911</a> <a href="tel:988">988</a> text HOME to 741741</div><a class="quick-exit" href="https://weather.com">Quick Exit</a></body></html>`;
  test('a redesign fails the strict rule without the flag and passes with it when the protected block survives', () => {
    const { live, build } = mk(LIVE, REDESIGN);
    assert.equal(run(build, live, false).status, 'FAIL'); assert.equal(run(build, live, true).status, 'PASS');
  });
  test('the flag never excuses a dropped crisis number, tel link, or a changed Quick Exit destination', () => {
    for (const bad of [REDESIGN.replace('741741', '74174'), REDESIGN.replace('tel:988', 'tel:000'), REDESIGN.replace('https://weather.com', 'https://example.invalid'), REDESIGN.replace(/<a class="quick-exit"[^>]*>Quick Exit<\/a>/, '')]) {
      const { live, build } = mk(LIVE, bad); assert.equal(run(build, live, true).status, 'FAIL');
    }
  });
});

test('redesign: a button-style Quick Exit (as on the real pages) must keep its hooks', () => {
  const L = INDEX.replace(/<a class="quick-exit"[^>]*>Quick Exit<\/a>/, '<button id="brh-quick-exit">Quick Exit</button><button data-quick-exit>Quick Exit</button>');
  const ok = '<body><div>911 988 741741 <a href="tel:911">a</a><a href="tel:988">b</a></div><button id="brh-quick-exit">Quick Exit</button><button data-quick-exit>Quick Exit</button></body>';
  const w1 = goodTree(), w2 = goodTree(), w3 = goodTree(); put(w1, 'index.html', L); put(w2, 'index.html', ok); put(w3, 'index.html', ok.replace(' data-quick-exit', ''));
  const r = (b) => runFeatureCheck(b, { mylistWriters: WRITERS, liveDir: w1, approvedRedesign: true }).overlay.find(x => x.label.startsWith('index.html')).status;
  assert.equal(r(w2), 'PASS'); assert.equal(r(w3), 'FAIL');
});
