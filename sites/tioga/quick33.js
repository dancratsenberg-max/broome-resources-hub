(() => {
  'use strict';
  const form = document.getElementById('quick33');
  const input = document.getElementById('quick33text');
  const status = document.getElementById('quick33status');
  if (!form || !input || !status) return;
  form.addEventListener('submit', e => {
    e.preventDefault();
    const value = input.value.trim();
    if (!value) return;
    const target = document.getElementById('taskText');
    const button = document.getElementById('addTask');
    if (!target || !button) {
      status.textContent = 'Checklist unavailable.';
      return;
    }
    if (target.value.trim()) {
      status.textContent = 'Finish the existing checklist draft first.';
      target.focus();
      return;
    }
    target.value = value;
    target.focus();
    target.scrollIntoView({ block: 'center' });
    status.textContent = 'Review your task in the checklist and select Add task.';
    input.value = '';
  });
})();
