'use strict';
window.skarbnikPush=(()=>{
 let running=false;
 const supported=()=>window.isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
 const base64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
 async function registration(){const r=await navigator.serviceWorker.getRegistration();if(!r?.active)throw Error('Aplikacja jeszcze się aktualizuje. Otwórz ją ponownie.');return r}
 async function current(){return (await registration()).pushManager.getSubscription()}
 function panel(){
  if(skarbnikLocal.mode())return '<p class="muted">Powiadomienia w tle wymagają zalogowanego konta. Tryb gościa i demo nadal mają przypomnienia w aplikacji.</p>';
  if(!supported())return '<p class="muted">To urządzenie nie udostępnia Web Push. Na iPhonie uruchom Skarbnika z ekranu głównego (iOS 16.4 lub nowszy).</p>';
  return '<p class="muted">Jedno zbiorcze przypomnienie około 9:00 (czas polski), jeśli masz termin dziś lub jutro albo dziś kończy się odliczanie zakupu. Bez kwot na ekranie blokady.</p><p class="smalltext muted">Ustawienie dotyczy tylko tego urządzenia. Test jest wysyłany w najbliższym cyklu serwera (do około 15 minut).</p><div class="actions">'+button('Włącz','push:enable','primary')+button('Sprawdź stan','push:status')+button('Wyślij test','push:test')+button('Wyłącz','push:disable','ghost')+'</div><p class="smalltext" id="push-status" role="status">Zgoda systemowa: '+({granted:'udzielona',denied:'zablokowana',default:'nieustawiona'}[Notification.permission]||'nieznana')+'</p>';
 }
 function report(msg){const el=document.querySelector('#push-status');if(el)el.textContent=msg;toast(msg)}
 async function disable(){if(!supported())return;const sub=await current();if(!sub)return;let err;try{await cloudPush('disable',sub.toJSON())}catch(e){err=e}const ok=await sub.unsubscribe();if(!ok&&err)throw err;if(!ok)throw Error('Nie udało się wyłączyć subskrypcji urządzenia.');}
 async function action(a){if(running||skarbnikLocal.mode()||!supported())return;running=true;try{
  if(a==='enable'){
   // Permission request must run directly from the user click (iOS).
   const permission=await Notification.requestPermission();if(permission!=='granted')throw Error('Nie udzielono zgody na powiadomienia.');
   const key=await cloudPush('key');const reg=await registration();let sub=await reg.pushManager.getSubscription();let made=false;
   if(!sub){sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:base64(key)});made=true}
   try{await cloudPush('enable',sub.toJSON())}catch(e){if(made)await sub.unsubscribe().catch(()=>{});throw e}report('Powiadomienia włączone na tym urządzeniu.');
  }else if(a==='disable'){await disable();report('Powiadomienia wyłączone.');}
  else if(a==='status'){const sub=await current();report(sub&&await cloudPush('status',sub.toJSON())?'Powiadomienia aktywne.':'Powiadomienia nie są aktywne.');}
  else if(a==='test'){const sub=await current();if(!sub)throw Error('Najpierw włącz powiadomienia.');await cloudPush('test',sub.toJSON());report('Test oczekuje na wysyłkę przez serwer.');}
 }catch(e){report('Powiadomienia: '+e.message)}finally{running=false}}
 async function beforeLogout(){if(!supported())return;try{await disable()}catch(e){if(!confirm('Nie udało się wyłączyć powiadomień. Wylogować mimo to?'))throw e}}
 return {panel,action,beforeLogout};
})();
