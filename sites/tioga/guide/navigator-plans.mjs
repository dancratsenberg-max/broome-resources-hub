const planKey = 'brh_navigator_v1';

export function readNavigatorPlan(storage) {
  try {
    const plan = JSON.parse(storage.getItem(planKey));
    if (!plan || !Array.isArray(plan.tasks) || !plan.tasks.length ||
      !plan.tasks.every(task => typeof task === 'string') ||
      !Array.isArray(plan.done) ||
      !plan.done.every(index => Number.isInteger(index) && index >= 0 && index < plan.tasks.length)) {
      return null;
    }
    return {tasks: plan.tasks, done: plan.done};
  } catch {
    return null;
  }
}

export function formatNavigatorPlan(plan) {
  const completed = new Set(plan.done);
  return ['My Community Navigator plan', ...plan.tasks.map((task, i) =>
    (completed.has(i) ? '[x] ' : '[ ] ') + task)].join('\n');
}

export function mountNavigatorPlans(container, navigatorUrl) {
  function render() {
    const heading = document.createElement('h2');
    heading.textContent = 'Community Navigator plan';
    const link = document.createElement('a');
    link.href = navigatorUrl;
    let plan;
    try { plan = readNavigatorPlan(window.localStorage); } catch { plan = null; }
    link.textContent = plan ? 'Open and edit your plan' : 'Make a plan in Community Navigator';
    container.replaceChildren(heading);
    if (plan) {
      const list = document.createElement('ul');
      const completed = new Set(plan.done);
      plan.tasks.forEach((task, index) => {
        const item = document.createElement('li');
        item.textContent = (completed.has(index) ? 'Done: ' : '') + task;
        list.append(item);
      });
      container.append(list);
    }
    container.append(link);
  }
  function onStorage(event) {
    if (event.key === planKey || event.key === null) render();
  }
  render();
  window.addEventListener('pageshow', render);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener('pageshow', render);
    window.removeEventListener('storage', onStorage);
  };
}
