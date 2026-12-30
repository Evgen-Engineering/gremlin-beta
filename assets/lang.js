/* The language of the page, the same on all four pages: ?lang=ru, ?lang=de or ?lang=es, English without it. Loaded before the script of the page. */
window.GremlinLang = (() => {
  'use strict';
  const all = ['en', 'ru', 'de', 'es'];
  const known = v => (all.includes(v) ? v : 'en');
  const GL = {
    all,
    names: { en: 'English', ru: 'Русский', de: 'Deutsch', es: 'Español' },
    now: known(new URLSearchParams(location.search).get('lang')),
    query: (l = GL.now) => (l === 'en' ? '' : '?lang=' + l),
    // One text in the order of `all`.
    t: a => a[all.indexOf(GL.now)],
    // Texts, labels, links and buttons of the page. English stands in the page itself, the others in data-ru, data-de, data-es.
    draw(l, title) {
      GL.now = known(l);
      document.documentElement.lang = GL.now;
      document.title = GL.t(title);
      document.querySelectorAll('[data-ru]').forEach(e => { e.dataset.en ??= e.textContent; e.textContent = e.dataset[GL.now]; });
      document.querySelectorAll('[data-label-ru]').forEach(e => { e.dataset.labelEn ??= e.getAttribute('aria-label'); e.setAttribute('aria-label', e.getAttribute('data-label-' + GL.now)); });
      document.querySelectorAll('[data-lang-link]').forEach(a => { a.href = a.getAttribute('href').split('?')[0] + GL.query(); });
      document.querySelectorAll('[data-set]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.set === GL.now)));
    },
    onSwitch(fn) { document.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => { GL.now = known(b.dataset.set); history.replaceState(null, '', location.pathname + GL.query() + location.hash); fn(); })); },
  };
  return GL;
})();
