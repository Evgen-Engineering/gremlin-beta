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
    if(currentStatus) status(currentStatus.en,currentStatus.ru,currentStatus.kind);
  });
  // The browser fragment is never sent to GitHub Pages or in an HTTP referrer.
  const fragment = new URLSearchParams(location.hash.slice(1));
  if (fragment.has('id')) $('id').value = (fragment.get('id')||'').toUpperCase();
  if (fragment.has('token')) $('token').value = fragment.get('token')||'';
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
    if(!ready) status('Feedback is not accepting reports yet. Please try again later.','Приём отчётов ещё не открыт. Попробуйте позже.','error');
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
      status('Report received: '+result.id+' — thank you!','Отчёт принят: '+result.id+' — спасибо!','success');
      $('token').value='';$('archive').value='';
    } catch(error) {
      const errors={zip:['Choose a valid ZIP file up to 10 MB.','Выберите корректный ZIP до 10 МБ.'],token:['Invalid or expired tester link. Contact the Gremlin team.','Неверная или просроченная ссылка. Свяжитесь с командой Gremlin.'],read:['Could not read the file. Select it again.','Не удалось прочитать файл. Выберите его снова.']};
      const [en,ru]=errors[error.message]||['No confirmation received. Retry the same report; duplicate submissions are prevented.','Подтверждение не получено. Повторите отправку того же отчёта; дубликат не создастся.'];
      status(en,ru,'error');
    } finally {pending=null;button.disabled=sent||!ready;}
  });
  checkHealth();
})();
