(() => {
  'use strict';
  // The application ID lives in one variable of this page and goes out only in the body of a request. Never in an address, a log or a store.
  const $ = id => document.getElementById(id);
  const endpoint = (window.GREMLIN || {}).downloads || '';
  let ru = new URLSearchParams(location.search).get('lang') === 'ru';
  let code = '', data = null, busy = false, stateKey = '', errorKey = '';
  const files = {};                       // what each file is doing now
  const t = (en, r) => (ru ? r : en);

  const ERRORS = {
    empty: ['Enter your application ID.', 'Введи номер заявки.'],
    token: ['That’s the token for the feedback form. Enter your application ID here: GR and 8 characters.', 'Это токен для формы отчёта. Здесь нужен номер заявки: GR и 8 знаков.'],
    invalid: ['We couldn’t find that application ID. It looks like GR-1A2B3C4D. Lost yours? Message us and we’ll look it up.', 'Такой заявки не нашли. Номер выглядит так: GR-1A2B3C4D. Потерял свой? Напиши нам, подскажем.'],
  };
  const STATES = {
    closed: ['Almost there!', 'Downloads aren’t open just yet. We’re putting the finishing touches on the first beta. Check back soon.', 'Почти готово!', 'Загрузка пока закрыта: доводим до ума первую бету. Загляни чуть позже.'],
    unreleased: ['Almost there!', 'We found your application and we’re still getting your build ready. Hang on to the ID, you’ll need it.', 'Почти готово!', 'Заявку нашли, но сборка ещё готовится. Сохрани номер, он понадобится.'],
    pending: ['We’re still checking your car', 'We found your application. If your car is a match, access usually opens within 15 minutes of applying. Been longer? Then we need to look at your car ourselves. Check back later.', 'Мы ещё проверяем твою машину', 'Заявку нашли. Если машина подходит, доступ обычно открывается в течение 15 минут после заявки. Прошло больше? Значит, машину нужно посмотреть вручную. Загляни позже.'],
    unsupported: ['No build for this car yet', 'The beta doesn’t support this configuration yet. That may change, so check back later.', 'Для этой машины сборки пока нет', 'Бета ещё не поддерживает такую конфигурацию. Это может измениться, загляни позже.'],
    revoked: ['Access is closed', 'This application no longer has access to the downloads. If you think this is a mistake, message us.', 'Доступ закрыт', 'По этой заявке скачать файлы больше нельзя. Если это ошибка, напиши нам.'],
    expired: ['Your access has expired', 'Message us, and we’ll extend it.', 'Срок доступа истёк', 'Напиши нам, и мы его продлим.'],
    busy: ['Too many attempts', 'Wait ten minutes, then try again.', 'Слишком много попыток', 'Подожди десять минут и попробуй снова.'],
    unavailable: ['Downloads are temporarily unavailable', 'Something went wrong on our end. Please try again later. If that doesn’t help, message us.', 'Загрузка временно недоступна', 'Ошибка на нашей стороне. Попробуй позже. Если не поможет, напиши нам.'],
    offline: ['You’re offline', 'Connect to the internet and try again. Your ID is still in the field.', 'Нет подключения к интернету', 'Подключись к интернету и попробуй снова. Номер остался в поле.'],
    network: ['We couldn’t reach the server', 'Check your connection and try again. Your ID is still in the field.', 'Не удалось связаться с сервером', 'Проверь интернет и попробуй снова. Номер остался в поле.'],
  };
  const KINDS = {
    dashboard: ['Dashboard', 'Приборка', 'For the USB stick you install from.', 'Для флешки, с которой идёт установка.'],
    recovery: ['Recovery', 'Восстановление', 'For a second USB stick. Don’t install without it.', 'Для второй флешки. Без неё не устанавливай.'],
    scanner: ['Scanner', 'Сканер', 'For a Windows laptop with a K+DCAN cable.', 'Для ноутбука с Windows и кабеля K+DCAN.'],
  };

  async function ask(body, ms) {
    const r = await fetch(endpoint, { method: 'POST', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });
    if (!r.ok) throw Error('http');
    return r.json();
  }
  const trouble = () => (navigator.onLine === false ? 'offline' : 'network');

  function el(tag, props, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) k === 'class' ? (e.className = v) : k === 'on' ? e.addEventListener('click', v) : e.setAttribute(k, v);
    e.append(...kids.filter(k => k !== null && k !== undefined));
    return e;
  }
  function gate() {
    $('show').textContent = busy ? t('Checking…', 'Проверяем…') : t('Show my build', 'Показать мою сборку');
    $('show').disabled = busy || !endpoint;
    $('code').disabled = !endpoint;
    const e = ERRORS[errorKey], s = STATES[stateKey];
    $('code-error').textContent = e ? t(...e) : '';
    $('code-field').classList.toggle('bad', !!e);
    $('code').setAttribute('aria-invalid', String(!!e));
    $('state').hidden = !s;
    if (s) {
      $('state').className = 'state' + (['pending', 'closed', 'unreleased'].includes(stateKey) ? '' : ' warn');
      $('state').children[0].textContent = t(s[0], s[2]);
      $('state').children[1].textContent = t(s[1], s[3]);
    }
  }

  function fileRow(f) {
    const s = files[f.id] || {}, k = KINDS[f.kind], name = t(k[0], k[1]), st = STATES[s.now];
    const label = s.now === 'load' ? t('Downloading…', 'Загружаем…') : s.now === 'done' ? t('Download again', 'Скачать ещё раз') : t('Download', 'Скачать');
    const button = el('button', { type: 'button', class: 'primary', 'aria-label': label + ': ' + name, 'aria-busy': String(s.now === 'load'), 'data-file': f.id, on: () => fetchFile(f) }, label);
    const line = s.now === 'done' ? t('Done', 'Готово') : s.now === 'sum' ? t('The download didn’t pass our integrity check. Please try again.', 'Файл не прошёл проверку целостности. Скачай его ещё раз.') : st ? t(st[0], st[2]).replace(/(\w|[а-яё])$/i, '$1.') + ' ' + t(st[1], st[3]).replace(/ Your ID is still.*| Номер остался.*/, '') : '';
    return el('li', {}, el('div', {}, el('h4', {}, name), el('p', { class: 'why' }, t(k[2], k[3])), el('p', { class: 'result' + (s.now === 'done' ? ' good' : line ? ' bad' : ''), role: 'status' }, line)), button);
  }

  // Three steps in the order of real life: files, guide, report. Nothing else.
  function build() {
    const box = $('build'), held = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.file : null;
    const scanner = !data.files.some(f => f.kind === 'dashboard');
    const step = (cls, title, ...kids) => el('div', { class: 'step ' + cls }, el('h3', {}, title), ...kids);
    box.replaceChildren(
      el('h2', { id: 'title', tabindex: '-1' }, t('Your build is ready', 'Твоя сборка готова')), el('p', { class: 'sub' }, data.car),
      step('', data.files.length > 1 ? t('1. Download the files', '1. Скачай файлы') : t('1. Download the file', '1. Скачай файл'), el('ul', { class: 'files' }, ...data.files.map(fileRow))),
      step('', scanner ? t('2. Check your car', '2. Проверь машину') : t('2. Install', '2. Установи'),
        el('a', { class: 'second', href: './guide.html' + (ru ? '?lang=ru' : '') + (scanner ? '#scanner' : '#install') + (ru ? '-ru' : '') }, t('Open the guide', 'Открыть инструкцию'))),
      step('report', data.firstReport ? t('3. Thanks! We’ve received your first report.', '3. Спасибо! Первый отчёт получен.') : t('3. Send your first report', '3. Отправь первый отчёт'),
        el('p', {}, data.firstReport ? t('Found something else? Tell us. A BMW always has one more surprise.', 'Есть что-то ещё? Пиши. У BMW всегда найдётся, чем удивить.')
          : scanner ? t('Send it right after the check, even if something failed. It’s an essential part of the beta.', 'Сразу после проверки. Это обязательный этап беты, даже если что-то не получилось.')
            : t('Send it right after the first recording, once you’ve parked, even if something failed. It’s an essential part of the beta.', 'Сразу после первой записи, когда припаркуешься. Это обязательный этап беты, даже если что-то не получилось.')),
        el('a', { class: 'go', href: './feedback.html' + (ru ? '?lang=ru' : ''), on: handOver }, t('Open the feedback form', 'Открыть форму отчёта'))),
      el('button', { type: 'button', class: 'link', on: lock }, t('Use another application ID', 'Ввести другой номер')));
    if (held) box.querySelector(`[data-file="${CSS.escape(held)}"]`)?.focus();
  }
  // For the form in this tab, only when it is opened from here. The form takes it out of the store at once.
  function handOver() { try { sessionStorage.setItem('gremlin-report', JSON.stringify(data.report)); } catch (_) {} }

  function draw() {
    document.documentElement.lang = ru ? 'ru' : 'en';
    document.title = t('Gremlin | Downloads', 'Gremlin | Загрузка');
    document.querySelectorAll('[data-ru]').forEach(e => { e.dataset.en ??= e.textContent; e.textContent = e.dataset[ru ? 'ru' : 'en']; });
    document.querySelectorAll('[data-lang-link]').forEach(a => { a.href = a.getAttribute('href').split('?')[0] + (ru ? '?lang=ru' : ''); });
    document.querySelectorAll('[data-set]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.set === 'ru') === ru)));
    $('gate').hidden = !!data; $('build').hidden = !data;
    gate(); if (data) build();
  }

  async function submit(e) {
    e.preventDefault();
    if (busy || !endpoint) return;
    const raw = $('code').value.trim(), plain = raw.replace(/[\s\-–—]/g, '');
    stateKey = ''; errorKey = !plain ? 'empty' : /^[0-9a-f]{64}$/i.test(plain) ? 'token' : /^(GR)?[0-9A-FOIL]{8}$/i.test(plain) ? '' : 'invalid';
    if (errorKey) { gate(); $('code').focus(); return; }
    busy = true; gate();
    try {
      const r = await ask({ action: 'access', code: raw }, 30000);
      if (r.ok && r.state === 'ready') {
        code = raw; data = r; $('code').value = '';
      } else if (r.state === 'invalid') errorKey = 'invalid';
      else stateKey = Object.hasOwn(STATES, r.state) ? r.state : 'unavailable';
    } catch (_) { stateKey = trouble(); }
    busy = false; draw();
    if (data) { $('title').focus(); scrollTo(0, 0); $('title').scrollIntoView({ block: 'nearest' }); } else if (errorKey) $('code').focus(); else $('state').focus();
  }

  async function fetchFile(f) {
    if ((files[f.id] || {}).now === 'load') return;
    const set = now => { files[f.id] = { now }; if (data) build(); };
    set('load');
    try {
      const r = await ask({ action: 'file', code, file: f.id }, 180000);
      if (!r.ok) return set(Object.hasOwn(STATES, r.state) ? r.state : 'unavailable');
      const bytes = Uint8Array.from(atob(r.data), c => c.charCodeAt(0));
      const sum = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('');
      if (sum !== r.sha256) return set('sum');
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' })), a = el('a', { href: url, download: r.name });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
      set('done');
    } catch (_) { set(trouble()); }
  }

  function lock() { code = ''; data = null; stateKey = errorKey = ''; for (const k of Object.keys(files)) delete files[k]; $('build').replaceChildren(); draw(); $('code').focus(); }

  document.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => {
    ru = b.dataset.set === 'ru'; history.replaceState(null, '', location.pathname + (ru ? '?lang=ru' : '')); draw();
  }));
  $('open').addEventListener('submit', submit);
  // The link in the navigation fills in the form too, once the code has been accepted.
  document.querySelector('.site a[href*="feedback"]').addEventListener('click', () => { if (data) handOver(); });
  $('code').addEventListener('input', () => { if (errorKey) { errorKey = ''; gate(); } });
  addEventListener('pagehide', () => { code = ''; });
  addEventListener('pageshow', e => { if (e.persisted && data) lock(); });
  if (!endpoint) stateKey = 'closed';
  draw();
})();
