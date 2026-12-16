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

  function scale(value, point, anchor) {
    if (!image.naturalWidth || image.hidden) return;
    const box = stage.getBoundingClientRect();
    const rect = image.getBoundingClientRect();
    const cx = anchor?.x ?? box.left + stage.clientWidth / 2;
    const cy = anchor?.y ?? box.top + stage.clientHeight / 2;
    const x = point ? Number(point.dataset.x) / 100 : (cx - rect.left) / rect.width;
    const y = point ? Number(point.dataset.y) / 100 : (cy - rect.top) / rect.height;
    zoom = Math.max(1, Math.min(4, value));
    select(zoom === 1 ? reset : point);
    const fit = Math.min(stage.clientWidth, stage.clientHeight * image.naturalWidth / image.naturalHeight);
    image.style.width = fit * zoom + 'px';
    stage.classList.toggle('is-zoomed', zoom > 1);
    stage.scrollTo(x * image.clientWidth - (cx - box.left), y * image.clientHeight - (cy - box.top));
    minus.disabled = zoom === 1;
    plus.disabled = zoom === 4;
    status.textContent = 'التكبير ' + Math.round(zoom * 100) + '٪';
  }

  // Native scrolling handles one finger. Preserve the midpoint of a two-finger zoom.
  const distance = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  let pinch;
  stage.addEventListener('touchstart', e => {
    if (e.touches.length === 2) pinch = distance(e.touches) / zoom;
  }, {passive: true});
  stage.addEventListener('touchmove', e => {
    if (e.touches.length !== 2 || !pinch) return;
    if (e.cancelable) e.preventDefault();
    const [a, b] = e.touches;
    scale(distance(e.touches) / pinch, null, {x:(a.clientX+b.clientX)/2, y:(a.clientY+b.clientY)/2});
  }, {passive: false});
  image.draggable = false;
  stage.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button === 0 && zoom > 1) stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && stage.hasPointerCapture(e.pointerId)) stage.scrollBy(-e.movementX, -e.movementY);
  });
  new ResizeObserver(() => {
    if (viewer.open && image.complete && image.naturalWidth) scale(zoom, points.find(p => p.getAttribute('aria-pressed') === 'true'));
  }).observe(stage);

  function showDocument() {
    const option = picker.selectedOptions[0];
    viewer.querySelector('a').href = option.dataset.file;
    viewer.querySelector('.viewer-reading p').textContent = option.dataset.reading;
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
