(() => {
  'use strict';
  const form = document.getElementById('move-in-form');
  if (!form) return;
  const get = id => document.getElementById(id);
  const upfrontLabels = {
    'first-rent':'Rent due at move-in', deposit:'Security deposit', 'last-rent':'Last month’s rent',
    application:'Application fee', pet:'Pet fee or deposit', setup:'Moving and setup costs',
    'other-upfront':'Other one-time costs'
  };
  const fields = [...Object.keys(upfrontLabels),'rent','monthly-other','cash'];
  let estimate = null;
  const result = get('results');
  const error = get('error');
  const usd = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});

  function cents(input) {
    const text = input.trim();
    if (!text) return null;
    if (!/^\$?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?|\.\d{1,2})$/.test(text)) return NaN;
    const [dollars, fraction=''] = text.replace(/[$,]/g,'').split('.');
    const value = Number(dollars) * 100 + Number(fraction.padEnd(2,'0'));
    return Number.isSafeInteger(value) && value <= 9999999999 ? value : NaN;
  }

  function clearFeedback() {
    error.hidden = true;
    error.textContent = '';
    for (const id of fields) get(id).removeAttribute('aria-invalid');
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    clearFeedback();
    estimate = null;
    const values = Object.fromEntries(fields.map(id=>[id,cents(get(id).value)]));
    const invalid = fields.find(id=>Number.isNaN(values[id]));
    if (invalid || fields.every(id=>values[id]===null)) {
      result.hidden = true;
      error.hidden = false;
      error.textContent = invalid ? 'Enter a dollar amount from $0 to $99,999,999.99, using up to two decimal places.' : 'Enter at least one amount.';
      const input = get(invalid ?? 'first-rent');
      if (invalid) input.setAttribute('aria-invalid','true');
      input.focus();
      return;
    }
    const baseRent = values.rent ?? 0;
    values['first-rent'] ??= baseRent;
    const upfront = Object.keys(upfrontLabels).reduce((total,id)=>total+(values[id] ?? 0),0);
    const monthly = baseRent + (values['monthly-other'] ?? 0);
    get('upfront-total').textContent = usd.format(upfront / 100);
    get('monthly-total').textContent = usd.format(monthly / 100);
    const comparison = values.cash !== null;
    get('difference-label').hidden = get('difference').hidden = !comparison;
    if (comparison) {
      const difference = values.cash - upfront;
      get('difference-label').textContent = difference < 0 ? 'Still needed upfront' : 'Remaining after upfront costs';
      get('difference').textContent = usd.format(Math.abs(difference) / 100);
    }
    const rows = [];
    for (const [id,label] of Object.entries(upfrontLabels)) {
      if (!values[id]) continue;
      const name = document.createElement('dt');
      const amount = document.createElement('dd');
      name.textContent = id === 'other-upfront' ? get('other-label').value.trim() || label : label;
      amount.textContent = usd.format(values[id] / 100);
      rows.push(name,amount);
    }
    get('upfront-items').replaceChildren(...rows);
    estimate = 'Review move-in estimate: ' + usd.format(upfront / 100) + ' upfront; ' + usd.format(monthly / 100) + ' each month.';
    result.hidden = false;
    get('totals-heading').focus();
  });
  form.addEventListener('input', () => {
    clearFeedback();
    estimate = null;
    result.hidden = true;
  });
  form.addEventListener('reset', () => {
    clearFeedback();
    estimate = null;
    result.hidden = true;
  });
  function saveTasks(labels) {
    const status = get('save-status');
    if (!labels.length) {
      status.textContent = 'Select at least one reminder.';
      return;
    }
    try {
      const key = 'brh_workspace_tasks_v1';
      const tasks = JSON.parse(localStorage.getItem(key) ?? '[]');
      if (!Array.isArray(tasks)) throw Error('Invalid checklist');
      const next = [...tasks];
      for (const text of labels) {
        if (!next.some(task=>task?.text===text&&!task.done)) {
          next.push({id:crypto.randomUUID(),text,done:false});
        }
      }
      if (next.length === tasks.length) {
        status.textContent = 'Already in your My List checklist.';
        return;
      }
      localStorage.setItem(key,JSON.stringify(next));
      window.dispatchEvent(new Event('brh-calendar-updated'));
      status.textContent = 'Saved to your My List checklist on this device.';
    } catch {
      status.textContent = 'Could not save to My List.';
    }
  }
  get('save-estimate').addEventListener('click',()=>{if (estimate) saveTasks([estimate]);});
  get('save-checklist').addEventListener('click',()=> {
    saveTasks(Array.from(document.querySelectorAll('.check:checked'), item=>item.value));
  });
  get('save-checklist').disabled = false;
  get('brh-quick-exit').addEventListener('click', event => {
    event.preventDefault();
    try { window.speechSynthesis?.cancel(); } catch {}
    window.location.replace(event.currentTarget.href);
  });
  get('calculate').disabled = false;
})();
