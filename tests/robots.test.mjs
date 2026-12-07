// F-11: 2_fetch is polite. robots.txt is read before any page, path rules and Crawl-delay are honored. Local 127.0.0.1 server only.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { mkWork, put, getJSON, org, PIPELINE } from './helpers.mjs';
import { parseRobots, robotsAllows } from '../pipeline/robots.mjs';

const ok = (txt, p, tok) => robotsAllows(parseRobots(txt, tok), p);
describe('robots.mjs', () => {
  test('no rules allow everything; empty Disallow allows everything', () => { assert.ok(ok('', '/x')); assert.ok(ok('User-agent: *\nDisallow:', '/x')); });
  test('blanket Disallow: / blocks everything', () => assert.ok(!ok('User-agent: *\nDisallow: /', '/anything')));
  test('path-level Disallow blocks only that path', () => { const t = 'User-agent: *\nDisallow: /private'; assert.ok(!ok(t, '/private/a')); assert.ok(ok(t, '/services')); });
  test('longest match wins and Allow wins a tie', () => { const t = 'User-agent: *\nDisallow: /files\nAllow: /files/public'; assert.ok(ok(t, '/files/public/a.pdf')); assert.ok(!ok(t, '/files/secret')); assert.ok(ok('User-agent: *\nDisallow: /a\nAllow: /a', '/a')); });
  test('wildcards and $ anchor', () => { const t = 'User-agent: *\nDisallow: /*.pdf$'; assert.ok(!ok(t, '/forms/a.pdf')); assert.ok(ok(t, '/forms/a.pdf?x=1')); assert.ok(ok(t, '/forms/a.html')); });
  test('a group that names us beats the * group', () => { const t = 'User-agent: *\nDisallow: /\n\nUser-agent: BroomeResourcesHub\nDisallow: /private'; assert.ok(ok(t, '/services')); assert.ok(!ok(t, '/private/x')); });
  test('another bot\'s group does not apply to us', () => assert.ok(ok('User-agent: BadBot\nDisallow: /', '/x')));
  test('consecutive User-agent lines share one group; comments are ignored', () => assert.ok(!ok('User-agent: foo # c\nUser-agent: *\nDisallow: /x # no', '/x')));
  test('Crawl-delay is read from the chosen group', () => { assert.equal(parseRobots('User-agent: *\nCrawl-delay: 3').delay, 3); assert.equal(parseRobots('User-agent: x\nCrawl-delay: 3').delay, null); });
});

async function crawl({ robots, pages = {} }) {
  const hits = [];
  const srv = http.createServer((q, s) => { hits.push({ url: q.url, at: Date.now() });
    if (q.url === '/robots.txt') { if (robots === null) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': 'text/plain' }); return s.end(robots); }
    const body = pages[q.url] ?? pages['/']; if (body === undefined) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': 'text/html' }); s.end(body); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const port = srv.address().port;
  const dir = mkWork('brh-robots-'); put(dir, 'data/orgs.json', [{ ...org('R1'), website: `http://127.0.0.1:${port}/` }]);
  const out = await new Promise(res => { let se = ''; const c = spawn(process.execPath, [path.join(PIPELINE, '2_fetch.mjs')], { cwd: dir, env: { PATH: '' } }); c.stderr.on('data', d => se += d); c.on('close', code => res({ code, se })); });
  srv.close(); return { hits, out, page: getJSON(dir, 'data/pages/R1.json') };
}
const TEXT = 'We run a food pantry every Tuesday for neighbours in need. '.repeat(20);
const HOME = `<html><body><p>${TEXT}</p><a href="/services">Services</a><a href="/private/services">Services and support programs</a></body></html>`;
const SUB = `<html><body><p>${TEXT} Hours Monday to Friday.</p></body></html>`;

describe('2_fetch honors robots.txt (local server)', () => {
  test('robots.txt is requested BEFORE the homepage', async () => {
    const { hits } = await crawl({ robots: 'User-agent: *\nDisallow:', pages: { '/': HOME, '/services': SUB } });
    assert.equal(hits[0].url, '/robots.txt');
  });
  test('a homepage that robots.txt blocks is never requested', async () => {
    const { hits, page } = await crawl({ robots: 'User-agent: *\nDisallow: /', pages: { '/': HOME } });
    assert.equal(page.status, 'blocked_by_robots'); assert.deepEqual(hits.map(h => h.url), ['/robots.txt']);
  });
  test('a path-level Disallow is respected: /private/services is never requested, /services is', async () => {
    const { hits, page } = await crawl({ robots: 'User-agent: *\nDisallow: /private', pages: { '/': HOME, '/services': SUB, '/private/services': SUB } });
    assert.equal(page.status, 'ok'); assert.ok(hits.some(h => h.url === '/services')); assert.ok(!hits.some(h => h.url.startsWith('/private')));
    assert.ok(page.notes.some(n => /^robots_skipped:/.test(n)));
  });
  test('no robots.txt (404) means allowed', async () => assert.equal((await crawl({ robots: null, pages: { '/': HOME, '/services': SUB } })).page.status, 'ok'));
  test('Crawl-delay: 2 spaces the requests at least ~2 seconds apart', async () => {
    const { hits } = await crawl({ robots: 'User-agent: *\nCrawl-delay: 2', pages: { '/': HOME, '/services': SUB, '/private/services': SUB } });
    const real = hits.filter(h => h.url !== '/robots.txt'); assert.ok(real.length >= 2);
    for (let i = 1; i < real.length; i++) assert.ok(real[i].at - real[i - 1].at >= 1900, `gap ${real[i].at - real[i - 1].at}ms`);
  });
  test('a Crawl-delay above the cap leaves the site alone (blocked_by_robots, only robots.txt requested)', async () => {
    const { hits, page } = await crawl({ robots: 'User-agent: *\nCrawl-delay: 60', pages: { '/': HOME } });
    assert.equal(page.status, 'blocked_by_robots'); assert.match(page.notes.join(' '), /crawl_delay_too_long/); assert.deepEqual(hits.map(h => h.url), ['/robots.txt']);
  });
});
