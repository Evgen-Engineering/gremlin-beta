(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const GL = window.GremlinLang, t = GL.t;
  let pending = null, ready = false, sent = false, locales = ['en', 'ru'], currentStatus = null, wrong = {};
  const requestId = crypto.randomUUID();
  // Every text in the order EN, RU, DE, ES.
  const TEXT = {
    id: ['Enter your application ID: GR- and 8 characters.', 'Введи номер заявки: GR- и 8 знаков.', 'Gib deine Bewerbungsnummer ein: GR- und 8 Zeichen.', 'Introduce tu número de solicitud: GR- y 8 caracteres.'],
    token: ['Enter the 64-character token from your personal link.', 'Введи токен из личной ссылки: 64 знака.', 'Gib den Token aus deinem persönlichen Link ein: 64 Zeichen.', 'Introduce el token de tu enlace personal: 64 caracteres.'],
    version: ['Enter the Gremlin version.', 'Укажи версию Gremlin.', 'Gib die Gremlin-Version an.', 'Indica la versión de Gremlin.'],
    result: ['Select a result.', 'Выбери результат.', 'Wähle ein Ergebnis aus.', 'Selecciona un resultado.'],
    notes: ['Tell us what happened. A few words are enough.', 'Напиши, что произошло. Хватит пары слов.', 'Schreib uns, was passiert ist. Ein paar Worte reichen.', 'Cuéntanos qué pasó. Bastan unas palabras.'],
    archive: ['Choose a ZIP file no larger than 10 MB.', 'Выбери ZIP-файл размером до 10 МБ.', 'Wähle eine ZIP-Datei mit höchstens 10 MB.', 'Elige un archivo ZIP de 10 MB como máximo.'],
    consent: ['Please confirm.', 'Подтверди согласие.', 'Bitte bestätige das.', 'Confírmalo, por favor.'],
  };
  const NOTHING = ['', '', '', ''];
  const DOWN = ['Feedback is temporarily unavailable. Please try again later.', 'Приём отчётов временно недоступен. Попробуй позже.', 'Berichte können vorübergehend nicht angenommen werden. Versuch es später noch einmal.', 'Por ahora no podemos recibir informes. Inténtalo más tarde.'];
  const REASONS = {
    zip: TEXT.archive,
    token: ['We couldn’t verify your application ID or token. Enter your application ID on the Downloads page and open Feedback from there.', 'Номер заявки или токен не подошёл. Введи номер заявки на странице загрузки и открой отчёт оттуда.', 'Bewerbungsnummer oder Token stimmt nicht. Gib deine Bewerbungsnummer auf der Download-Seite ein und öffne das Feedback von dort.', 'No pudimos verificar tu número de solicitud o el token. Introduce el número en la página de descargas y abre el informe desde allí.'],
    read: ['We couldn’t read the file. Please select it again.', 'Не удалось прочитать файл. Выбери его снова.', 'Die Datei ließ sich nicht lesen. Wähle sie noch einmal aus.', 'No pudimos leer el archivo. Selecciónalo de nuevo.'],
    server: ['We couldn’t confirm your report. Please send it again. It won’t be saved twice.', 'Не удалось подтвердить отправку. Отправь тот же отчёт ещё раз. Дважды он не сохранится.', 'Wir konnten den Eingang nicht bestätigen. Schick denselben Bericht noch einmal. Er wird nicht doppelt gespeichert.', 'No pudimos confirmar el envío. Manda el mismo informe otra vez. No se guardará dos veces.'],
  };
  const FIELDS = Object.keys(TEXT);
  function status(four, kind = '') {
    currentStatus = four;
    $('status').textContent = t(four);
    $('status').dataset.kind = kind;
  }
  function errors() {
    for (const f of FIELDS) {
      $(f + '-error').textContent = wrong[f] ? t(TEXT[f]) : '';
      $(f).closest('.field').classList.toggle('bad', !!wrong[f]);
      $(f).setAttribute('aria-invalid', String(!!wrong[f]));
    }
  }
  const zip = file => !file || /\.zip$/i.test(file.name) && file.size >= 4 && file.size <= 10 * 1024 * 1024;
  const valid = f => f === 'archive' ? zip($(f).files[0]) : f === 'consent' ? $(f).checked : !!$(f).value.trim() && ($(f).tagName === 'SELECT' || new RegExp('^(?:' + ($(f).getAttribute('pattern') || '[^]*') + ')$').test(f === 'id' ? $(f).value.trim().toUpperCase() : $(f).value.trim()));
  function draw() {
    GL.draw(GL.now, ['Gremlin | Feedback & Logs', 'Gremlin | Отчёт и логи', 'Gremlin | Feedback & Logs', 'Gremlin | Informe y registros']);
    $('guide').href = './guide.html' + GL.query() + '#report' + (GL.now === 'en' ? '' : '-' + GL.now);
    $('archive-name').textContent = $('archive').files[0]?.name || t(['No file selected', 'Файл не выбран', 'Keine Datei ausgewählt', 'Ningún archivo seleccionado']);
    if (currentStatus) $('status').textContent = t(currentStatus);
    errors();
  }
  GL.onSwitch(draw);
  // A click on the page that is open already would only empty the form.
  document.querySelector('.site [aria-current]').addEventListener('click', e => e.preventDefault());
  for (const f of FIELDS) $(f).addEventListener(['archive', 'consent', 'result'].includes(f) ? 'change' : 'input', () => {
    if (f === 'archive') wrong.archive = !valid(f); else if (wrong[f]) wrong[f] = !valid(f);
    draw();
  });
  // The browser fragment is never sent to GitHub Pages or in an HTTP referrer.
  const fragment = new URLSearchParams(location.hash.slice(1));
  if (fragment.has('id')) $('id').value = (fragment.get('id')||'').toUpperCase();
  if (fragment.has('token')) $('token').value = fragment.get('token')||'';
  // The Downloads page of this tab leaves the number, the build and the report token here. Taken out at once.
  try {
    const own=JSON.parse(sessionStorage.getItem('gremlin-report')||'{}');sessionStorage.removeItem('gremlin-report');
    if(!$('id').value&&!$('token').value&&/^[a-f0-9]{64}$/.test(own.token)) $('token').value=own.token;
    if(!$('id').value&&/^GR-[A-F0-9]{8}$/.test(own.id)) $('id').value=own.id;
    if(!$('version').value&&typeof own.version==='string') $('version').value=own.version.slice(0,100);
  } catch (_) {}
  const known=()=>$('id').checkValidity()&&$('token').checkValidity();
  $('who').hidden=known();
  if (location.hash) history.replaceState(null,'',location.pathname+location.search);
  const endpoint = new URL(window.GREMLIN.endpoint);
  endpoint.searchParams.set('action','feedback');
  async function checkHealth() {
    try {
      const response = await fetch(endpoint,{ credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(20000) });
      const data = await response.json();
      ready = data.ok === true && data.service === 'Gremlin Feedback' && data.ready === true;
      // The server names the languages it takes. An older one takes English and Russian only.
      locales = Array.isArray(data.locales) ? data.locales : ['en', 'ru'];
    } catch (_) { ready=false; }
    $('submit').disabled=!ready||sent;
    if(!ready) status(DOWN,'error');
    else status(NOTHING);
  }
  function archiveData(file) {
    if(!file) return Promise.resolve('');
    if(!zip(file)) throw Error('zip');
    return new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onload=()=>resolve(String(reader.result).split(',')[1]);
      reader.onerror=()=>reject(Error('read'));
      reader.readAsDataURL(file);
    });
  }
  $('feedback').addEventListener('submit',async e => {
    e.preventDefault();
    if(!ready||sent||pending)return;
    wrong=Object.fromEntries(FIELDS.map(f=>[f,!valid(f)]));errors();
    const first=FIELDS.find(f=>wrong[f]);
    if(first){status(NOTHING);$(first).focus();return;}
    const button=$('submit');button.disabled=true;
    status(['Sending your report…','Отправляем отчёт…','Bericht wird gesendet…','Enviando tu informe…']);
    try {
      // The server knows en and ru only and refuses the rest: a report from the German or Spanish page goes as en.
      const data={action:'feedback',requestId,applicationId:$('id').value.trim().toUpperCase(),token:$('token').value.trim(),version:$('version').value.trim(),result:$('result').value,areas:Array.from(document.querySelectorAll('input[name="area"]:checked'),x=>x.value),notes:$('notes').value.trim(),archive:await archiveData($('archive').files[0]),locale:locales.includes(GL.now)?GL.now:'en',consent:'yes'};
      pending=data;
      const response=await fetch(endpoint,{method:'POST',credentials:'omit',body:JSON.stringify(data),signal:AbortSignal.timeout(120000)});
      const result=await response.json();
      if(!response.ok||!result.ok||!result.id) {
        const reason=String(result.error||'');
        if(reason.includes('Invalid or expired')||reason.includes('access not enabled'))throw Error('token');
        if(reason.includes('ZIP')||reason.includes('archive'))throw Error('zip');
        throw Error('server');
      }
      sent=true;
      status(['Got it! Thanks for helping us make Gremlin better.\nReport ID: ','Принято! Спасибо, что помогаешь улучшать Gremlin.\nНомер отчёта: ','Angekommen! Danke, dass du Gremlin besser machst.\nBerichtsnummer: ','¡Recibido! Gracias por ayudarnos a mejorar Gremlin.\nNúmero de informe: '].map(x=>x+result.id),'success');
      $('token').value='';$('archive').value='';draw();
    } catch(error) {
      if(error.message==='token') $('who').hidden=false;
      status(REASONS[error.message]||REASONS.server,'error');
    } finally {pending=null;button.disabled=sent||!ready;}
  });
  draw();
  status(['Connecting…','Подключаемся…','Verbindung wird aufgebaut…','Conectando…']);
  checkHealth();
})();
