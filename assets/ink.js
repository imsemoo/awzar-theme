// Only standalone labels become controls. Record links keep their single destination.
(() => {
  const note = document.querySelector('.ink-note');
  const definitions = note.querySelector('.ink-definitions').content;
  const jump = note.querySelector('.ink-jump');
  const text = element => element?.textContent.trim() || '';
  const find = selector => document.querySelector(selector);
  const steps = [...document.querySelectorAll('.steps .step-body')];

  function citation(control) {
    const row = control.closest('li');
    const term = control.closest('dd')?.previousElementSibling;
    const field = text(term);
    const count = find('.count-src');
    const step = control.closest('.step-body');
    if (step || control.closest('ol.chain')) {
      const subject = text(step?.querySelector('h3') || row?.firstElementChild);
      const match = step || steps.find(item => text(item.querySelector('h3')) === subject);
      if (match) {
        const details = [...match.querySelectorAll('.step-text,.step-src > div')];
        const body = details.map(el => el.matches('div') ? text(el.querySelector('dt')) + '  ' + text(el.querySelector('dd')) : text(el));
        return [subject, body.join('  ·  '), '#proof', 'تتبع سلسلة الإثبات'];
      }
      return [subject, '', '#chain', 'قراءة المنهج'];
    }
    if (control.closest('.d-worth')) {
      return ['', text(find('.d-worth p')), '#reading', 'اقرأ حدود الوثيقة'];
    }
    if (control.closest('.e-count')) {
      if (field === 'العدد') {
        return [field, text(count?.lastElementChild) || text(find('.e-count > p')), '#toll', 'راجع الحصيلة ومصدرها'];
      }
      return [field, text(find('.p-hero h1')), '#summary', 'اقرأ وقائع القضية'];
    }
    if (control.closest('.count-src')) {
      return ['مصدر الحصيلة', text(control.parentElement.lastElementChild), '#sources', 'راجع المصادر'];
    }
    if (control.closest('.src-list')) {
      return [text(row.querySelector('small')), text(row.querySelector('p'))];
    }
    if (control.closest('.voice-foot')) {
      return ['الشهادة', [...control.parentElement.children].filter(child => child !== control).map(text).join('  '), '#sources', 'راجع المصادر'];
    }
    if (control.closest('.status-key')) return ['منهج الأرشيف', [...row.querySelector('em').childNodes].map(text).join(' ')];
    const parent = control.parentElement;
    const excerpt = [...parent.childNodes].filter(node => node !== control).map(text).filter(Boolean).join('  ');
    const section = control.closest('section');
    return [field || text(section?.querySelector('h2')), excerpt, find('#sources') ? '#sources' : '', 'راجع المصادر'];
  }

  function open(control, key) {
    const [subject, excerpt, target, label] = citation(control);
    const title = text(control) || text(control.closest('li')?.querySelector('b'));
    note.querySelector('.ink-print').className = 'ink-print g-' + key;
    note.querySelector('h2').textContent = title;
    note.querySelector('.ink-subject').textContent = subject && subject !== title ? subject : '';
    note.querySelector('.ink-context').textContent = excerpt || '';
    const definition = text(definitions.querySelector('[data-mark="' + key + '"]'));
    const documentSeal = control.closest('.d-worth');
    note.querySelector('.ink-definition').textContent = documentSeal ? text(find('.d-says p')) : definition;
    const credit = documentSeal && find('.d-sheet a.credit');
    const source = note.querySelector('.ink-source');
    source.hidden = !credit;
    if (credit) {
      source.href = credit.href;
      source.textContent = 'سجل الصورة  ' + text(find('.d-sheet .date'));
    }
    jump.hidden = !target || !find(target);
    if (!jump.hidden) {
      jump.href = target;
      jump.textContent = label;
    }
    note.querySelector('.ink-method').hidden = !!control.closest('.status-key');
    note.showModal();
    note.scrollTop = 0;
  }

  for (const label of document.querySelectorAll('.status, .seal-line, .seal, .key-seal, .d-worth small')) {
    const mark = label.querySelector('.glyph');
    if (!mark || label.closest('a,button,label,summary,[role="tab"],[role="button"]')) continue;
    const key = [...mark.classList].find(name => name.startsWith('g-')).slice(2);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = label.className + ' ink-trigger';
    button.setAttribute('aria-haspopup','dialog');
    const name = text(label) || text(label.closest('li')?.querySelector('b'));
    const context = text(label.closest('dd')?.previousElementSibling || label.closest('.chain li,.step-head')?.firstElementChild);
    button.setAttribute('aria-label', [name,context,'تفسير الختم'].filter(Boolean).join('  '));
    button.append(...label.childNodes);
    if (label.matches('small')) label.append(button);
    else label.replaceWith(button);
    button.addEventListener('click', () => open(button, key));
  }
  note.addEventListener('click', event => {
    if (event.target.closest('a')) note.close();
    if (event.target !== note) return;
    const rect = note.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) note.close();
  });
})();
