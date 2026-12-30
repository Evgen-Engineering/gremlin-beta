(() => {
  'use strict';
  // The application ID lives in one variable of this page and goes out only in the body of a request. Never in an address, a log or a store.
  const $ = id => document.getElementById(id);
  const endpoint = (window.GREMLIN || {}).downloads || '', GL = window.GremlinLang, t = (...four) => GL.t(four);
  let code = '', data = null, busy = false, stateKey = '', errorKey = '';
  const files = {};                       // what each file is doing now

  // Every text in the order EN, RU, DE, ES.
  const ERRORS = {
    empty: ['Enter your application ID.', 'Введи номер заявки.', 'Gib deine Bewerbungsnummer ein.', 'Introduce tu número de solicitud.'],
    token: ['That’s the token for the feedback form. Enter your application ID here: GR and 8 characters.', 'Это токен для формы отчёта. Здесь нужен номер заявки: GR и 8 знаков.', 'Das ist der Token für das Feedback-Formular. Hier brauchst du deine Bewerbungsnummer: GR und 8 Zeichen.', 'Ese es el token del formulario de informes. Aquí va tu número de solicitud: GR y 8 caracteres.'],
    invalid: ['We couldn’t find that application ID. It looks like GR-1A2B3C4D. Lost yours? Message us and we’ll look it up.', 'Такой заявки не нашли. Номер выглядит так: GR-1A2B3C4D. Потерял свой? Напиши нам, подскажем.', 'Diese Bewerbungsnummer haben wir nicht gefunden. Sie sieht so aus: GR-1A2B3C4D. Nummer verloren? Schreib uns, wir sehen nach.', 'No encontramos esa solicitud. El número tiene este formato: GR-1A2B3C4D. ¿Lo perdiste? Escríbenos y lo buscamos.'],
  };
  // stay: said only beside the field, where the ID still stands.
  const STAY = ['Your ID is still in the field.', 'Номер остался в поле.', 'Deine Nummer steht noch im Feld.', 'Tu número sigue en el campo.'];
  const STATES = {
    closed: { title: ['Almost there!', 'Почти готово!', 'Fast geschafft!', '¡Ya casi está!'], text: ['Downloads aren’t open just yet. We’re putting the finishing touches on the first beta. Check back soon.', 'Загрузка пока закрыта: доводим до ума первую бету. Загляни чуть позже.', 'Die Downloads sind noch nicht offen. Wir geben der ersten Beta gerade den letzten Schliff. Schau bald wieder vorbei.', 'Las descargas aún no están abiertas. Estamos dando los últimos retoques a la primera beta. Vuelve pronto.'] },
    unreleased: { title: ['Almost there!', 'Почти готово!', 'Fast geschafft!', '¡Ya casi está!'], text: ['We found your application and we’re still getting your build ready. Hang on to the ID, you’ll need it.', 'Заявку нашли, но сборка ещё готовится. Сохрани номер, он понадобится.', 'Deine Bewerbung haben wir gefunden, dein Build ist aber noch in Arbeit. Heb die Nummer auf, du brauchst sie noch.', 'Encontramos tu solicitud, pero tu versión aún se está preparando. Guarda el número: lo vas a necesitar.'] },
    pending: { title: ['We’re still checking your car', 'Мы ещё проверяем твою машину', 'Wir prüfen dein Auto noch', 'Todavía estamos revisando tu auto'], text: ['We found your application. If your car is a match, access usually opens within 15 minutes of applying. Been longer? Then we need to look at your car ourselves. Check back later.', 'Заявку нашли. Если машина подходит, доступ обычно открывается в течение 15 минут после заявки. Прошло больше? Значит, машину нужно посмотреть вручную. Загляни позже.', 'Deine Bewerbung haben wir gefunden. Passt dein Auto, wird der Zugang meist innerhalb von 15 Minuten nach der Bewerbung freigeschaltet. Dauert es länger? Dann müssen wir uns dein Auto selbst ansehen. Schau später wieder vorbei.', 'Encontramos tu solicitud. Si tu auto es compatible, el acceso suele abrirse en unos 15 minutos desde el envío. ¿Ha pasado más tiempo? Entonces tenemos que revisar tu auto a mano. Vuelve más tarde.'] },
    unsupported: { title: ['No build for this car yet', 'Для этой машины сборки пока нет', 'Für dieses Auto gibt es noch keinen Build', 'Aún no hay versión para este auto'], text: ['The beta doesn’t support this configuration yet. That may change, so check back later.', 'Бета ещё не поддерживает такую конфигурацию. Это может измениться, загляни позже.', 'Die Beta unterstützt diese Konfiguration noch nicht. Das kann sich ändern, schau also später wieder vorbei.', 'La beta todavía no admite esta configuración. Puede cambiar, así que vuelve más adelante.'] },
    revoked: { title: ['Access is closed', 'Доступ закрыт', 'Der Zugang ist gesperrt', 'El acceso está cerrado'], text: ['This application no longer has access to the downloads. If you think this is a mistake, message us.', 'По этой заявке скачать файлы больше нельзя. Если это ошибка, напиши нам.', 'Mit dieser Bewerbung sind keine Downloads mehr möglich. Falls das ein Irrtum ist, schreib uns.', 'Esta solicitud ya no da acceso a las descargas. Si crees que es un error, escríbenos.'] },
    expired: { title: ['Your access has expired', 'Срок доступа истёк', 'Dein Zugang ist abgelaufen', 'Tu acceso ha caducado'], text: ['Message us, and we’ll extend it.', 'Напиши нам, и мы его продлим.', 'Schreib uns, dann verlängern wir ihn.', 'Escríbenos y lo ampliamos.'] },
    busy: { title: ['Too many attempts', 'Слишком много попыток', 'Zu viele Versuche', 'Demasiados intentos'], text: ['Wait ten minutes, then try again.', 'Подожди десять минут и попробуй снова.', 'Warte zehn Minuten und versuch es dann noch einmal.', 'Espera diez minutos y vuelve a intentarlo.'] },
    unavailable: { title: ['Downloads are temporarily unavailable', 'Загрузка временно недоступна', 'Downloads sind vorübergehend nicht verfügbar', 'Las descargas no están disponibles por ahora'], text: ['Something went wrong on our end. Please try again later. If that doesn’t help, message us.', 'Ошибка на нашей стороне. Попробуй позже. Если не поможет, напиши нам.', 'Bei uns ist etwas schiefgelaufen. Versuch es später noch einmal. Hilft das nicht, schreib uns.', 'Algo falló de nuestro lado. Inténtalo más tarde. Si no se arregla, escríbenos.'] },
    offline: { stay: true, title: ['You’re offline', 'Нет подключения к интернету', 'Du bist offline', 'No tienes conexión a internet'], text: ['Connect to the internet and try again.', 'Подключись к интернету и попробуй снова.', 'Stell eine Internetverbindung her und versuch es noch einmal.', 'Conéctate a internet y vuelve a intentarlo.'] },
    network: { stay: true, title: ['We couldn’t reach the server', 'Не удалось связаться с сервером', 'Der Server ist nicht erreichbar', 'No pudimos conectar con el servidor'], text: ['Check your connection and try again.', 'Проверь интернет и попробуй снова.', 'Prüf deine Verbindung und versuch es noch einmal.', 'Revisa tu conexión y vuelve a intentarlo.'] },
  };
  const KINDS = {
    dashboard: { name: ['Dashboard', 'Приборка', 'Dashboard', 'Tablero'], why: ['For the USB stick you install from.', 'Для флешки, с которой идёт установка.', 'Für den USB-Stick, von dem du installierst.', 'Para la memoria USB desde la que instalas.'] },
    recovery: { name: ['Recovery', 'Восстановление', 'Wiederherstellung', 'Recuperación'], why: ['For a second USB stick. Don’t install without it.', 'Для второй флешки. Без неё не устанавливай.', 'Für einen zweiten USB-Stick. Installiere nicht ohne ihn.', 'Para una segunda memoria USB. No instales sin ella.'] },
    rollback: { name: ['Previous version', 'Прошлая версия', 'Vorherige Version', 'Versión anterior'], why: ['Only if the new one causes trouble. For an empty USB stick.', 'Только если с новой что-то не так. Для пустой флешки.', 'Nur falls die neue Ärger macht. Für einen leeren USB-Stick.', 'Solo si la nueva da problemas. Para una memoria USB vacía.'] },
    scanner: { name: ['Scanner', 'Сканер', 'Scanner', 'Escáner'], why: ['For a Windows laptop with a K+DCAN cable.', 'Для ноутбука с Windows и кабеля K+DCAN.', 'Für einen Windows-Laptop mit K+DCAN-Kabel.', 'Para un portátil con Windows y un cable K+DCAN.'] },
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
    $('show').textContent = busy ? t('Checking…', 'Проверяем…', 'Wird geprüft…', 'Comprobando…') : t('Show my build', 'Показать мою сборку', 'Meinen Build anzeigen', 'Mostrar mi versión');
    $('show').disabled = busy || !endpoint;
    $('code').disabled = !endpoint;
    const e = ERRORS[errorKey], s = STATES[stateKey];
    $('code-error').textContent = e ? GL.t(e) : '';
    $('code-field').classList.toggle('bad', !!e);
    $('code').setAttribute('aria-invalid', String(!!e));
    $('state').hidden = !s;
    if (s) {
      $('state').className = 'state' + (['pending', 'closed', 'unreleased'].includes(stateKey) ? '' : ' warn');
      $('state').children[0].textContent = GL.t(s.title);
      $('state').children[1].textContent = GL.t(s.text) + (s.stay ? ' ' + GL.t(STAY) : '');
    }
  }

  function fileRow(f) {
    const s = files[f.id] || {}, k = KINDS[f.kind], name = GL.t(k.name), st = STATES[s.now];
    const label = s.now === 'load' ? t('Downloading…', 'Загружаем…', 'Wird geladen…', 'Descargando…') : s.now === 'done' ? t('Download again', 'Скачать ещё раз', 'Noch einmal laden', 'Descargar de nuevo') : t('Download', 'Скачать', 'Herunterladen', 'Descargar');
    const button = el('button', { type: 'button', class: 'primary', 'aria-label': label + ': ' + name, 'aria-busy': String(s.now === 'load'), 'data-file': f.id, on: () => fetchFile(f) }, label);
    const line = s.now === 'done' ? t('Done', 'Готово', 'Fertig', 'Listo') : s.now === 'sum' ? t('The download didn’t pass our integrity check. Please try again.', 'Файл не прошёл проверку целостности. Скачай его ещё раз.', 'Die Datei hat die Integritätsprüfung nicht bestanden. Lade sie noch einmal herunter.', 'El archivo no pasó la comprobación de integridad. Descárgalo otra vez.') : st ? GL.t(st.title).replace(/([^!?.])$/, '$1.') + ' ' + GL.t(st.text) : '';
    return el('li', {}, el('div', {}, el('h4', {}, name), el('p', { class: 'why' }, GL.t(k.why)), el('p', { class: 'result' + (s.now === 'done' ? ' good' : line ? ' bad' : ''), role: 'status' }, line)), button);
  }

  // Three steps in the order of real life: files, guide, report. Nothing else.
  function build() {
    const box = $('build'), held = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.file : null;
    const scanner = !data.files.some(f => f.kind === 'dashboard');
    const step = (cls, title, ...kids) => el('div', { class: 'step ' + cls }, el('h3', {}, title), ...kids);
    box.replaceChildren(
      el('h2', { id: 'title', tabindex: '-1' }, t('Your build is ready', 'Твоя сборка готова', 'Dein Build ist bereit', 'Tu versión está lista')), el('p', { class: 'sub' }, data.car),
      step('', data.files.length > 1 ? t('1. Download the files', '1. Скачай файлы', '1. Lade die Dateien herunter', '1. Descarga los archivos') : t('1. Download the file', '1. Скачай файл', '1. Lade die Datei herunter', '1. Descarga el archivo'), el('ul', { class: 'files' }, ...data.files.map(fileRow))),
      step('', scanner ? t('2. Check your car', '2. Проверь машину', '2. Prüf dein Auto', '2. Revisa tu auto') : t('2. Install', '2. Установи', '2. Installiere', '2. Instala'),
        el('a', { class: 'second', href: './guide.html' + GL.query() + (scanner ? '#scanner' : '#install') + (GL.now === 'en' ? '' : '-' + GL.now) }, t('Open the guide', 'Открыть инструкцию', 'Anleitung öffnen', 'Abrir la guía'))),
      step('report', data.firstReport ? t('3. Thanks! We’ve received your first report.', '3. Спасибо! Первый отчёт получен.', '3. Danke! Dein erster Bericht ist da.', '3. ¡Gracias! Recibimos tu primer informe.') : t('3. Send your first report', '3. Отправь первый отчёт', '3. Schick deinen ersten Bericht', '3. Envía tu primer informe'),
        el('p', {}, data.firstReport ? t('Found something else? Tell us. A BMW always has one more surprise.', 'Есть что-то ещё? Пиши. У BMW всегда найдётся, чем удивить.', 'Noch etwas gefunden? Schreib uns. Ein BMW hat immer noch eine Überraschung parat.', '¿Encontraste algo más? Cuéntanos. Un BMW siempre guarda otra sorpresa.')
          : scanner ? t('Send it right after the check, even if something failed. It’s an essential part of the beta.', 'Сразу после проверки. Это обязательный этап беты, даже если что-то не получилось.', 'Am besten gleich nach der Prüfung, auch wenn etwas nicht geklappt hat. Der Bericht gehört fest zur Beta.', 'Envíalo justo después de la prueba, aunque algo haya fallado. Es una parte esencial de la beta.')
            : t('Send it right after the first recording, once you’ve parked, even if something failed. It’s an essential part of the beta.', 'Сразу после первой записи, когда припаркуешься. Это обязательный этап беты, даже если что-то не получилось.', 'Am besten gleich nach der ersten Aufzeichnung, sobald du geparkt hast, auch wenn etwas nicht geklappt hat. Der Bericht gehört fest zur Beta.', 'Envíalo justo después de la primera grabación, cuando hayas estacionado, aunque algo haya fallado. Es una parte esencial de la beta.')),
        el('a', { class: 'go', href: './feedback.html' + GL.query(), on: handOver }, t('Open the feedback form', 'Открыть форму отчёта', 'Feedback-Formular öffnen', 'Abrir el formulario de informes'))),
      el('button', { type: 'button', class: 'link', on: lock }, t('Use another application ID', 'Ввести другой номер', 'Andere Bewerbungsnummer eingeben', 'Usar otro número de solicitud')));
    if (held) box.querySelector(`[data-file="${CSS.escape(held)}"]`)?.focus();
  }
  // For the form in this tab, only when it is opened from here. The form takes it out of the store at once.
  function handOver() { try { sessionStorage.setItem('gremlin-report', JSON.stringify(data.report)); } catch (_) {} }

  function draw() {
    GL.draw(GL.now, ['Gremlin | Downloads', 'Gremlin | Загрузка', 'Gremlin | Downloads', 'Gremlin | Descargas']);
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

  GL.onSwitch(draw);
  $('open').addEventListener('submit', submit);
  // The link in the navigation fills in the form too, once the code has been accepted.
  document.querySelector('.site a[href*="feedback"]').addEventListener('click', () => { if (data) handOver(); });
  $('code').addEventListener('input', () => { if (errorKey) { errorKey = ''; gate(); } });
  addEventListener('pagehide', () => { code = ''; });
  addEventListener('pageshow', e => { if (e.persisted && data) lock(); });
  if (!endpoint) stateKey = 'closed';
  draw();
})();
