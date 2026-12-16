(() => {
  const form = document.querySelector('.source-filters');
  const query = form.elements.query;
  const rights = form.elements.rights;
  const groups = [...document.querySelectorAll('.credits')];
  const records = [...document.querySelectorAll('.source-row')].map(row => {
    const title = row.querySelector('.source-file span').textContent;
    const report = document.createElement('a');
    report.textContent = 'إبلاغ عن خطأ';
    report.setAttribute('aria-label', 'إبلاغ عن خطأ في صورة ' + title);
    report.href = 'corrections.html?record=' + encodeURIComponent(row.querySelector('.source-file').getAttribute('href').split('#')[0]);
    report.className = 'source-report';
    const actions = document.createElement('div');
    actions.className = 'source-actions';
    row.append(actions);
    actions.append(row.querySelector('.source-copy'), report);
    const owner = row.querySelector('.source-owner').textContent;
    const license = row.querySelector('.source-license').textContent;
    const link = row.querySelector('.credit').href;
    const copy = row.querySelector('.source-copy');
    copy.hidden = false;
    copy.setAttribute('aria-label', 'نسخ الإحالة لصورة ' + title);
    copy.addEventListener('click', () => copyCredit(['صورة ملف ' + title, owner, license, link].join(' — '), title));
    return { row, search: normalize(title + ' ' + owner), license: license.replace(/\s+[\d٫.]+$/, '') };
  });

  function normalize(value) {
    return value.trim().toLowerCase().replace(/[ـً-ْ]/g, '').replace(/[إأآ]/g, 'ا').replace(/\s+/g, ' ');
  }

  function filter() {
    const term = normalize(query.value);
    let count = 0;
    for (const record of records) {
      record.row.hidden = !record.search.includes(term) || (rights.value !== '' && record.license !== rights.value);
      if (!record.row.hidden) count++;
    }
    for (const group of groups) group.hidden = !group.querySelector('.source-row:not([hidden])');
    form.querySelector('output').value = count + ' من ' + records.length;
    document.querySelector('.source-empty').hidden = count > 0;
  }

  let timer;
  async function copyCredit(text, title) {
    const feedback = document.querySelector('.copy-feedback');
    try {
      await navigator.clipboard.writeText(text);
      feedback.textContent = 'نُسخت الإحالة لصورة ' + title;
      clearTimeout(timer);
      timer = setTimeout(() => { feedback.textContent = ''; }, 3500);
    } catch {
      window.prompt('انسخ الإحالة من هنا', text);
    }
  }

  form.hidden = false;
  form.addEventListener('input', filter);
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('reset', event => {
    event.preventDefault();
    query.value = '';
    rights.value = '';
    filter();
  });
  // Restore a filtered-out destination before the reading index follows its anchor.
  document.querySelector('.jump')?.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (link && document.getElementById(link.hash.slice(1))?.hidden) {
      form.reset();
    }
  });
  window.addEventListener('pageshow', filter);
  filter();
})();
