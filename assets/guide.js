(() => {
  'use strict';
  // All four languages are in the page. A section has the id of the English one plus "-ru", "-de" or "-es".
  // English is the default; ?lang= or a link to a section of another language opens that language.
  const GL = window.GremlinLang, titles = ['Gremlin | Beta guide', 'Gremlin | Инструкция беты', 'Gremlin | Beta-Anleitung', 'Gremlin | Guía de la beta'];
  const part = /-(ru|de|es)$/;
  const here = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch (_) { return ''; } };
  const own = (id, l) => id.replace(part, '') + (l === 'en' ? '' : '-' + l);
  function show(l) {
    GL.draw(l, titles);
    document.querySelectorAll('[data-l]').forEach(el => { el.hidden = el.dataset.l !== GL.now; });
  }
  function open(id) { const el = id && document.getElementById(id); if (el) el.scrollIntoView(); }
  // The buttons are at the top of the page. After a link to a section the other language opens at the same section, otherwise at its beginning.
  GL.onSwitch(() => {
    const id = here() && own(here(), GL.now), there = id && document.getElementById(id);
    history.replaceState(null, '', location.pathname + GL.query() + (there ? '#' + id : ''));
    show(GL.now);
    if (there) open(id);
  });
  function follow() {
    let id = here();
    const l = document.getElementById(id) && part.test(id) ? id.match(part)[1] : new URLSearchParams(location.search).get('lang') || 'en';
    show(l);
    // ?lang=de#install means the German section too.
    id = id && own(id, GL.now);
    if (document.getElementById(id)) history.replaceState(null, '', location.pathname + GL.query() + '#' + id);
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
