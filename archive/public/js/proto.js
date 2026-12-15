/* AWZAR R3 prototype behaviour.
   The page reads complete without this file: every profile and every chain is in the HTML.
   The script only folds them into tabs, opens the shelf spines, moves the lens and draws the thread. */

document.documentElement.classList.add('js');

/* Tabs: the selected tab shows its panel and the rest are hidden.
   Arrow keys move between tabs; in this right-to-left page the left arrow means "next". */
function setUpTabs(list, onSelect) {
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  const panelOf = (tab) => document.getElementById(tab.getAttribute('aria-controls'));

  function select(tab) {
    for (const other of tabs) {
      const isCurrent = other === tab;
      other.setAttribute('aria-selected', String(isCurrent));
      other.tabIndex = isCurrent ? 0 : -1;
      panelOf(other).hidden = !isCurrent;
    }
    if (onSelect) onSelect(panelOf(tab));
  }

  list.addEventListener('click', (event) => {
    const tab = event.target.closest('[role="tab"]');
    if (tab) select(tab);
  });

  list.addEventListener('keydown', (event) => {
    const current = tabs.indexOf(document.activeElement);
    if (current < 0) return;
    const step = { ArrowLeft: 1, ArrowDown: 1, ArrowRight: -1, ArrowUp: -1 }[event.key];
    let next = current;
    if (step) next = (current + step + tabs.length) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else return;
    event.preventDefault();
    select(tabs[next]);
    tabs[next].focus();
  });

  select(tabs.find((tab) => tab.getAttribute('aria-selected') === 'true') || tabs[0]);
}

/* The shelf: pointing at a spine, or tabbing to it, pulls that file forward. */
function setUpShelf(shelf) {
  const spines = [...shelf.querySelectorAll('.spine')];
  const open = (spine) => spines.forEach((other) => other.classList.toggle('is-open', other === spine));
  for (const spine of spines) {
    spine.addEventListener('pointerenter', (event) => { if (event.pointerType !== 'touch') open(spine); });
    spine.addEventListener('focusin', () => open(spine));
  }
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
if (faces) setUpTabs(faces);

const shelf = document.querySelector('.spines');
if (shelf) setUpShelf(shelf);

const sheet = document.querySelector('.sheet');
if (sheet) setUpLens(sheet);

const chain = document.querySelector('.chain');
if (chain) {
  let seen = false;
  setUpTabs(chain.querySelector('.chain-pick'), (table) => { if (seen) drawThread(table); });
  new IntersectionObserver((entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    seen = true;
    drawThread(chain.querySelector('.chain-table:not([hidden])'));
    observer.disconnect();
  }, { threshold: 0.35 }).observe(chain);
}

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

function shelfNavigation(list) {
  const controls = document.querySelector('.shelf-controls');
  const [back, next] = controls.querySelectorAll('button');
  const position = controls.querySelector('output');
  const items = [...list.children];
  let current = 0;
  function update() {
    controls.hidden = list.scrollWidth <= list.clientWidth + 1;
    if (controls.hidden) return;
    const right = list.getBoundingClientRect().right;
    const atEnd = list.scrollWidth - list.clientWidth - Math.abs(list.scrollLeft) < 2;
    current = atEnd ? items.length - 1 : items.findLastIndex(item => item.getBoundingClientRect().right >= right - 2);
    back.disabled = current <= 0;
    next.disabled = atEnd;
    position.value = (current + 1) + ' / ' + items.length;
  }
  function move(step) {
    const distance = items[0].offsetLeft - items[1].offsetLeft;
    list.scrollBy({ left: -step * distance, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  back.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  list.addEventListener('scroll', update, { passive: true });
  new ResizeObserver(update).observe(list);
  update();
}
shelfNavigation(shelf);

// A native dialog handles focus containment, Escape and return to the opener.
function documentViewer(viewer) {
  const opener = document.querySelector('.open-viewer');
  const picker = viewer.querySelector('select');
  const stage = viewer.querySelector('.viewer-stage');
  const image = stage.querySelector('img');
  const status = viewer.querySelector('[role=status]');
  const [minus, plus] = viewer.querySelectorAll('[data-step]');
  let zoom = 1;
  function scale(value) {
    const ratio = value / zoom;
    const centerX = stage.scrollLeft + stage.clientWidth / 2;
    const centerY = stage.scrollTop + stage.clientHeight / 2;
    zoom = value;
    image.style.width = (100 * zoom) + '%';
    stage.scrollLeft = centerX * ratio - stage.clientWidth / 2;
    stage.scrollTop = centerY * ratio - stage.clientHeight / 2;
    minus.disabled = zoom === 1;
    plus.disabled = zoom === 4;
    status.textContent = 'التكبير ' + zoom * 100 + '٪';
  }
  function showDocument() {
    const option = picker.selectedOptions[0];
    viewer.querySelector('a').href = option.dataset.file;
    image.alt = option.textContent;
    scale(1);
    stage.scrollTo(0, 0);
    image.hidden = false;
    image.src = picker.value;
    status.textContent = 'جارٍ تحميل الصورة…';
    minus.disabled = plus.disabled = true;
  }
  image.addEventListener('load', () => scale(1));
  image.addEventListener('error', () => {
    image.hidden = true;
    status.textContent = 'تعذّر تحميل الصورة. يمكنك فتح بيانات الوثيقة أو اختيار وثيقة أخرى.';
  });
  [minus, plus].forEach(button => button.addEventListener('click', () => scale(zoom + Number(button.dataset.step))));
  picker.addEventListener('change', showDocument);
  opener.addEventListener('click', () => {
    viewer.showModal();
    showDocument();
  });
  opener.hidden = false;
}
documentViewer(document.querySelector('.viewer'));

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
