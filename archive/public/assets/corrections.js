(() => {
  const form = document.getElementById('draft');
  const record = form.elements.record;
  const topic = form.elements.topic;
  const excerpt = form.elements.excerpt;
  const proposal = form.elements.proposal;
  const citation = form.elements.citation;
  const correctionLabel = proposal.labels[0].textContent;
  const link = form.querySelector('.record-link');
  const status = form.querySelector('output');
  const heading = form.querySelector('.sheet-heading strong');
  const choices = [...record.options];
  const requested = new URLSearchParams(location.search).get('record');
  if (choices.some(option => option.value === requested)) record.value = requested;

  function updateDraft() {
    const reply = form.elements.kind.value === 'reply';
    const other = record.value === 'other';
    topic.disabled = !other;
    topic.required = other;
    topic.closest('.draft-field').hidden = !other;
    const file = record.value && !other;
    link.hidden = !file;
    if (file) {
      link.href = record.value;
      link.textContent = 'افتح ' + record.selectedOptions[0].textContent.split(' · ').pop() + ' ↗';
      link.setAttribute('aria-label', link.textContent + ' في تبويب جديد');
    } else link.removeAttribute('href');

    heading.textContent = reply ? 'مسودة حق الرد' : 'مسودة تصحيح';
    const label = reply ? 'نص الرد' : correctionLabel;
    proposal.labels[0].textContent = label;
    document.getElementById('preview-label').textContent = label;
    proposal.placeholder = reply ? 'اكتب ردّك على العبارة المحدّدة.' : 'اكتب الصياغة الأدق وسبب التصحيح.';
    const selected = record.value ? record.selectedOptions[0].textContent : '';
    const subject = other && topic.value.trim() ? selected + ' · ' + topic.value.trim() : selected;
    document.getElementById('preview-record').textContent = subject || 'لم تختر ملفًا بعد';
    for (const field of [excerpt, proposal, citation]) {
      const preview = document.getElementById('preview-' + field.id);
      preview.textContent = field.value.trim() || '—';
      if (field === citation) preview.parentElement.hidden = !field.value.trim();
    }
    status.textContent = '';
  }

  function validate(field) {
    const invalid = field.required && !field.value.trim();
    const message = document.getElementById(field.id + '-error');
    if (invalid) {
      field.setAttribute('aria-invalid', 'true');
      message.textContent = field === record ? 'اختر ملفًا أو موضوعًا آخر.' : 'أكمل حقل «' + field.labels[0].textContent + '».';
    } else {
      field.removeAttribute('aria-invalid');
      message.textContent = '';
    }
    return !invalid;
  }

  const fields = [record, topic, excerpt, proposal];
  form.addEventListener('input', () => {
    updateDraft();
    for (const field of fields) {
      if (field.hasAttribute('aria-invalid')) validate(field);
    }
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    updateDraft();
    const invalid = fields.filter(field => !validate(field));
    if (invalid.length) {
      invalid[0].focus();
      return;
    }

    const lines = ['أوزار · ' + heading.textContent + ' · لم تُرسل'];
    for (const row of form.querySelectorAll('.draft-sheet dl > div')) {
      if (!row.hidden) lines.push(row.querySelector('dt').textContent, row.querySelector('dd').textContent);
    }
    const file = new Blob([lines.join('\n\n')], { type: 'text/plain;charset=utf-8' });
    const download = document.createElement('a');
    download.href = URL.createObjectURL(file);
    download.download = form.elements.kind.value === 'reply' ? 'awzar-reply.txt' : 'awzar-correction.txt';
    download.click();
    setTimeout(() => URL.revokeObjectURL(download.href), 5000);
    status.textContent = 'بدأ تنزيل المسودة على جهازك. لم تُرسل إلى الأرشيف.';
  });

  updateDraft();
  form.hidden = false;
  window.addEventListener('pageshow', updateDraft);
})();
