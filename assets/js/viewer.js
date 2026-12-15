// One accessible viewer for the home reading room and document pages.
(() => {
  const viewer = document.querySelector('.viewer');
  const opener = document.querySelector('.open-viewer');
  const picker = viewer.querySelector('select');
  const stage = viewer.querySelector('.viewer-stage');
  const image = stage.querySelector('img');
  const status = viewer.querySelector('[role=status]');
  const [minus, plus] = viewer.querySelectorAll('[data-step]');
  const tour = viewer.querySelector('.ink-tour');
  const points = [...tour.querySelectorAll('[data-file]')];
  const reset = tour.querySelector('[data-reset]');
  let zoom = 1;

  function select(point) {
    for (const button of [reset, ...points]) button.setAttribute('aria-pressed', button === point);
    tour.querySelector('p').textContent = point?.dataset.note || '';
  }

  function scale(value, point) {
    const x = point ? Number(point.dataset.x) / 100 : (stage.scrollLeft + stage.clientWidth / 2) / image.clientWidth;
    const y = point ? Number(point.dataset.y) / 100 : (stage.scrollTop + stage.clientHeight / 2) / image.clientHeight;
    zoom = Math.max(1, Math.min(4, value));
    select(zoom === 1 ? reset : point);
    image.style.width = zoom * 100 + '%';
    stage.scrollTo(zoom === 1 ? 0 : x * image.clientWidth - stage.clientWidth / 2,
                   zoom === 1 ? 0 : y * image.clientHeight - stage.clientHeight / 2);
    minus.disabled = zoom === 1;
    plus.disabled = zoom === 4;
    status.textContent = 'التكبير ' + zoom * 100 + '٪';
  }

  function showDocument() {
    const option = picker.selectedOptions[0];
    viewer.querySelector('a').href = option.dataset.file;
    image.alt = option.textContent;
    image.hidden = false;
    tour.hidden = true;
    for (const point of points) point.hidden = point.dataset.file !== option.dataset.file;
    status.textContent = 'جار تحميل الصورة';
    minus.disabled = plus.disabled = true;
    image.src = picker.value;
  }

  image.addEventListener('load', () => {
    tour.hidden = points.every(point => point.hidden);
    scale(1);
  });
  image.addEventListener('error', () => {
    image.hidden = true;
    tour.hidden = true;
    status.textContent = 'تعذر تحميل الصورة يمكنك فتح بيانات الوثيقة أو اختيار وثيقة أخرى';
  });
  for (const point of points) point.addEventListener('click', () => scale(3, point));
  reset.addEventListener('click', () => scale(1));
  for (const button of [minus, plus]) {
    button.addEventListener('click', () => scale(zoom + Number(button.dataset.step)));
  }
  picker.addEventListener('change', showDocument);
  opener.addEventListener('click', () => {
    viewer.showModal();
    showDocument();
  });
  opener.hidden = false;
})();
