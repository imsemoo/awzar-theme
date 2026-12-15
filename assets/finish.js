(() => {
  // Keep the original links, alt text, captions and controls when a remote image fails.
  function missing(image) {
    if (image.closest('.viewer,.plate') || image.classList.contains('missing-image')) return;
    image.classList.add('missing-image');
    image.removeAttribute('srcset');
    image.src = 'assets/unavailable.svg';
    image.alt = image.alt ? image.alt + ' · الصورة غير متاحة' : '';
  }
  document.querySelectorAll('main img[src^="https:"]').forEach(image => {
    image.addEventListener('error', () => missing(image), {once: true});
    if (image.complete && !image.naturalWidth) missing(image);
  });

  const toolbar = document.querySelector('.record-tools');
  const correction = document.querySelector('.correction-link');
  if (toolbar && correction) toolbar.append(correction);

  const jump = document.querySelector('.jump');
  const header = document.querySelector('.site-head');
  const rail = document.querySelector('.p-rail');

  if (jump) {
    const position = document.createElement('span');
    position.className = 'position';
    position.setAttribute('aria-hidden','true');
    jump.querySelector('summary').append(position);
    const links = [...jump.querySelectorAll('nav a')];
    const entries = links.map(link => document.getElementById(link.hash.slice(1)));
    let active = -2;
    function mark() {
      const offset = header.offsetHeight + jump.querySelector('summary').offsetHeight + 55;
      const next = entries.findLastIndex(section => section && section.getBoundingClientRect().top <= offset);
      if (next === active) return;
      active = next;
      position.textContent = active < 0 ? '' : links[active].textContent;
      links.forEach((a,i) => {
        if (i === active) a.setAttribute('aria-current','location');
        else a.removeAttribute('aria-current');
      });
      if (rail && active >= 0 && rail.scrollHeight > rail.clientHeight) {
        const target = rail.querySelector('a[href="' + links[active].hash + '"]');
        if (!target) return;
        const row = target.getBoundingClientRect();
        const box = rail.getBoundingClientRect();
        if (row.top < box.top || row.bottom > box.bottom) rail.scrollTop += row.top - box.top - box.height / 3;
      }
    }
    let queued = false;
    function schedule() {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; mark(); });
    }
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',schedule);
    mark();
  }

  const menu = document.querySelector('.menu-toggle');
  if (menu) {
    const viewport = matchMedia(document.body.classList.contains('r4') ? '(max-width: 74rem)' : '(max-width: 72rem)');
    viewport.addEventListener('change', () => menu.setAttribute('aria-expanded','false'));
    menu.addEventListener('click', () => { if (jump) jump.open = false; });
  }

  // Large horizontal lists should reveal the newly selected tab without moving the page.
  document.querySelectorAll('[role=tablist]').forEach(list => {
    const reveal = tab => {
      if (!tab || list.scrollWidth <= list.clientWidth) return;
      const item = tab.getBoundingClientRect();
      const visible = list.getBoundingClientRect();
      if (item.left < visible.left || item.right > visible.right) {
        list.scrollLeft += item.left - visible.left - (visible.width - item.width)/2;
      }
    };
    list.addEventListener('click', e => reveal(e.target.closest('[role=tab]')));
    list.addEventListener('focusin', e => reveal(e.target.closest('[role=tab]')));
  });

  // Do not show a zoom lens over the touch viewer. Preserve the full-size link.
  const stage = document.querySelector('.viewer-stage');
  if (stage) {
    const viewer = stage.closest('dialog');
    const controls = [...viewer.querySelectorAll('button[data-step]')];
    stage.tabIndex = 0;
    document.querySelector('.open-viewer').addEventListener('click', () => stage.focus({preventScroll:true}));
    viewer.addEventListener('keydown', e => {
      if (e.target.closest('select') || e.ctrlKey || e.metaKey) return;
      if (e.key === '+' || e.key === '=') controls[1].click();
      if (e.key === '-') controls[0].click();
    });
  }
})();
