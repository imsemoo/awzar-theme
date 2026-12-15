// AWZAR reading room. Content, links and source notes remain in the HTML.
document.documentElement.classList.add('js');

// The portraits are ordinary links until the matching profiles become tab panels.
function setUpProfiles(list) {
  const tabs = [...list.querySelectorAll('.face')];
  const controls = document.querySelector('.shelf-controls');
  const [back, next] = controls.querySelectorAll('button');
  const position = controls.querySelector('output');
  let current = 0;

  function revealSelection() {
    const rail = list.getBoundingClientRect();
    const face = tabs[current].getBoundingClientRect();
    controls.hidden = list.scrollWidth <= list.clientWidth + 1;
    if (controls.hidden) return;
    if (face.left < rail.left) list.scrollLeft += face.left - rail.left;
    else if (face.right > rail.right) list.scrollLeft += face.right - rail.right;
  }

  function select(tab, updateLink = false) {
    current = tabs.indexOf(tab);
    for (const other of tabs) {
      const active = other === tab;
      other.setAttribute('aria-selected', String(active));
      other.tabIndex = active ? 0 : -1;
      document.getElementById(other.getAttribute('aria-controls')).hidden = !active;
    }
    back.disabled = current === 0;
    next.disabled = current === tabs.length - 1;
    position.value = (current + 1) + ' / ' + tabs.length;
    revealSelection();
    if (updateLink) history.replaceState(history.state, '', tab.hash);
  }

  list.addEventListener('click', event => {
    const tab = event.target.closest('.face');
    if (!tab || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    select(tab, true);
  });
  list.addEventListener('keydown', event => {
    const index = tabs.indexOf(event.target);
    if (index < 0) return;
    // On the RTL shelf, Left advances to the next file.
    const step = { ArrowLeft: 1, ArrowRight: -1 }[event.key];
    let target = index;
    if (step) target = (index + step + tabs.length) % tabs.length;
    else if (event.key === 'Home') target = 0;
    else if (event.key === 'End') target = tabs.length - 1;
    else if (event.key !== ' ') return;
    event.preventDefault();
    select(tabs[target], true);
    tabs[target].focus();
  });
  back.addEventListener('click', () => select(tabs[current - 1], true));
  next.addEventListener('click', () => select(tabs[current + 1], true));
  select(tabs[0]);
  new ResizeObserver(revealSelection).observe(list);
  return select;
}

/* The lens follows the pointer over the document and shows that spot enlarged.
   The enlarged copy is the same image as a background, so the position has to map the
   pointer's place on the sheet to the same place on the larger copy. */
function setUpLens(sheet) {
  const lens = sheet.querySelector('.loupe');
  const zoom = 2.5;   /* must match background-size: 250cqi in the stylesheet */

  function moveTo(clientX, clientY) {
    const box = sheet.getBoundingClientRect();
    const x = Math.min(Math.max((clientX - box.left) / box.width, 0), 1);
    const y = Math.min(Math.max((clientY - box.top) / box.height, 0), 1);
    const lensSize = lens.offsetWidth;
    const shiftFor = (ratio, sheetLength) => {
      const copyLength = sheetLength * zoom;
      return ((ratio * copyLength - lensSize / 2) / (copyLength - lensSize)) * 100;
    };
    lens.style.setProperty('--x', `${x * 100}%`);
    lens.style.setProperty('--y', `${y * 100}%`);
    lens.style.setProperty('--px', `${shiftFor(x, box.width)}%`);
    lens.style.setProperty('--py', `${shiftFor(y, box.height)}%`);
  }

  sheet.addEventListener('pointermove', (event) => moveTo(event.clientX, event.clientY));
  sheet.addEventListener('pointerdown', (event) => moveTo(event.clientX, event.clientY));
}

/* The thread draws once, when the table scrolls into view, and again when another case is laid down. */
function drawThread(table) {
  table.classList.remove('is-drawn');
  requestAnimationFrame(() => requestAnimationFrame(() => table.classList.add('is-drawn')));
}

const faces = document.querySelector('.faces');
const selectProfile = setUpProfiles(faces);

const sheet = document.querySelector('.sheet');
if (sheet) setUpLens(sheet);

// The URL keeps the selected route shareable. With no script every route is readable.
const browse = document.querySelector('.browse');
const browseLinks = [...browse.querySelectorAll('.browse-nav a')];
const dates = [...browse.querySelectorAll('.history nav a')];
const panels = browseLinks.map(link => document.getElementById(link.hash.slice(1)));
const datedCases = dates.map(link => document.getElementById(link.hash.slice(1)));

function markCurrent(links, selected) {
  for (const link of links) {
    if (link.hash === '#' + selected.id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

function showRoute() {
  const target = document.getElementById(location.hash.slice(1));
  const panel = target && panels.find(item => item.contains(target));
  if (target && !panel && target !== browse && browse.querySelector('[aria-current]')) return;
  const active = panel || panels[0];
  for (const item of panels) item.hidden = item !== active;
  markCurrent(browseLinks, active);

  const story = datedCases.includes(target) ? target : document.getElementById('srebrenica');
  for (const item of datedCases) item.hidden = item !== story;
  markCurrent(dates, story);
  if (target?.matches('.profile,.face')) {
    const face = target.matches('.face') ? target : document.getElementById(target.getAttribute('aria-labelledby'));
    if (face) selectProfile(face);
  }
  if (panel) browse.scrollIntoView({behavior:'instant'});
}

const picker = document.querySelector('.chain-picker');
const investigation = picker.querySelector('select');
const cases = [...document.querySelectorAll('.chain-table')];
let visited = false;
function showInvestigation() {
  const active = document.getElementById(investigation.value);
  for (const table of cases) table.hidden = table !== active;
  if (visited) drawThread(active);
}
function followEvidence() {
  const anchor = document.getElementById(location.hash.slice(1));
  const table = cases.find(item => item === anchor || 'pick-' + item.id.slice(6) === location.hash.slice(1));
  if (table) {
    investigation.value = table.id;
    showInvestigation();
    document.getElementById('chain').scrollIntoView({behavior:'instant'});
  }
}
picker.hidden = false;
investigation.addEventListener('change', () => {
  showInvestigation();
  history.replaceState(history.state, '', '#' + investigation.value);
});
showInvestigation();
new IntersectionObserver((entries, observer) => {
  if (!entries.some(entry => entry.isIntersecting)) return;
  visited = true;
  drawThread(document.getElementById(investigation.value));
  observer.disconnect();
}).observe(document.getElementById('investigation'));

showRoute();
followEvidence();
window.addEventListener('hashchange', () => {
  showRoute();
  followEvidence();
});

const menu = document.querySelector('.menu-toggle');
const navigation = document.getElementById(menu.getAttribute('aria-controls'));
function closeMenu() {
  menu.setAttribute('aria-expanded', 'false');
}
menu.addEventListener('click', () => {
  menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true'));
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    menu.focus();
  }
});
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) closeMenu();
});
document.addEventListener('focusin', event => {
  if (!navigation.contains(event.target) && event.target !== menu) closeMenu();
});

// Manual browsing keeps the selected source stable while the reader inspects it.
const folio = document.querySelector('.folio');
if (folio) {
  const pages = [...folio.querySelectorAll('.folio-page')];
  const tools = folio.querySelector('.folio-tools');
  const [previous, next] = tools.querySelectorAll('button');
  let current = 0;
  function turn(step) {
    pages[current].hidden = true;
    current = (current + step + pages.length) % pages.length;
    pages[current].hidden = false;
    tools.querySelector('a').href = pages[current].href;
    tools.querySelector('span').textContent = (current + 1) + ' / ' + pages.length;
  }
  previous.addEventListener('click', () => turn(-1));
  next.addEventListener('click', () => turn(1));
  folio.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const onPage = e.target === pages[current];
    turn(e.key === 'ArrowLeft' ? 1 : -1);
    if (onPage) pages[current].focus({preventScroll:true});
  });
  turn(0);
  tools.hidden = false;
}

// Read only the public catalogue when the visitor starts searching. The ordinary
// GET form still works if the catalogue is unavailable or scripts are disabled.
function setUpSuggestions(form) {
  const input = form.querySelector('input');
  const results = form.querySelector('.quick-results');
  const sample = form.querySelector('template');
  const count = form.querySelector('[role="status"]');
  let catalogue;

  function normalize(text) {
    return text.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/[٠-٩]/g, n => '٠١٢٣٤٥٦٧٨٩'.indexOf(n))
      .replace(/[\u064b-\u065fـ]/g, '').replace(/[-–]/g, ' ').trim();
  }

  // Different types can share the numeric part of a file number.
  function fileCode(query) {
    const parts = /^([شحو])\s*(\d{1,5})$/.exec(query);
    return parts ? parts[1] + '-' + parts[2] : '';
  }

  async function getRecords() {
    const response = await fetch(form.action, { mode: 'same-origin' });
    if (!response.ok) return [];
    // Only text and local record paths leave this inert fragment.
    const page = document.createElement('template');
    page.innerHTML = await response.text();
    const records = [];
    for (const link of page.content.querySelectorAll('a.idx-row')) {
      const path = link.getAttribute('href');
      if (!/^(person|event|doc)-[a-z0-9-]+\.html$/.test(path)) continue;
      const name = link.querySelector('.idx-main b').textContent;
      const label = link.querySelector('.fid').textContent;
      const kind = link.querySelector('.idx-kind').textContent.trim();
      const extra = link.parentElement.dataset.extra;
      const serial = extra.split(' ')[0];
      const words = normalize([name, label, extra].join(' '));
      records.push({ path, name, label, kind, words, serial });
    }
    return records;
  }

  function close() {
    results.hidden = true;
    count.textContent = '';
  }

  async function suggest() {
    const query = normalize(input.value);
    if (query.length < 2) return close();
    catalogue ??= getRecords().catch(() => []);
    const records = await catalogue;
    if (normalize(input.value) !== query || document.activeElement !== input) return;
    const words = query.split(/\s+/);
    const code = fileCode(query);
    const matches = records.filter(row => code
      ? row.serial.startsWith(code)
      : words.every(word => row.words.includes(word)));
    // Prioritize matches in titles over indirect links in the subject index.
    const inTitle = row => words.every(word => normalize(row.name).includes(word));
    matches.sort((a, b) => Number(inTitle(b)) - Number(inTitle(a)));
    if (!matches.length) return close();
    const items = matches.slice(0, 3).map(record => {
      const link = sample.content.firstElementChild.cloneNode(true);
      link.href = record.path;
      link.querySelector('b').textContent = record.name;
      link.querySelector('small').textContent = record.kind + ' · ' + record.label;
      return link;
    });
    results.replaceChildren(...items);
    results.scrollTop = 0;
    count.textContent = 'اقتراحات البحث ' + items.length;
    results.hidden = false;
  }

  form.addEventListener('formdata', event => {
    const code = fileCode(normalize(input.value));
    if (code) event.formData.set(input.name, code);
  });
  input.addEventListener('input', suggest);
  input.addEventListener('click', suggest);
  form.addEventListener('focusout', event => {
    if (!form.contains(event.relatedTarget)) close();
  });
  form.addEventListener('keydown', event => {
    if (results.hidden) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      input.focus();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const link = event.target.closest('a');
      if (event.key === 'ArrowDown') (link?.nextElementSibling || results.firstElementChild).focus();
      else (link?.previousElementSibling || input).focus();
    }
  });
}

setUpSuggestions(document.querySelector('.archive-search'));
