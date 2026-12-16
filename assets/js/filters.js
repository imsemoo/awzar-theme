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
const showResults = document.querySelector('.idx-show');
const results = document.querySelector('.idx-results');
const relax = document.querySelector('.idx-relax');

function expandFilters(open) {
  filters.classList.toggle('expanded', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.textContent = open ? 'إغلاق الفلاتر' : 'الإقليم والختم';
}

function goToResults() {
  expandFilters(false);
  results.focus({ preventScroll: true });
  results.scrollIntoView({ block: 'start' });
}

toggle.addEventListener('click', () => expandFilters(!filters.classList.contains('expanded')));
showResults.addEventListener('click', goToResults);
filters.addEventListener('keydown', event => {
  if (event.key === 'Escape' && filters.classList.contains('expanded')) {
    expandFilters(false);
    toggle.focus();
  }
});
relax.addEventListener('click', () => {
  groups.forEach(group => choose(group, ''));
  apply();
  goToResults();
});
clearFilters.addEventListener('click', () => {
  groups.forEach(group => choose(group, ''));
  apply();
  if (toggle.offsetWidth) toggle.focus();
  else input.focus();
});

// Normalize Arabic spelling and numerals without changing the displayed record.
const fold = text => text.toLowerCase()
  .replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15))
  .replace(/[ـ\u064b-\u065f\u0670\u200e\u200f]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/[\s–—-]+/g, ' ').trim();

rows.forEach(row => {
  row.haystack = fold([row.textContent, row.dataset.extra, row.dataset.region, row.dataset.year].join(' '));
  row.titleElement = row.querySelector('.idx-main b');
  row.originalTitle = row.titleElement.textContent;
  row.serial = fold(row.dataset.extra.split(' ')[0]);
});

// Map normalized matches back to the original Arabic spelling and diacritics.
function highlightTitle(row, words) {
  const text = row.originalTitle;
  const parts = text.split(/(\s+)/);
  row.titleElement.replaceChildren(...parts.map(part => {
    const value = fold(part);
    if (!words.some(word => value.includes(word))) return part;
    const mark = document.createElement('mark');
    mark.textContent = part;
    return mark;
  }));
}

const matchesWords = (row, words) => words.every((word) => row.haystack.includes(word));
const matchesFilters = (row, skip) => Object.keys(chosen)
  .every((name) => name === skip || !chosen[name] || row.dataset[name] === chosen[name]);

function apply() {
  const query = fold(input.value);
  const words = query.split(' ').filter(Boolean);
  const serial = query.match(/^([شحو]) ?(\d{1,5})$/);
  const code = serial ? serial[1] + ' ' + serial[2].padStart(5, '0') : '';
  const matchesQuery = row => code ? row.serial === code : matchesWords(row, words);
  const shown = rows.filter((row) => {
    const keep = matchesQuery(row) && matchesFilters(row);
    row.hidden = !keep;
    return keep;
  });

  for (const row of shown) highlightTitle(row, code ? [] : words);
  document.querySelector('.idx-back').hidden = shown.length < 5;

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
  const active = Object.values(chosen).some(Boolean);
  const alternatives = active && !shown.length ? rows.filter(matchesQuery).length : 0;
  relax.hidden = !alternatives;
  relax.textContent = 'عرض النتائج دون فلاتر (' + alternatives + ')';
  showResults.textContent = 'عرض النتائج (' + shown.length + ')';
  for (const group of groups) {
    const key = group.dataset.filter;
    if (chosen[key]) {
      url.searchParams.set(key, chosen[key]);
      const title = group.querySelector('[aria-pressed="true"] span').textContent;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = title + ' ×';
      remove.setAttribute('aria-label', 'إزالة فلتر ' + title);
      remove.addEventListener('click', () => {
        choose(group, '');
        apply();
        (selection.firstElementChild || (toggle.offsetWidth ? toggle : input)).focus();
      });
      labels.push(remove);
    } else url.searchParams.delete(key);
  }
  if (order === 'file') url.searchParams.delete('sort');
  else url.searchParams.set('sort', order);
  selection.replaceChildren(...labels);
  selection.hidden = clearFilters.hidden = !labels.length;
  if (url.href !== location.href && location.protocol !== 'file:') history.replaceState(history.state, '', url);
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
    const value = option.dataset.value;
    choose(group, value === chosen[group.dataset.filter] ? '' : value);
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

document.querySelector('.idx-back').addEventListener('click', event => {
  event.preventDefault();
  input.focus();
  document.getElementById('top').scrollIntoView();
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
form.addEventListener('submit', event => { event.preventDefault(); apply(); goToResults(); });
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
