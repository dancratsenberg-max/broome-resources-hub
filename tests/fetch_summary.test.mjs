// F-16: 2_fetch's run summary counts statuses and PDFs it could not read, and warns loudly when pdftotext is missing.
// Local server on 127.0.0.1 only. The child runs with an EMPTY PATH so pdftotext is "not installed" whatever this machine has.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { mkWork, put, get, getJSON, org, PIPELINE } from './helpers.mjs';

const BODY = '<html><body><h1>Acme Pantry</h1><p>' + 'We run a food pantry every Tuesday for neighbours in need. '.repeat(20) + '</p><a href="/forms.pdf">Application form</a></body></html>';
test('F-16: a PDF that cannot be read is counted, warned about, and written to out/fetch_summary.json', async () => {
  const srv = http.createServer((q, s) => { if (q.url === '/forms.pdf') { s.writeHead(200, { 'content-type': 'application/pdf' }); s.end('%PDF-1.4 fake ' + 'x'.repeat(300)); } else if (q.url === '/robots.txt') { s.writeHead(404); s.end(); } else { s.writeHead(200, { 'content-type': 'text/html' }); s.end(BODY); } });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const port = srv.address().port;
  const dir = mkWork('brh-sum-'); put(dir, 'data/orgs.json', [{ ...org('F1'), website: `http://127.0.0.1:${port}/` }, { ...org('F2'), website: '' }]);
  const emptyPath = fs.mkdtempSync(path.join(os.tmpdir(), 'nopath-'));
  const out = await new Promise(res => { let so = '', se = ''; const c = spawn(process.execPath, [path.join(PIPELINE, '2_fetch.mjs')], { cwd: dir, env: { PATH: emptyPath } }); c.stdout.on('data', d => so += d); c.stderr.on('data', d => se += d); c.on('close', code => res({ code, so, se })); });
  srv.close();
  assert.equal(out.code, 0, out.se);
  assert.match(out.so, /Summary: .*ok 1/); assert.match(out.so, /no_site 1/); assert.match(out.so, /PDFs not read: pdftotext_not_installed 1/);
  assert.match(out.se, /WARNING \(F-16\): 1 PDF/);
  const sum = getJSON(dir, 'out/fetch_summary.json'); assert.equal(sum.statuses.ok, 1); assert.equal(sum.unread_pdfs.pdftotext_not_installed, 1);
});
