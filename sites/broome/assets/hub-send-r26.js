/* hub-send-r26.js (Sarge, Dec 13) - Hub forms send INSIDE the page instead of opening the visitor's email app.
   HubSend.go(url) replaces `location.href = 'mailto:...'` in Hub forms. If the address is the Hub's own inbox
   (any @resourcehubs.org or broomeresourceshub@gmail.com) the message goes to /api/hub-send (the Hub review queue).
   Any other address (a message to an organisation) still opens the email app, as before. No storage, no tracking. */
(function () {
  'use strict';
  var HUB = /@resourcehubs\.org$|^broomeresourceshub@gmail\.com$/i;
  function kind() {
    var p = location.pathname;
    if (/volunteer/i.test(p)) return 'volunteer_request';
    if (/community-groups/i.test(p)) return 'group_request';
    return 'neighbor_ask';
  }
  function county() { var h = location.hostname; return h.indexOf('tioga.') === 0 ? 'tioga' : h.indexOf('jefferson.') === 0 ? 'jefferson' : 'broome'; }
  function statusNodes() {
    var out = [], all = document.querySelectorAll('p,span,div,h4,small,output,li');
    for (var i = 0; i < all.length; i++) { var t = all[i].textContent || ''; if (/email app|press send/i.test(t) && all[i].children.length < 4 && t.length < 600) out.push(all[i]); }
    return out;
  }
  var targets = null;
  function say(msg, ok) {
    if (!targets || !targets.length) targets = statusNodes();
    var n = targets;
    n.forEach(function (el) { el.textContent = msg; el.setAttribute('role', 'status'); el.className = (el.className || '') + (ok ? ' hs-ok' : ' hs-err'); });
  }
  function go(url) {
    var m = /^mailto:([^?]*)\??(.*)$/i.exec(String(url || ''));
    if (!m) { location.href = url; return; }
    var to = decodeURIComponent(m[1]).trim();
    if (!HUB.test(to)) { location.href = url; return; }       // message to an organisation: email app as before
    var q = {}; (m[2] || '').split('&').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) q[kv.slice(0, i).toLowerCase()] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); });
    var body = (q.body || '').slice(0, 3800), subject = (q.subject || '').slice(0, 200);
    var em = /[^\s@<>"':;,()]+@[^\s@<>"':;,()]+\.[A-Za-z]{2,24}/.exec(body);
    var payload = { kind: kind(), county: county(), form: subject.slice(0, 80) || 'Hub form', page: location.pathname,
      email: em ? em[0] : '', fields: { 'Subject': subject, 'Message': body }, required: ['Message'], hp: '' };
    setTimeout(function () { say('Sending to the Hub…', true); }, 0);
    fetch('/api/hub-send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json().then(function (j) { return { r: r, j: j }; }, function () { return { r: r, j: {} }; }); })
      .then(function (x) {
        if (x.r.ok && x.j.ok) say('Sent to the Hub. A person at the Hub reads it before anything goes public. Privacy: /privacy.html', true);
        else say((x.j.error || 'That didn’t send.') + ' Nothing was sent. Please try again.', false);
      })
      .catch(function () { say('That didn’t send (no connection). Nothing was sent. Please try again in a minute.', false); });
  }
  window.HubSend = { go: go, last: null };
})();
