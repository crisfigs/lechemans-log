/* Notifications: each phone chooses everything, only photos and comments, or none. A small sender delivers them to the other phones. */
Object.assign(ES_WORDS,{'Notifications':'Avisos','Everything':'Todo','Photos, comments, feeds and pumping':'Fotos, comentarios, tomas y extracciones','Only photos and comments':'Solo fotos y comentarios','None':'Ninguno','This choice is only for this phone.':'Esta opción es solo para este teléfono.','Saved':'Guardado','Notifications are blocked for this app. Allow them in your phone’s settings, then try again.':'Los avisos están bloqueados para esta app. Permítelos en los ajustes del teléfono y vuelve a intentarlo.','On an iPhone, first add the app to your Home Screen and open it from there.':'En un iPhone, primero añade la app a la pantalla de inicio y ábrela desde ahí.','This browser can’t receive notifications.':'Este navegador no puede recibir avisos.','Notifications aren’t set up yet.':'Los avisos todavía no están configurados.','That didn’t work. Please try again.':'No ha funcionado. Inténtalo otra vez.','One moment…':'Un momento…'});
function startNotify(X){
const{store,$,tr,guest}=X,S=store.push,mem={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}},PREF='babylog-push-'+store.uid;
let dev=mem.get('babylog-dev');if(!dev){dev=crypto.randomUUID();mem.set('babylog-dev',dev)}
let url='',pref=mem.get(PREF)||'none',synced=false,busy=false;
const b=document.createElement('button');b.id='bell';b.textContent=tr('Notifications');$('out').before(b);
document.body.insertAdjacentHTML('beforeend',`<dialog id="push" aria-labelledby="pht"><div class="vh"><h2 id="pht">${tr('Notifications')}</h2><button id="phx" aria-label="${tr('Close')}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3l14 14M17 3L3 17" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg></button></div>
<div id="phl">${[['all','Everything','Photos, comments, feeds and pumping'],['photos','Only photos and comments',''],['none','None','']].filter(o=>o[0]!=='all'||!guest||guest.feeds).map(o=>`<button data-push="${o[0]}">${tr(o[1])}${o[2]?`<small>${tr(o[2])}</small>`:''}</button>`).join('')}</div><p id="phm" role="status"></p><p class="khint">${tr('This choice is only for this phone.')}</p>
${guest?'':'<details id="phs"><summary>Set up the sender</summary><form id="phf" novalidate><label for="phu">Address of your Cloudflare Worker</label><input id="phu" type="url" autocomplete="off" autocapitalize="none" placeholder="https://….workers.dev"><button class="go">Connect</button></form></details>'}</dialog>`);
const msg=t=>$('phm').textContent=t?tr(t):'',paint=()=>document.querySelectorAll('[data-push]').forEach(x=>{x.setAttribute('aria-pressed',x.dataset.push===pref);x.disabled=busy});
const clean=v=>{try{const u=new URL(v.trim());return u.protocol==='https:'&&u.hostname.endsWith('.workers.dev')?u.origin:''}catch{return''}};
const keyOf=async()=>{const r=await fetch(url);const j=await r.json();if(j.app!=='lechemans-log'||!j.key)throw new Error('sender');return Uint8Array.from(atob(j.key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))};
const put=(sub,on)=>{const j=sub?.toJSON();return S.save(dev,{uid:store.uid,email:store.email,on,all:on&&pref==='all'&&(!guest||guest.feeds),lang:X.es?'es':'en',...(j?{sub:{endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth}}:{})})};
async function subscribe(){const reg=await navigator.serviceWorker.ready,key=await keyOf();let s=await reg.pushManager.getSubscription();const k=s?.options?.applicationServerKey;
  if(s&&k&&String(new Uint8Array(k))!==String(key)){await s.unsubscribe();s=null}return s||reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})}
async function choose(v){if(busy)return;const was=pref;msg('');
  if(v!=='none'){if(!url)return msg('Notifications aren’t set up yet.');if(!('PushManager'in window)||!('Notification'in window)||!navigator.serviceWorker)return msg(/iP(hone|ad|od)/.test(navigator.userAgent)?'On an iPhone, first add the app to your Home Screen and open it from there.':'This browser can’t receive notifications.')}
  busy=true;paint();try{
    if(v!=='none'){msg('One moment…');if(await Notification.requestPermission()!=='granted'){msg('Notifications are blocked for this app. Allow them in your phone’s settings, then try again.');return}const s=await subscribe();pref=v;await put(s,true)}
    else{pref=v;await put(null,false);const s=await(await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription();await s?.unsubscribe()}
    mem.set(PREF,pref);msg('Saved')}
  catch(e){console.error(e);pref=was;msg('That didn’t work. Please try again.')}finally{busy=false;paint()}}
/* phones change their address now and then, so it is refreshed each time the app opens */
async function sync(){if(synced||pref==='none'||!url||!('Notification'in window)||Notification.permission!=='granted')return;synced=true;if(guest&&!guest.feeds&&pref==='all')mem.set(PREF,pref='photos');try{await put(await subscribe(),true)}catch(e){console.error(e);synced=false}}
S.watch(u=>{url=clean(u||'');if($('phu')&&document.activeElement!==$('phu'))$('phu').value=url;if($('phs')&&!$('push').open)$('phs').open=!url;sync()});
b.onclick=()=>{msg('');paint();$('push').showModal();document.activeElement?.blur?.()};$('phx').onclick=()=>$('push').close();
$('phl').onclick=e=>{const v=e.target.closest('button')?.dataset.push;if(v)choose(v)};
if($('phf'))$('phf').onsubmit=async e=>{e.preventDefault();const old=url,u=clean($('phu').value);if(!u)return $('phm').textContent='The address should look like https://name.workers.dev';
  $('phm').textContent='Checking…';url=u;try{await keyOf()}catch(x){console.error(x);url=old;return $('phm').textContent='No answer from that address. Check that the whole file was pasted and deployed.'}
  try{await S.setUrl(u);$('phs').open=false;$('phm').textContent='Connected. Now choose what this phone should receive.'}catch(x){console.error(x);url=old;$('phm').textContent=X.why(x)}};
store.pushOff=async()=>{if(pref==='none')return;try{await Promise.race([put(null,false),new Promise(r=>setTimeout(r,1500))]);const s=await(await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription();await s?.unsubscribe()}catch(e){console.error(e)}};

/* tell the other phones; a failed notification never gets in the way of saving */
const T={feed:{add:['added a feed','ha añadido una toma'],del:['deleted a feed','ha borrado una toma']},pump:{add:['added a pumping session','ha añadido una extracción'],del:['deleted a pumping session','ha borrado una extracción']},photo:{add:['shared a photo','ha compartido una foto'],del:['removed a photo','ha quitado una foto']},comment:{add:['commented','ha comentado'],del:['removed a comment','ha quitado un comentario']}};
return async(kind,act,detail='',detailEs=detail)=>{if(!url)return;const who=guest?guest.name:store.who?.(store.me?.())?.name,w=T[kind][act],line=(n,t,d)=>`${n} ${t}${d?': '+d:''}`;
  try{const r=await fetch(url,{method:'POST',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify({token:await S.token(),family:S.family,from:dev,timeline:kind==='photo'||kind==='comment',title:X.kidName(),en:line(who||'Someone',w[0],detail),es:line(who||'Alguien',w[1],detailEs)})});
    const j=await r.json();if(!r.ok)throw new Error(j.error);if(!guest)for(const id of j.gone||[])S.off(id).catch(console.error)}catch(e){console.error(e)}};
}
