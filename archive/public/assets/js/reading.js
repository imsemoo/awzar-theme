(() => {
  const name = document.querySelector('.desktop-name h1');
  if (name) {
    const narrow = matchMedia('(max-width: 760px)');
    const placeTitle = () => document.querySelector(narrow.matches ? '.mobile-name' : '.desktop-name').append(name);
    placeTitle();
    narrow.addEventListener('change', placeTitle);
  }

  const sections = [...document.querySelectorAll('main section[id]')].filter(section => section.querySelector('h2'));
  if (sections.length > 1) {
    const jump = document.createElement('details');
    jump.className = 'jump';
    const summary = document.createElement('summary');
    summary.textContent = 'فهرس القراءة';
    jump.append(summary);
    const nav = document.createElement('nav');
    nav.setAttribute('aria-label', 'التنقل بين أقسام الصفحة');
    sections.forEach(section => {
      const a = document.createElement('a');
      a.href = '#' + section.id;
      a.textContent = section.querySelector('h2').textContent;
      nav.append(a);
    });
    jump.append(nav);
    document.querySelector('.site-head').after(jump);
    document.addEventListener('click', e => {
      if (!summary.contains(e.target)) jump.open = false;
    });
    document.addEventListener('keydown', e => {
      if (jump.open && e.key === 'Escape') {
        jump.open = false;
        summary.focus();
      }
    });
    jump.addEventListener('focusout', e => {
      if (!jump.contains(e.relatedTarget)) jump.open = false;
    });
  }

  const viewer = document.querySelector('.viewer');
  if (viewer) {
    const link = viewer.querySelector('a');
    function targetCatalog() {
      link.hash = 'catalog';
    }
    viewer.querySelector('select').addEventListener('change', targetCatalog);
    document.querySelector('.open-viewer').addEventListener('click', targetCatalog);
    link.addEventListener('click', () => viewer.close());
  }
})();

if (document.body.classList.contains('trial')) {
  const bar = document.createElement('div');
  bar.className = 'record-tools';
  bar.innerHTML = '<button type="button">نسخ الاستشهاد</button><button type="button">طباعة الملف</button><output></output>';
  const [copy, printRecord] = bar.querySelectorAll('button');
  copy.addEventListener('click', async () => {
    const title = document.querySelector('h1').textContent;
    const id = document.querySelector('.crumbs .fid').textContent;
    const citation = ['أوزار', title, id, location.origin + location.pathname].join('، ');
    try {
      await navigator.clipboard.writeText(citation);
      bar.querySelector('output').textContent = 'تم نسخ الاستشهاد برابط المعاينة المحلية';
    } catch {
      const text = bar.querySelector('textarea') || document.createElement('textarea');
      text.readOnly = true;
      text.setAttribute('aria-label', 'انسخ الاستشهاد برابط المعاينة المحلية');
      text.value = citation;
      bar.append(text);
      text.select();
    }
  });
  printRecord.addEventListener('click', () => window.print());
  document.querySelector('main').after(bar);
}
