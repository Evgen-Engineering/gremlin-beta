(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  let ru = new URLSearchParams(location.search).get('lang') === 'ru', pending = null, ready = false, sent = false, currentStatus = null, wrong = {};
  const t = (en, r) => ru ? r : en;
  const requestId = crypto.randomUUID();
  const TEXT = {
    id: ['Enter your application ID: GR- and 8 characters.', 'Введи номер заявки: GR- и 8 знаков.'],
    token: ['Enter the 64-character token from your personal link.', 'Введи токен из личной ссылки: 64 знака.'],
    version: ['Enter the Gremlin version.', 'Укажи версию Gremlin.'],
    result: ['Select a result.', 'Выбери результат.'],
    notes: ['Tell us what happened. A few words are enough.', 'Напиши, что произошло. Хватит пары слов.'],
    archive: ['Choose a ZIP file no larger than 10 MB.', 'Выбери ZIP-файл размером до 10 МБ.'],
    consent: ['Please confirm.', 'Подтверди согласие.'],
  };
  const FIELDS = Object.keys(TEXT);
  function status(en, r, kind = '') {
    currentStatus = [en, r];
    $('status').textContent = t(en, r);
    $('status').dataset.kind = kind;
  }
  function errors() {
    for (const f of FIELDS) {
      $(f + '-error').textContent = wrong[f] ? t(...TEXT[f]) : '';
      $(f).closest('.field').classList.toggle('bad', !!wrong[f]);
      $(f).setAttribute('aria-invalid', String(!!wrong[f]));
    }
  }
  const zip = file => !file || /\.zip$/i.test(file.name) && file.size >= 4 && file.size <= 10 * 1024 * 1024;
  const valid = f => f === 'archive' ? zip($(f).files[0]) : f === 'consent' ? $(f).checked : !!$(f).value.trim() && ($(f).tagName === 'SELECT' || new RegExp('^(?:' + ($(f).getAttribute('pattern') || '[^]*') + ')$').test(f === 'id' ? $(f).value.trim().toUpperCase() : $(f).value.trim()));
  function draw() {
    document.documentElement.lang = ru ? 'ru' : 'en';
    document.title = t('Gremlin | Feedback & Logs', 'Gremlin | Отчёт и логи');
    document.querySelectorAll('[data-ru]').forEach(e => { e.dataset.en ??= e.textContent; e.textContent = e.dataset[ru ? 'ru' : 'en']; });
    document.querySelectorAll('[data-lang-link]').forEach(a => { a.href = a.getAttribute('href').split('?')[0] + (ru ? '?lang=ru' : ''); });
    document.querySelectorAll('[data-set]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.set === 'ru') === ru)));
    $('guide').href = ru ? './guide.html?lang=ru#report-ru' : './guide.html#report';
    $('archive-name').textContent = $('archive').files[0]?.name || t('No file selected', 'Файл не выбран');
    if (currentStatus) $('status').textContent = t(...currentStatus);
    errors();
  }
  document.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => {
    ru = b.dataset.set === 'ru'; history.replaceState(null, '', location.pathname + (ru ? '?lang=ru' : '')); draw();
  }));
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
    } catch (_) { ready=false; }
    $('submit').disabled=!ready||sent;
    if(!ready) status('Feedback is temporarily unavailable. Please try again later.','Приём отчётов временно недоступен. Попробуй позже.','error');
    else status('','','');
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
    if(first){status('','');$(first).focus();return;}
    const button=$('submit');button.disabled=true;
    status('Sending your report…','Отправляем отчёт…');
    try {
      const data={action:'feedback',requestId,applicationId:$('id').value.trim().toUpperCase(),token:$('token').value.trim(),version:$('version').value.trim(),result:$('result').value,areas:Array.from(document.querySelectorAll('input[name="area"]:checked'),x=>x.value),notes:$('notes').value.trim(),archive:await archiveData($('archive').files[0]),locale:ru?'ru':'en',consent:'yes'};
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
      status('Got it! Thanks for helping us make Gremlin better.\nReport ID: '+result.id,'Принято! Спасибо, что помогаешь улучшать Gremlin.\nНомер отчёта: '+result.id,'success');
      $('token').value='';$('archive').value='';draw();
    } catch(error) {
      const reasons={zip:TEXT.archive,token:['We couldn’t verify your application ID or token. Enter your application ID on the Downloads page and open Feedback from there.','Номер заявки или токен не подошёл. Введи номер заявки на странице загрузки и открой отчёт оттуда.'],read:['We couldn’t read the file. Please select it again.','Не удалось прочитать файл. Выбери его снова.']};
      const [en,ru]=reasons[error.message]||['We couldn’t confirm your report. Please send it again. It won’t be saved twice.','Не удалось подтвердить отправку. Отправь тот же отчёт ещё раз. Дважды он не сохранится.'];
      if(error.message==='token') $('who').hidden=false;
      status(en,ru,'error');
    } finally {pending=null;button.disabled=sent||!ready;}
  });
  draw();
  status('Connecting…','Подключаемся…');
  checkHealth();
})();
