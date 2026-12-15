(() => {
  const tools = document.querySelector('.tools');
  if (tools) {
    const list = document.querySelector('.catalog');
    const rows = Array.from(list.children);
    const fold = s => s.toLowerCase().normalize('NFKD').replace(/[\u064b-\u065fـ]/g, '')
      .replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[-–]/g, ' ').trim();
    const params = new URL(location.href).searchParams;
    const {q, facet, sort} = tools.elements;
    for (const control of [q, facet, sort]) {
      const value = params.get(control.name);
      if (value && (!control.options || [...control.options].some(option => option.value === value))) {
        control.value = value;
      }
    }
    const apply = () => {
      const terms = fold(q.value).split(/\s+/);
      const code = /^[شحو]-\d{5}$/.test(q.value.trim()) ? q.value.trim() : '';
      const ordered = [...rows];
      if (sort.value === 'az') ordered.sort((a,b) => a.dataset.name.localeCompare(b.dataset.name, 'ar'));
      if (['early','late'].includes(sort.value)) {
        ordered.sort((a,b) => (a.dataset.year - b.dataset.year) * (sort.value === 'early' ? 1 : -1));
      }
      let count = 0;
      for (const row of ordered) {
        const search = fold(row.textContent + ' ' + row.dataset.words);
        row.hidden = Boolean(facet.value && row.dataset.facet !== facet.value) || !(code ? row.dataset.words.split(' ')[0] === code : terms.every(t => search.includes(t)));
        if (!row.hidden) count++;
      }
      if (ordered.some((row,i) => list.children[i] !== row)) list.append(...ordered);
      tools.querySelector('button[type="reset"]').disabled = !(q.value || facet.value || sort.value);
      document.querySelector('.count-line output').textContent = count + ' من ' + rows.length;
      document.querySelector('.no-match').hidden = count !== 0;
      const url = new URL(location.href);
      for (const control of [q,facet,sort]) {
        if (control.value.trim()) url.searchParams.set(control.name,control.value.trim());
        else url.searchParams.delete(control.name);
      }
      history.replaceState(null, '', url);
    };
    tools.hidden = false;
    tools.addEventListener('input', apply);
    tools.addEventListener('submit', event => {event.preventDefault(); apply();});
    tools.addEventListener('reset', () => requestAnimationFrame(() => {apply(); q.focus();}));
    apply();
  }
  document.querySelectorAll('.plate img').forEach(image => {
    const unavailable = () => {
      image.hidden = true;
      image.parentElement.classList.add('unavailable');
    };
    image.addEventListener('error', unavailable);
    if (image.complete && !image.naturalWidth) unavailable();
  });
  const draft = document.querySelector('#draft');
  if (draft) {
    const record = draft.elements.record;
    const ref = new URL(location.href).searchParams.get('record');
    if ([...record.options].some(option => option.value === ref)) record.value = ref;
    draft.addEventListener('submit', event => {
      event.preventDefault();
      const lines = ['أوزار · مسودة تصحيح محلية', record.selectedOptions[0].textContent];
      for (const field of draft.querySelectorAll('textarea')) {
        if (field.required && !field.value.trim()) { field.focus(); return; }
        if (field.value.trim()) lines.push(field.labels[0].textContent.trim(), field.value.trim());
      }
      const file = URL.createObjectURL(new Blob([lines.join('\n\n')], {type:'text/plain;charset=utf-8'}));
      const link = document.createElement('a');
      link.href = file;
      link.download = 'awzar-correction.txt';
      link.click();
      setTimeout(() => URL.revokeObjectURL(file), 5000);
      draft.querySelector('output').textContent = 'بدأ تنزيل المسودة. لم يتم إرسالها.';
    });
    draft.hidden = false;
  }
  if (document.body.classList.contains('view-readings')) {
    const legacy = document.getElementById(location.hash.slice(1));
    if (legacy?.matches('.book-list li')) location.replace(legacy.querySelector('a').href);
  }
})();
