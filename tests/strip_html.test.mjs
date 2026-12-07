// F-07: stripHtml decodes the entities real pages use, so a true quote is not falsely rejected by the trust gate.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { stripHtml, normText } from '../pipeline/lib.mjs';
import { runVerify, org, okPage } from './helpers.mjs';

describe('F-07: stripHtml entities', () => {
  const cases = [['9am &ndash; 5pm', '9am \u2013 5pm'], ['9am &mdash; 5pm', '9am \u2014 5pm'], ['Wait&hellip;', 'Wait\u2026'], ['don&#x27;t', "don't"], ['don&#39;t', "don't"], ['don&apos;t', "don't"],
    ['A &amp; B', 'A & B'], ['&quot;hi&quot;', '"hi"'], ['a&nbsp;b', 'a b'], ['&#8211;', '\u2013'], ['&#x2013;', '\u2013'], ['&amp;lt;', '&lt;'], ['&unknownthing;', '&unknownthing;'], ['&#0;', '&#0;'], ['&#99999999;', '&#99999999;']];
  for (const [a, b] of cases) test(`${a} -> ${b}`, () => assert.equal(stripHtml(`<p>${a}</p>`), b));
  test('tags and scripts are still removed', () => assert.equal(stripHtml('<script>x()</script><b>Hi</b><!-- c -->'), 'Hi'));
});
describe('F-07: end to end through the trust gate', () => {
  test('a quote with an en dash and an apostrophe verifies against a page that used entities', () => {
    const page = stripHtml('<p>We\u2019re open 9am &ndash; 5pm and don&#x27;t charge a fee.</p>');
    const q = "Open 9am \u2013 5pm and don't charge a fee";
    const r = runVerify([{ org: org('E1'), page: okPage('https://example.invalid/h', page), reply: { details: { hours: { value: '9am \u2013 5pm', quote: q, url: 'https://example.invalid/h' } } } }]);
    assert.ok(r.details && r.details.E1 && r.details.E1.hours, JSON.stringify(r.rejected));
  });
});
