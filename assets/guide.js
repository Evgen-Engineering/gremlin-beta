(() => {
  'use strict';
  // Both languages are in the page. A Russian section has the id of the English one plus "-ru".
  // English is the default; ?lang=ru or a link to a Russian section opens Russian.
  const titles = { en: 'Gremlin | Beta guide', ru: 'Gremlin | Инструкция беты' };
  function show(l) {
    document.documentElement.lang = l;
    document.title = titles[l];
    document.querySelectorAll('[data-l]').forEach(el => { el.hidden = el.dataset.l !== l; });
    document.querySelectorAll('[data-page]').forEach(a => { a.href = a.getAttribute('href').split('?')[0] + (l === 'ru' ? '?lang=ru' : ''); });
    document.querySelectorAll('[data-set]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.set === l)));
  }
  function open(id) { const el = id && document.getElementById(id); if (el) el.scrollIntoView(); }
  // The buttons are at the top of the page, so the other language is shown from its beginning.
  document.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => {
    show(b.dataset.set);
    history.replaceState(null, '', location.pathname + (b.dataset.set === 'ru' ? '?lang=ru' : ''));
  }));
  function follow() {
    const id = decodeURIComponent(location.hash.slice(1));
    const l = id && document.getElementById(id) ? (id.endsWith('-ru') ? 'ru' : 'en') : new URLSearchParams(location.search).get('lang') === 'ru' ? 'ru' : 'en';
    show(l);
    open(id);
  }
  addEventListener('hashchange', follow);
  // The contents stand open beside the text on a wide window and folded above it on a narrow one.
  const narrow = matchMedia('(max-width: 900px)');
  const fold = () => document.querySelectorAll('.toc').forEach(t => { t.open = !narrow.matches; });
  narrow.addEventListener('change', fold);
  fold();
  follow();
})();
