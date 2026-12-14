(() => {
  'use strict';
  const query = document.getElementById('q');
  const results = document.getElementById('results');
  if (!query || !results) return;

  const contexts = new Map([
    ['category', 'Preview directory results for this category.'],
    ['tool', 'Preview directory results for this tool topic.'],
    ['situations', 'Preview public directory results for a situation.'],
    ['workspace', 'Preview public directory results without sharing your saved items or notes.'],
    ['groups', 'Preview public group and community resources.']
  ]);
  const context = new URLSearchParams(location.search).get('navigator_context');
  const instructions = (contexts.get(context) || 'Preview your current directory results.') + ' No AI request is sent.';
  const panel = document.createElement('section');
  panel.className = 'card';
  panel.id = 'navigator-preview';
  panel.setAttribute('aria-label', 'Navigator preview');
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Preview current results';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  status.textContent = instructions;
  const shortlist = document.createElement('ul');
  shortlist.hidden = true;
  panel.append(button, status, shortlist);
  results.before(panel);
  function syncUrgent() {
    panel.hidden = Boolean(window.BRHUrgent.classify(query.value));
  }
  query.addEventListener('input', syncUrgent);
  syncUrgent();
  if (location.hash === '#navigator-preview') {
    button.focus({preventScroll:true});
    panel.scrollIntoView({block:'start'});
  }

  let generation = 0;
  function clearPreview(message) {
    generation++;
    shortlist.replaceChildren();
    shortlist.hidden = true;
    status.textContent = message;
  }

  button.addEventListener('click', async () => {
    const value = query.value.trim();
    clearPreview(value ? 'Preparing a local preview…' : 'Enter a search first.');
    const ticket = generation;
    if (!value) return;
    let risk;
    try {
      risk = (await import('./navigator-safety239.mjs')).safety(value);
    } catch {
      if (ticket === generation) clearPreview('Navigator preview unavailable. Standard search remains available.');
      return;
    }
    if (ticket !== generation || value !== query.value.trim()) return;
    if (risk) {
      clearPreview('Use the Hub’s urgent help options. Standard search remains available.');
      return;
    }
    const seen = new Set();
    for (const card of results.querySelectorAll('[data-resource-card][data-resource-id]')) {
      const id = card.dataset.resourceId;
      const title = card.querySelector('b')?.textContent.trim();
      // Reuse the directory’s rendered shelf links, excluding external contact links.
      const path = Array.from(card.querySelectorAll('a[href]'), a => a.getAttribute('href'))
        .find(href => /^\/?(?:sub|cat|conn|door|situation)\/[a-zA-Z0-9_-]+\.html(?:#[a-zA-Z0-9_-]+)?$/.test(href));
      if (!id || !title || !path || seen.has(id)) continue;
      seen.add(id);
      const link = document.createElement('a');
      link.href = '/' + path.replace(/^\//, '');
      link.textContent = title;
      const item = document.createElement('li');
      item.append(link);
      shortlist.append(item);
      if (seen.size === 5) break;
    }
    shortlist.hidden = !seen.size;
    status.textContent = seen.size
      ? 'Previewing ' + seen.size + ' of the results currently shown, in standard search order.'
      : results.textContent.includes('Loading search index')
        ? 'Standard search is still loading. Preview again when results appear.'
        : 'No current listings to preview. Try standard search or browse 101 Situations.';
  });

  new MutationObserver(() => {
    if (!shortlist.hidden) clearPreview('Search results changed. Preview again to review the current listings.');
  }).observe(results, {childList:true, subtree:true, attributes:true, attributeFilter:['data-resource-id','data-resource-card']});
  query.addEventListener('input', () => clearPreview(instructions));
})();
