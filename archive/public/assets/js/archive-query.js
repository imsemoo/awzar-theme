// Normalize Arabic spelling and numerals without changing the displayed record.
const fold = text => text.toLowerCase()
  .replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15))
  .replace(/[ـ\u064b-\u065f\u0670\u200e\u200f]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/[\s–—-]+/g, ' ').trim();

// A prefix selects one collection. A bare number can belong to several collections.
function archiveQuery(text, serials) {
  const query = fold(text);
  const match = query.match(/^([شحو])? ?(\d{1,5})$/);
  const number = match && match[2].padStart(5, '0');
  const exact = match && (match[1] || serials.some(code => code.endsWith(' ' + number)));
  const words = query.split(' ').filter(Boolean);
  return {
    words: exact ? [] : words,
    matches(serial, content) {
      if (!exact) return words.every(word => content.includes(word));
      return match[1] ? serial === match[1] + ' ' + number : serial.endsWith(' ' + number);
    }
  };
}
