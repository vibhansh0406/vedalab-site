/** Count whole classes using integer differences, before rounding the displayed percentage. */
export function attendance(attended, total, goal) {
  if (![attended, total, goal].every(Number.isInteger) ||
      attended < 0 || attended > total || total < 1 || total > 9999 ||
      goal < 1 || goal > 100) return '';

  const delta = 100 * attended - total * goal;
  const percent = Number((100 * attended / total).toFixed(2));
  const classes = n => n === 1 ? 'class' : 'classes';
  let note;
  if (delta < 0 && goal === 100) {
    note = 'A 100% target isn’t reachable after a missed class.';
  } else if (delta < 0) {
    const count = Math.ceil(-delta / (100 - goal));
    note = `Attend the next ${count} ${classes(count)} to reach ${goal}%.`;
  } else {
    const count = Math.floor(delta / goal);
    note = count
      ? `You can miss ${count} more ${classes(count)} and stay at or above ${goal}%.`
      : 'You’re on target. Attend the next class to stay there.';
  }
  return `${percent}% attendance. ${note}`;
}

function enableBuilds(section) {
  const command = section.querySelector('#command');
  const file = section.querySelector('.file');
  const copy = section.querySelector('#copy-command');
  const status = section.querySelector('#copied');
  const key = 'veda:gguf';
  const model = 'vibhansh/Veda-8B-v1-Cognitive';
  let revision = 0;
  let timer;

  // Only enhance links to the published files. A stored choice is just an ID.
  const links = [...section.querySelectorAll('a.option')];
  const isBuild = link => {
    const id = link.dataset.id;
    return /^[A-Z0-9_]+$/.test(id) &&
      link.href === `https://huggingface.co/${model}/blob/main/Veda-8B-v1-${id}.gguf`;
  };
  if (!links.every(isBuild) || !links.some(link => link.dataset.id === 'Q4_K_M')) return;

  const options = links.map(link => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'option';
    button.dataset.id = link.dataset.id;
    button.append(...link.childNodes);
    link.replaceWith(button);
    button.addEventListener('click', () => {
      choose(button);
      try { sessionStorage.setItem(key, button.dataset.id); } catch { /* Optional. */ }
    });
    return button;
  });

  function clearCopy() {
    status.textContent = '';
    copy.textContent = 'Copy command';
  }

  function choose(selected) {
    revision++;
    clearTimeout(timer);
    clearCopy();
    for (const button of options) {
      button.setAttribute('aria-pressed', String(button === selected));
    }
    command.textContent = `llama cli -hf ${model}:${selected.dataset.id}`;
    file.href = links[options.indexOf(selected)].href;
  }

  function restore() {
    let preferred;
    try { preferred = sessionStorage.getItem(key); } catch { /* Use the default. */ }
    choose(options.find(button => button.dataset.id === preferred) ??
      options.find(button => button.dataset.id === 'Q4_K_M'));
  }

  copy.addEventListener('click', async () => {
    // A permission prompt can outlive a change of build or another copy.
    const current = ++revision;
    clearTimeout(timer);
    clearCopy();
    try {
      await navigator.clipboard.writeText(command.textContent);
      if (current !== revision) return;
      status.textContent = 'Command copied.';
      copy.textContent = 'Copied';
    } catch {
      if (current !== revision) return;
      const selection = getSelection();
      selection?.selectAllChildren(command);
      status.textContent = selection?.toString() === command.textContent
        ? 'Command selected. Use Copy on your device.'
        : 'Select the command and copy it.';
    }
    timer = setTimeout(clearCopy, 3000);
  });
  restore();
  copy.parentElement.hidden = false;
  addEventListener('pageshow', event => { if (event.persisted) restore(); });
}

function enablePlanner(section) {
  const fields = [...section.querySelectorAll('input')];
  const [attended, total, goal] = fields;
  const insight = section.querySelector('#insight');
  const gauge = section.querySelector('.gauge');
  const meter = section.querySelector('meter');
  const prompt = insight.textContent;
  const names = ['attended classes', 'total classes', 'target percentage'];

  function issue(field, message) {
    field.setAttribute('aria-invalid', 'true');
    insight.textContent = message;
  }

  function update() {
    gauge.hidden = true;
    fields.forEach(field => field.removeAttribute('aria-invalid'));
    const [a, t, g] = fields.map(field => field.valueAsNumber);
    const bad = fields.find(field => field.validity.badInput ||
      (field.value && !Number.isInteger(field.valueAsNumber)));
    if (bad) return issue(bad, `Use a whole number for ${names[fields.indexOf(bad)]}.`);
    if (a < 0 || a > 9999) return issue(attended, 'Enter 0 to 9,999 attended classes.');
    if (t < 1 || t > 9999) return issue(total, 'Enter a total between 1 and 9,999 classes.');
    if (g < 1 || g > 100) return issue(goal, 'Choose a target from 1 to 100%.');
    if (a > t) return issue(attended, 'Attended classes cannot exceed the total.');
    const missing = fields.findIndex(field => field.value === '');
    if (missing !== -1) {
      insight.textContent = !attended.value && !total.value && goal.value
        ? prompt : `Enter your ${names[missing]} to see the result.`;
      return;
    }
    insight.textContent = attendance(a, t, g);
    meter.value = 100 * a / t;
    meter.setAttribute('aria-valuetext', `${Number(meter.value.toFixed(2))}%, target ${g}%`);
    gauge.style.setProperty('--target', `${g}%`);
    gauge.hidden = false;
  }

  for (const field of fields) field.addEventListener('input', update);
  section.querySelector('#clear').addEventListener('click', () => {
    for (const field of fields) field.value = field.defaultValue;
    update();
    attended.focus();
  });
  section.querySelector('.calculator').hidden = false;
  update();
  addEventListener('pageshow', update);
}

if (typeof document !== 'undefined') {
  const builds = document.getElementById('builds');
  const planner = document.getElementById('planner');
  if (builds) enableBuilds(builds);
  if (planner) enablePlanner(planner);
}
