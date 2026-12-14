(() => {
  'use strict';
  const q = new URLSearchParams(location.hash.slice(1));
  if (!q.has('shelf54')) return;
  const t = q.get('shelf54').trim().slice(0, 200);
  const input = document.getElementById('quick33text');
  const status = document.getElementById('quick33status');
  if (!t || !input) return;
  if (input.value.trim()) {
    if (status) status.textContent = 'Finish your current task draft before loading "' + t + '".';
    input.focus();
    return;
  }
  input.value = 'Explore ' + t + ' resources';
  if (status) status.textContent = 'Review this suggested task before saving it.';
  input.focus();
  input.scrollIntoView({ block: 'center' });
})();
