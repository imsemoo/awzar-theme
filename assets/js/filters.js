// The index page. Every row is already in the HTML; this script only narrows the list by the
// search words and the three filters, reorders it, and keeps the count honest.
const input = document.getElementById('idx-q');
const form = input.form;
const clear = form.querySelector('.idx-clear');
const list = document.querySelector('.idx-list');
const rows = [...list.children];
const count = document.getElementById('idx-count');
const empty = document.querySelector('.idx-empty');
const groups = [...document.querySelectorAll('.idx-group')];
const sorts = [...document.querySelectorAll('.idx-sort')];
const chosen = { kind: '', region: '', status: '' };
let order = 'file';
const toggle = document.querySelector('[aria-controls="criteria"]');
const filters = document.querySelector('.idx-filters');
const selection = filters.querySelector('.selection');
const clearFilters = filters.querySelector('.clear-filters');
toggle.addEventListener('click', () => {
  const open = filters.classList.toggle('expanded');
  toggle.setAttribute('aria-expanded', String(open));
  toggle.textContent = open ? 'إغلاق الفلاتر' : 'تصفية النتائج';
});
clearFilters.addEventListener('click', () => {
  groups.forEach(group => choose(group, ''));
  apply();
  if (toggle.offsetWidth) toggle.focus();
  else input.focus();
});

// Folds the letter forms people type interchangeably, so أ and ا or ة and ه both match.
const fold = (text) => text.toLowerCase()
  .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\s-]+/g, ' ').trim();
rows.forEach((row) => { row.haystack = fold(`${row.textContent} ${row.dataset.extra}`); });

const matchesWords = (row, words) => words.every((word) => row.haystack.includes(word));
const matchesFilters = (row, skip) => Object.keys(chosen)
  .every((name) => name === skip || !chosen[name] || row.dataset[name] === chosen[name]);

function apply() {
  const words = fold(input.value).split(' ').filter(Boolean);
  const code = /^[شحو]-\d{5}$/.test(input.value.trim()) ? input.value.trim() : '';
  const matchesQuery = row => code ? row.dataset.extra.split(' ')[0] === code : matchesWords(row, words);
  const shown = rows.filter((row) => {
    const keep = matchesQuery(row) && matchesFilters(row);
    row.hidden = !keep;
    return keep;
  });

  // Each option shows how many files it would leave, given the search and the other two filters.
  groups.forEach((group) => {
    const name = group.dataset.filter;
    const pool = rows.filter((row) => matchesQuery(row) && matchesFilters(row, name));
    group.querySelectorAll('.idx-opt').forEach((option) => {
      const value = option.dataset.value;
      const n = value ? pool.filter((row) => row.dataset[name] === value).length : pool.length;
      option.querySelector('b').textContent = n;
      option.classList.toggle('is-none', n === 0 && option.getAttribute('aria-pressed') !== 'true');
    });
  });

  const narrowed = words.length > 0 || Object.values(chosen).some(Boolean);
  count.innerHTML = shown.length
    ? `<b>${shown.length}</b> ${narrowed ? `من ${rows.length} ملف` : 'ملف في العينة'}`
    : 'لا نتيجة';
  empty.hidden = shown.length > 0;
  list.hidden = shown.length === 0;
  clear.hidden = !input.value;

  // The address keeps the search words, so a result list can be reopened or sent to someone.
  const url = new URL(location.href);
  if (input.value.trim()) url.searchParams.set('q', input.value.trim());
  else url.searchParams.delete('q');
  const labels = [];
  for (const group of groups) {
    const key = group.dataset.filter;
    if (chosen[key]) {
      url.searchParams.set(key, chosen[key]);
      labels.push(group.querySelector('[aria-pressed="true"] span').textContent);
    } else url.searchParams.delete(key);
  }
  if (order === 'file') url.searchParams.delete('sort');
  else url.searchParams.set('sort', order);
  selection.textContent = labels.length ? labels.join(' · ') + ' — ' + shown.length + ' نتيجة' : '';
  selection.hidden = clearFilters.hidden = !labels.length;
  history.replaceState(null, '', url);
}

function sort() {
  const by = {
    file: (a, b) => a.dataset.file - b.dataset.file,
    old: (a, b) => a.dataset.year - b.dataset.year || a.dataset.file - b.dataset.file,
    new: (a, b) => b.dataset.year - a.dataset.year || a.dataset.file - b.dataset.file,
  }[order];
  list.append(...[...rows].sort(by));
}

function choose(group, value) {
  chosen[group.dataset.filter] = value;
  group.querySelectorAll('.idx-opt').forEach((option) => {
    option.setAttribute('aria-pressed', String(option.dataset.value === value));
  });
}

groups.forEach((group) => {
  group.addEventListener('click', (event) => {
    const option = event.target.closest('.idx-opt');
    if (!option) return;
    choose(group, option.dataset.value);
    apply();
  });
});

sorts.forEach((button) => {
  button.addEventListener('click', () => {
    order = button.dataset.sort;
    sorts.forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
    sort();
    apply();
  });
});

document.querySelectorAll('.idx-try').forEach((button) => {
  button.addEventListener('click', () => {
    input.value = button.textContent;
    apply();
    input.focus();
  });
});

function reset() {
  input.value = '';
  order = 'file';
  sorts.forEach(button => button.setAttribute('aria-pressed',String(button.dataset.sort === order)));
  sort();
  groups.forEach((group) => choose(group, ''));
  apply();
  input.focus();
}
document.querySelector('.idx-reset').addEventListener('click', reset);
form.addEventListener('reset', () => { requestAnimationFrame(() => { apply(); input.focus(); }); });
form.addEventListener('submit', (event) => { event.preventDefault(); apply(); });
input.addEventListener('input', apply);

// A slash anywhere on the page puts the cursor in the search field.
addEventListener('keydown', (event) => {
  if (event.key !== '/' || event.target.closest('input, textarea')) return;
  event.preventDefault();
  input.focus();
});

const params = new URLSearchParams(location.search);
input.value = params.get('q') || '';
groups.forEach(group => {
  const value = params.get(group.dataset.filter);
  if ([...group.querySelectorAll('.idx-opt')].some(button => button.dataset.value === value)) {
    choose(group, value);
  }
});
const initialSort = sorts.find(button => button.dataset.sort === params.get('sort'));
if (initialSort) initialSort.click();
else apply();
