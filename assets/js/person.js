// The person file page. Everything is readable without this script: it only adds the reading
// progress line, the marker for the section you are in, and the entrance of each block.
document.documentElement.classList.add('js');

const stillMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Stagger: children of these lists come in one after another.
document.querySelectorAll('.chain, .p-facts, .steps, .p-timeline, .ledger ul, .toll dl, .src-list, .m-rule').forEach((list) => {
  [...list.children].forEach((child, i) => child.style.setProperty('--n', i));
});

// Blocks rise into place the first time they are seen.
const blocks = [...document.querySelectorAll(
  '.p-sec .sec-head, .ledger-col, .steps, .findings, .event-card, .toll, .p-timeline, .ev-card, .src-list, .rel-card, .site-foot > *'
)];
blocks.forEach((el) => el.classList.add('reveal'));
if (stillMotion || !('IntersectionObserver' in window)) {
  blocks.forEach((el) => el.classList.add('is-in'));
} else {
  const watcher = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      watcher.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.1 });
  blocks.forEach((el) => watcher.observe(el));
}

// Header: tightens after the first scroll and draws how far down the file you are.
const head = document.querySelector('.site-head');
let ticking = false;
function onScroll() {
  ticking = false;
  const max = document.documentElement.scrollHeight - innerHeight;
  head.classList.toggle('is-scrolled', scrollY > 12);
  head.style.setProperty('--progress', max > 0 ? (scrollY / max).toFixed(4) : 0);
}
addEventListener('scroll', () => {
  if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
}, { passive: true });
onScroll();

// The rail marks the section being read.
const railLinks = [...document.querySelectorAll('.p-rail nav a')];
if (railLinks.length && 'IntersectionObserver' in window) {
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      railLinks.forEach((link) => {
        if (link.hash.slice(1) === entry.target.id) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-30% 0px -60% 0px' });
  document.querySelectorAll('.p-sec[id]').forEach((section) => spy.observe(section));
}

// A portrait or scan that fails to load says so instead of leaving a grey box.
document.querySelectorAll('main img').forEach((image) => {
  image.addEventListener('error', () => {
    const holder = image.closest('figure') || image.parentElement;
    holder.classList.add('img-failed');
    holder.dataset.failed = 'الصورة غير متاحة الآن';
  }, { once: true });
});
