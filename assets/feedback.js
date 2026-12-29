(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const message = (en, ru) => language === 'ru' ? ru : en;
  let language = 'en', pending = null, ready = false, sent = false, currentStatus = null;
  let requestId = crypto.randomUUID();
  function status(en, ru, kind='') {
    currentStatus = {en,ru,kind};
    $('status').textContent = message(en,ru);
    $('status').dataset.kind = kind;
  }
  document.querySelectorAll('[data-ru]').forEach(el => {el.dataset.en = el.textContent;});
  $('lang').addEventListener('click', () => {
    language = language === 'en' ? 'ru' : 'en';
    document.documentElement.lang = language;
    document.querySelectorAll('[data-ru]').forEach(el => {el.textContent = el.dataset[language];});
    $('lang').textContent=language==='en'?'RU':'EN';
    $('downloads').href='./downloads.html'+(language==='ru'?'?lang=ru':'');
    $('guide').href=language==='ru'?'./guide.html?lang=ru#report-ru':'./guide.html#report';
    if(currentStatus) status(currentStatus.en,currentStatus.ru,currentStatus.kind);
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
  if (new URLSearchParams(location.search).get('lang')==='ru') $('lang').click();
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
    if(!ready) status('Feedback is not accepting reports yet. Please try again later.','Приём отчётов ещё не открыт. Попробуй позже.','error');
    else status('','','');
  }
  function archiveData(file) {
    if(!file) return Promise.resolve('');
    if(!/\.zip$/i.test(file.name)||file.size>10*1024*1024||file.size<4) throw Error('zip');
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
    const button=$('submit');button.disabled=true;
    status('Saving report and archive…','Сохраняем отчёт и архив…');
    try {
      const data={action:'feedback',requestId,applicationId:$('id').value.trim().toUpperCase(),token:$('token').value.trim(),version:$('version').value.trim(),result:$('result').value,areas:Array.from(document.querySelectorAll('input[name="area"]:checked'),x=>x.value),notes:$('notes').value.trim(),archive:await archiveData($('archive').files[0]),locale:language,consent:'yes'};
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
      status('Report received: '+result.id+'. Thank you! Now go and check your oil.','Отчёт принят: '+result.id+'. Спасибо! А теперь проверь масло.','success');
      $('token').value='';$('archive').value='';
    } catch(error) {
      const errors={zip:['Choose a ZIP file of up to 10 MB.','Выбери ZIP-файл размером до 10 МБ.'],token:['The application ID or token was not accepted. Open this form again from the Downloads page with your code.','Номер заявки или токен не подошёл. Открой форму заново со страницы загрузки по своему коду.'],read:['Could not read the file. Select it again.','Не удалось прочитать файл. Выбери его снова.']};
      const [en,ru]=errors[error.message]||['No confirmation received. Send the same report again. It will not be saved twice.','Подтверждение не получено. Отправь тот же отчёт ещё раз. Дважды он не сохранится.'];
      if(error.message==='token') $('who').hidden=false;
      status(en,ru,'error');
    } finally {pending=null;button.disabled=sent||!ready;}
  });
  checkHealth();
})();
