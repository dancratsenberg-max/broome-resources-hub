// Feature check tool (tools/feature_check.mjs). Synthetic trees only; the real build is not in the repo and is never touched.
// Each live-expected feature has a mutation test: remove it from an otherwise-passing tree and the check must fail BY NAME.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runFeatureCheck, FEATURES, BROOME_ONLY } from '../tools/feature_check_lib.mjs';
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
<section><h2>County Today</h2></section><section><h2>Events</h2><a href="/events/">Events</a></section>
<a href="/ayuda/">Ayuda en español</a>
<footer><a href="mailto:hello@example.invalid">Contact</a></footer>
</body></html>`;

function goodTree(prefix = 'brh-fc-') {
  const w = mkWork(prefix);
  put(w, 'index.html', INDEX);
  put(w, 'page-translate.js', '// translate hook');
  put(w, 'urgent66.js', "const r=/suicid|988|741741/i;");
  put(w, 'mylist-store.js', "window.BRHMyList={add(){}};const PRIMARY_KEY='brh_mylist';localStorage.setItem('brh_mylist','[]');");
  put(w, 'assets/voice.js', 'const R=window.SpeechRecognition||window.webkitSpeechRecognition;');
  put(w, 'assets/events-feed.json', '[]');
  put(w, 'events/index.html', '<h1>Events</h1>');
  put(w, 'tools/index.html', '<h1>Tools</h1>'); put(w, 'tools/rent.html', '<h1>Rent</h1>');
  put(w, 'county-today/index.html', '<h1>County Today</h1>');
  put(w, 'my-town/vestal.html', '<h1>Vestal</h1>'); put(w, 'my-town/endicott.html', '<h1>Endicott</h1>');
  put(w, 'ayuda/index.html', '<html lang="es"><body>Ayuda</body></html>');
  put(w, 'ev-charging.html', '<h1>EV charging</h1>');
  put(w, 'data/tags.json', '{"tags":["anxiety","comfort","kids"]}');
  put(w, 'guides/index.html', '<h2>Suggested sites</h2>');
  put(w, 'alerts.html', '<h1>Alerts</h1><p>Invite-only alerts. Ask for an invite.</p><form><input type="email"></form>');
  return w;
}
const check = (w, o = {}) => runFeatureCheck(w, { county: 'broome', mylistWriters: WRITERS, ...o });
const status = (r, key) => r.results.find(x => x.key === key).status;

describe('a complete Broome tree', () => {
  const w = goodTree(), r = check(w);
  test('passes whole, every feature present by name', () => {
    assert.deepEqual(r.results.filter(x => x.status !== 'PASS').map(x => `${x.key}: ${x.note}`), []);
    assert.equal(r.passed, true);
    assert.equal(r.results.length, 17);
  });
  test('the detector table matches the desk list: 11 everywhere + 6 Broome-scope', () => {
    assert.equal(Object.keys(FEATURES).length, 17);
    assert.deepEqual([...BROOME_ONLY].sort(), ['anxiety_comfort_tags', 'ev_charging', 'invite_only_alerts', 'my_town', 'spanish_page', 'suggested_sites']);
  });
  test('inspecting the tree writes nothing to it', () => {
    const before = treeHash(w); check(w); assert.equal(treeHash(w), before);
  });
});

describe('each missing feature fails by name', () => {
  const cases = {
    crisis_strip: w => put(w, 'index.html', INDEX.replace(/<div id="crisis-strip"[\s\S]*?<\/div>/, '')),
    quick_exit: w => put(w, 'index.html', INDEX.replace(/<a class="quick-exit"[\s\S]*?<\/a>/, '')),
    help_right_now: w => put(w, 'index.html', INDEX.replace('Help Right Now', 'Get help')),
    crisis_interception: w => fs.rmSync(path.join(w, 'urgent66.js')),
    translate_hook: w => fs.rmSync(path.join(w, 'page-translate.js')),
    footer_contact: w => put(w, 'index.html', INDEX.replace(/<footer>[\s\S]*<\/footer>/, '<footer>(c)</footer>')),
    events_feed: w => fs.rmSync(path.join(w, 'assets/events-feed.json')),
    tools_section: w => fs.rmSync(path.join(w, 'tools/rent.html')),
    voice_search: w => fs.rmSync(path.join(w, 'assets/voice.js')),
    mylist_store: w => fs.rmSync(path.join(w, 'mylist-store.js')),
    county_today: w => { fs.rmSync(path.join(w, 'county-today'), { recursive: true }); put(w, 'index.html', INDEX.replace('County Today', 'Today')); },
    my_town: w => fs.rmSync(path.join(w, 'my-town'), { recursive: true }),
    spanish_page: w => fs.rmSync(path.join(w, 'ayuda'), { recursive: true }),
    ev_charging: w => fs.rmSync(path.join(w, 'ev-charging.html')),
    anxiety_comfort_tags: w => put(w, 'data/tags.json', '{"tags":["kids"]}'),
    suggested_sites: w => fs.rmSync(path.join(w, 'guides'), { recursive: true }),
    invite_only_alerts: w => put(w, 'alerts.html', '<h1>Alerts</h1><form><input type="email"></form>'),
  };
  test('every feature has a mutation case', () => assert.deepEqual(Object.keys(cases).sort(), Object.keys(FEATURES).sort()));
  for (const [key, mutate] of Object.entries(cases)) test(`missing ${key} -> FAIL naming it`, () => {
    const w = goodTree(); mutate(w); const r = check(w);
    assert.equal(status(r, key), 'FAIL', `${key} should fail`);
    assert.equal(r.passed, false);
    assert.ok(r.failed.includes(FEATURES[key].label));
  });
});

describe('crisis strip: one spot only', () => {
  test('a second strip fails', () => {
    const w = goodTree(); put(w, 'index.html', INDEX.replace('<footer>', '<div class="crisis-bar">988 911 741741</div><footer>'));
    assert.match(check(w).results.find(x => x.key === 'crisis_strip').note, /2 places/);
  });
  test('a crisis number loose elsewhere on the page fails', () => {
    const w = goodTree(); put(w, 'index.html', INDEX.replace('<footer>', '<p>Call 988 any time.</p><footer>'));
    assert.equal(status(check(w), 'crisis_strip'), 'FAIL');
  });
  test('a strip missing one number fails', () => {
    const w = goodTree(); put(w, 'index.html', INDEX.replace('Text HOME to 741741.', ''));
    assert.equal(status(check(w), 'crisis_strip'), 'FAIL');
  });
});

describe('store law and tools', () => {
  test('a new direct brh_mylist writer fails and is named', () => {
    const w = goodTree(); put(w, 'assets/rogue.js', "localStorage.setItem('brh_mylist', '[]')");
    const x = check(w).results.find(r => r.key === 'mylist_store');
    assert.equal(x.status, 'FAIL'); assert.match(x.note, /assets\/rogue\.js/);
  });
  test('a reader of brh_mylist is not a writer', () => {
    const w = goodTree(); put(w, 'assets/reader.js', "const x = localStorage.getItem('brh_mylist')");
    assert.equal(status(check(w), 'mylist_store'), 'PASS');
  });
  test('a tools link that does not resolve fails and is named', () => {
    const w = goodTree(); put(w, 'index.html', INDEX.replace('/tools/rent.html', '/tools/gone.html'));
    assert.match(check(w).results.find(r => r.key === 'tools_section').note, /gone\.html/);
  });
});

describe('county scope', () => {
  test('Tioga and Jefferson: the six Broome-scope features are NOT_APPLICABLE, the rest still apply', () => {
    const w = goodTree();
    for (const rel of ['my-town', 'ayuda', 'guides']) fs.rmSync(path.join(w, rel), { recursive: true });
    for (const county of ['tioga', 'jefferson']) {
      const r = check(w, { county });
      assert.equal(r.passed, true);
      assert.deepEqual(r.results.filter(x => x.status === 'NOT_APPLICABLE').map(x => x.key).sort(), [...BROOME_ONLY].sort());
    }
  });
  test('a county-wide feature missing still fails a non-Broome tree', () => {
    const w = goodTree(); fs.rmSync(path.join(w, 'urgent66.js'));
    assert.equal(status(check(w, { county: 'tioga' }), 'crisis_interception'), 'FAIL');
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
  test('exit 0 and PASS on a complete tree', () => { const r = cli(goodTree()); assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /RESULT: PASS/); });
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
