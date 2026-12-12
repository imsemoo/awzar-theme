// The Open Index homepage: the person drawer, the document board, case filters, cross links,
// search over the sample, and a fallback when a hotlinked image does not arrive.
// Without this file the page still reads top to bottom with every file and card shown.

document.documentElement.classList.add('js');

const motion = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
const scrollToEl = (el) => el.scrollIntoView({ behavior: motion, block: 'start' });

// Tabs ------------------------------------------------------------------------------------
// One helper for both tab lists. In a right-to-left list ArrowLeft moves to the next tab.
function makeTabs(list, { onSelect } = {}) {
  const tabs = [...list.querySelectorAll('[role="tab"]')];

  const select = (tab, { focus = false } = {}) => {
    tabs.forEach((other) => {
      const on = other === tab;
      other.setAttribute('aria-selected', String(on));
      other.tabIndex = on ? 0 : -1;
      document.getElementById(other.getAttribute('aria-controls')).classList.toggle('is-open', on);
    });
    if (focus) tab.focus();
    onSelect?.(tab);
  };

  list.addEventListener('click', (event) => {
    const tab = event.target.closest('[role="tab"]');
    if (tab) select(tab, { focus: true });
  });

  list.addEventListener('keydown', (event) => {
    const index = tabs.indexOf(document.activeElement);
    if (index < 0) return;
    const step = { ArrowLeft: 1, ArrowRight: -1, ArrowDown: 1, ArrowUp: -1 }[event.key];
    let next = null;
    if (step) next = tabs[(index + step + tabs.length) % tabs.length];
    if (event.key === 'Home') next = tabs[0];
    if (event.key === 'End') next = tabs[tabs.length - 1];
    if (!next) return;
    event.preventDefault();
    select(next, { focus: true });
    next.scrollIntoView({ behavior: motion, block: 'nearest', inline: 'nearest' });
  });

  return { select, byControls: (id) => tabs.find((tab) => tab.getAttribute('aria-controls') === id) };
}

const people = makeTabs(document.querySelector('.cards'));
const docs = makeTabs(document.querySelector('.doc-tabs'));

function openPerson(key) {
  const tab = people.byControls(`file-${key}`);
  if (!tab) return;
  people.select(tab);
  tab.scrollIntoView({ behavior: motion, block: 'nearest', inline: 'nearest' });
  const panel = document.getElementById(`file-${key}`);
  scrollToEl(panel);
  panel.focus({ preventScroll: true });
}

function openDoc(key) {
  const tab = docs.byControls(`doc-${key}`);
  if (!tab) return;
  docs.select(tab);
  scrollToEl(document.getElementById('documents'));
  tab.focus({ preventScroll: true });
}

// Case drawers and the region filter ------------------------------------------------------
const regionButtons = [...document.querySelectorAll('.region')];
const caseDrawers = [...document.querySelectorAll('.drawer')];
const regionStatus = document.getElementById('region-status');

function filterRegion(region) {
  regionButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.region === region)));
  let shown = 0;
  caseDrawers.forEach((drawer) => {
    const visible = !region || drawer.dataset.region === region;
    drawer.hidden = !visible;
    drawer.classList.remove('is-entering');
    if (visible) {
      drawer.style.setProperty('--n', shown);
      void drawer.offsetWidth; // restart the entry animation for drawers that stay visible
      drawer.classList.add('is-entering');
      shown += 1;
    }
  });
  const cabinet = document.querySelector('.cabinet');
  cabinet.classList.toggle('is-filtered', Boolean(region));
  cabinet.classList.toggle('is-single', shown === 1);
  regionStatus.textContent = region ? `${shown} في ${region}` : `كل الأدراج ${shown}`;
}

regionButtons.forEach((button) => button.addEventListener('click', () => filterRegion(button.dataset.region)));

function openEvent(key) {
  const drawer = document.getElementById(`case-${key}`);
  if (!drawer) return;
  if (drawer.hidden) filterRegion('');
  scrollToEl(drawer);
  drawer.focus({ preventScroll: true });
  drawer.classList.remove('is-pointed');
  void drawer.offsetWidth; // restart the highlight when the same drawer is pointed at twice
  drawer.classList.add('is-pointed');
}

// Every cross reference on the page is a button carrying what it points at.
document.addEventListener('click', (event) => {
  const link = event.target.closest('[data-person], [data-event], [data-doc]');
  if (!link || link.closest('[role="tablist"]')) return;
  if (link.dataset.person) openPerson(link.dataset.person);
  else if (link.dataset.event) openEvent(link.dataset.event);
  else if (link.dataset.doc) openDoc(link.dataset.doc);
});

// Search over the sample ------------------------------------------------------------------
const input = document.getElementById('q');
const pop = document.getElementById('q-pop');
const list = document.getElementById('q-list');
const empty = pop.querySelector('.search-empty');
const hint = pop.querySelector('.search-hint');
const searchStatus = document.getElementById('q-status');
const entries = JSON.parse(document.getElementById('search-data').textContent);
const kinds = { person: 'شخص', event: 'حدث', doc: 'وثيقة' };
let options = [];
let active = -1;

// Folds the letter forms people type interchangeably, so أ and ا or ة and ه both match.
const fold = (text) => text.toLowerCase()
  .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\s-]+/g, ' ').trim();
entries.forEach((entry) => { entry.haystack = fold(`${entry.label} ${entry.id} ${entry.sub}`); });

function setOpen(open) {
  pop.hidden = !open;
  input.setAttribute('aria-expanded', String(open && options.length > 0));
  if (!open) setActive(-1);
}

function setActive(index) {
  active = index;
  options.forEach((option, i) => option.setAttribute('aria-selected', String(i === index)));
  if (index >= 0) {
    input.setAttribute('aria-activedescendant', options[index].id);
    options[index].scrollIntoView({ block: 'nearest' });
  } else {
    input.removeAttribute('aria-activedescendant');
  }
}

function render() {
  const query = fold(input.value);
  const found = query ? entries.filter((entry) => query.split(' ').every((word) => entry.haystack.includes(word))).slice(0, 8) : [];
  list.replaceChildren(...found.map((entry, i) => {
    const option = document.createElement('li');
    option.id = `q-opt-${i}`;
    option.setAttribute('role', 'option');
    option.dataset.kind = entry.kind;
    option.dataset.key = entry.key;
    option.innerHTML = `<span class="opt-kind">${kinds[entry.kind]}</span><b></b><span class="mono" dir="ltr"></span>`;
    option.querySelector('b').textContent = entry.label;
    option.querySelector('.mono').textContent = entry.id;
    return option;
  }));
  options = [...list.children];
  hint.hidden = Boolean(query);
  empty.hidden = !query || found.length > 0;
  searchStatus.textContent = query ? (found.length ? `${found.length} نتيجة` : 'لا نتيجة') : '';
  setOpen(true);
  setActive(found.length ? 0 : -1);
}

function choose(option) {
  const { kind, key } = option.dataset;
  input.value = '';
  setOpen(false);
  input.blur();
  if (kind === 'person') openPerson(key);
  if (kind === 'event') openEvent(key);
  if (kind === 'doc') openDoc(key);
}

input.addEventListener('input', render);
input.addEventListener('focus', render);
input.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown' && options.length) { event.preventDefault(); setActive((active + 1) % options.length); }
  if (event.key === 'ArrowUp' && options.length) { event.preventDefault(); setActive((active - 1 + options.length) % options.length); }
  if (event.key === 'Enter' && active >= 0) { event.preventDefault(); choose(options[active]); }
  if (event.key === 'Escape') { setOpen(false); input.blur(); }
});
list.addEventListener('mousedown', (event) => event.preventDefault()); // keep focus in the field
list.addEventListener('click', (event) => {
  const option = event.target.closest('[role="option"]');
  if (option) choose(option);
});
input.addEventListener('blur', () => setOpen(false));

document.addEventListener('keydown', (event) => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  if (event.key === '/' && !typing) { event.preventDefault(); input.focus(); }
});

// Images that do not arrive ---------------------------------------------------------------
// The archive hotlinks Commons. If a file fails, say so in place and keep the credit link.
function markMissing(image) {
  const holder = image.closest('figure, .card-photo, .drawer-label, .doc-tab') || image.parentElement;
  if (holder.classList.contains('img-failed')) return;
  holder.classList.add('img-failed');
  const note = document.createElement('span');
  note.className = 'img-missing';
  note.textContent = 'الصورة غير متاحة الآن';
  image.after(note);
}
document.addEventListener('error', (event) => {
  if (event.target.tagName === 'IMG') markMissing(event.target);
}, true);
document.querySelectorAll('img').forEach((image) => {
  if (image.complete && image.naturalWidth === 0 && image.getAttribute('src')) markMissing(image);
});

// Motion ------------------------------------------------------------------------------------
// Staggered lists get their position as --n so the stylesheet can delay each item.
const stillMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.querySelectorAll('.fields, .chain, .catalog-card dl, .stats, .toll dl').forEach((group) => {
  [...group.children].forEach((child, i) => child.style.setProperty('--n', i));
});

// Blocks rise into place the first time they scroll into view. Items of one group follow
// each other by 90ms so a row of cards reads left to right in its own order.
const revealGroups = ['.sec-head', '.regions', '.drawer', '.limit', '.doc-tabs', '.board', '.xref', '.status-key li', '.site-foot > *'];
const revealed = [];
revealGroups.forEach((selector) => {
  document.querySelectorAll(selector).forEach((el, i) => {
    el.classList.add('reveal');
    el.style.setProperty('--d', `${(i % 3) * 90}ms`);
    revealed.push(el);
  });
});
if (stillMotion || !('IntersectionObserver' in window)) {
  revealed.forEach((el) => el.classList.add('is-in'));
} else {
  const watcher = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      watcher.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
  revealed.forEach((el) => watcher.observe(el));
}

// The counts in the hero run up from zero once, when they are first seen.
function countUp(el) {
  const target = Number(el.dataset.count);
  const start = performance.now();
  const tick = (now) => {
    const t = Math.min((now - start) / 1100, 1);
    el.textContent = Math.round(target * (1 - (1 - t) ** 3));
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
if (!stillMotion) document.querySelectorAll('[data-count]').forEach((el) => setTimeout(() => countUp(el), 650));

// Header: it tightens after the first scroll, a red line shows how far down the page you are,
// and the section you are reading is marked in the menu.
const head = document.querySelector('.site-head');
let ticking = false;
function onScroll() {
  ticking = false;
  const max = document.documentElement.scrollHeight - innerHeight;
  head.classList.toggle('is-scrolled', scrollY > 12);
  head.style.setProperty('--progress', max > 0 ? (scrollY / max).toFixed(4) : 0);
}
addEventListener('scroll', () => {
  if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
}, { passive: true });
onScroll();

const menuLinks = [...head.querySelectorAll('nav a')];
const sectionFor = { people: 'file' }; // the people link points at the drawer, the file sits right under it
const spy = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    const id = entry.target.id;
    menuLinks.forEach((link) => {
      const target = link.hash.slice(1);
      link.setAttribute('aria-current', String((sectionFor[target] || target) === id || target === id));
    });
  });
}, { rootMargin: '-45% 0px -50% 0px' });
document.querySelectorAll('main section[id]').forEach((section) => spy.observe(section));
