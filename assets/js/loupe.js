// Loupe: a lens follows the pointer over [data-loupe] and shows the high-resolution scan.
// Touch and keyboard users get the full image through the credit link under each scan.
document.querySelectorAll('[data-loupe]').forEach((frame) => {
  const image = frame.querySelector('img[data-zoom]');
  if (!image || !matchMedia('(hover: hover)').matches) return;

  const lens = document.createElement('span');
  lens.className = 'lens';
  lens.setAttribute('aria-hidden', 'true');
  frame.appendChild(lens);

  const zoom = 2.6;
  let loaded = false;

  frame.addEventListener('pointerenter', () => {
    if (!loaded) {
      lens.style.backgroundImage = `url("${image.dataset.zoom}")`;
      loaded = true;
    }
    frame.classList.add('is-zooming');
  });
  frame.addEventListener('pointerleave', () => frame.classList.remove('is-zooming'));
  frame.addEventListener('pointermove', (event) => {
    const box = image.getBoundingClientRect();
    const frameBox = frame.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    const inside = x >= 0 && y >= 0 && x <= box.width && y <= box.height;
    frame.classList.toggle('is-zooming', inside);
    if (!inside) return;
    lens.style.left = `${event.clientX - frameBox.left}px`;
    lens.style.top = `${event.clientY - frameBox.top}px`;
    lens.style.backgroundSize = `${box.width * zoom}px ${box.height * zoom}px`;
    const half = lens.offsetWidth / 2;
    lens.style.backgroundPosition = `${-(x * zoom - half)}px ${-(y * zoom - half)}px`;
  });
});
