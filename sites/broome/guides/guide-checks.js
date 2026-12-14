/* Broome Resources Hub — guide check-off (r42, queue #7).
   Adds a "mark done" checkbox to each section of a guide, a progress line,
   a start-over button and a print view. Progress is kept on this device
   only (localStorage), per guide. No account, nothing leaves the device. */
(function () {
  'use strict';
  function init() {
    var heads = Array.prototype.slice.call(document.querySelectorAll('h2'));
    if (!heads.length) return;
    var key = 'brh-guide-' + location.pathname;
    var saved = [];
    try { saved = JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) { saved = []; }
    var boxes = [];
    var bar = document.createElement('div');
    bar.className = 'guide-progress';
    bar.innerHTML = '<span class="guide-progress-text" role="status"></span>' +
      '<span class="guide-progress-actions">' +
      '<button type="button" class="guide-print">Print this guide</button>' +
      '<button type="button" class="guide-reset">Start over</button></span>';
    var h1 = document.querySelector('h1');
    if (h1 && h1.parentNode) h1.parentNode.insertBefore(bar, h1.nextSibling);
    else document.body.insertBefore(bar, document.body.firstChild);
    var text = bar.querySelector('.guide-progress-text');
    function render() {
      var done = boxes.filter(function (b) { return b.checked; }).length;
      text.textContent = done + ' of ' + boxes.length + ' parts checked off' +
        (done === boxes.length && boxes.length ? ' — guide complete.' : '');
    }
    function save() {
      try {
        localStorage.setItem(key, JSON.stringify(boxes.map(function (b) { return b.checked; })));
      } catch (e) {}
    }
    heads.forEach(function (h, i) {
      var label = document.createElement('label');
      label.className = 'guide-check';
      var box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = !!saved[i];
      box.setAttribute('aria-label', 'Mark this part done: ' + h.textContent.trim());
      label.appendChild(box);
      label.appendChild(document.createTextNode(' Done'));
      h.parentNode.insertBefore(label, h);
      boxes.push(box);
      box.addEventListener('change', function () { save(); render(); });
    });
    bar.querySelector('.guide-print').addEventListener('click', function () { window.print(); });
    bar.querySelector('.guide-reset').addEventListener('click', function () {
      boxes.forEach(function (b) { b.checked = false; }); save(); render();
    });
    var style = document.createElement('style');
    style.textContent =
      '.guide-progress{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;' +
      'background:#fff;border:2px solid #14406e;border-radius:10px;padding:10px 14px;margin:16px 0;font-size:17px}' +
      '.guide-progress button{background:#14406e;color:#fff;border:none;border-radius:8px;padding:10px 16px;' +
      'font-size:16px;cursor:pointer;min-height:44px;margin-left:8px}' +
      '.guide-check{display:inline-flex;align-items:center;gap:8px;background:#eef4ea;border:2px solid #4a7a3a;' +
      'border-radius:8px;padding:6px 12px;font-size:16px;cursor:pointer;margin-top:20px}' +
      '.guide-check input{width:22px;height:22px;accent-color:#4a7a3a;cursor:pointer}' +
      '@media print{.guide-progress-actions{display:none}.guide-progress{border:none;padding:0}' +
      'body{background:#fff}.guide-check{border:1px solid #666}}';
    document.head.appendChild(style);
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
