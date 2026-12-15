(() => {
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
const dialog = document.querySelector('.viewer');
if (dialog) documentViewer(dialog);
})();
