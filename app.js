/* Standalone app. With config.js filled in, entries sync through Firebase; until then they stay on this phone. */
const C=window.BABYLOG_CONFIG||{},on=!!(C.apiKey&&C.projectId),$=i=>document.getElementById(i);
async function saveFile(name,text){const f=new File([text],name,{type:'text/csv'});if(/iP(hone|ad|od)/.test(navigator.userAgent)&&navigator.canShare?.({files:[f]}))return navigator.share({files:[f]});const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}
if(!on){
  const K='babylog',load=()=>JSON.parse(localStorage.getItem(K)||'{}'),subs=new Set(),merge=(a,b)=>{for(const k in b){const v=b[k];if(v&&typeof v==='object'&&a[k]&&typeof a[k]==='object')merge(a[k],v);else a[k]=v}return a},D=()=>Object.fromEntries(Object.entries(load()).filter(([p])=>p.startsWith('days/')).map(([p,v])=>[p.slice(5),v.e||{}]));
  startLog({async write(p,x){const s=load();s[p]=merge(s[p]||{},x);localStorage.setItem(K,JSON.stringify(s));subs.forEach(f=>f())},watch(_,d,t,say){const f=()=>{t(load()['state/timers']||{});d(D());say('this phone only')};subs.add(f);addEventListener('storage',f);f();return()=>{subs.delete(f);removeEventListener('storage',f)}},async allDays(){return D()},saveFile,voice:true});
}else{
  const fb=await import('./firebase.js'),app=fb.initializeApp(C),auth=fb.initializeAuth(app,{persistence:[fb.indexedDBLocalPersistence,fb.browserLocalPersistence]}),db=fb.initializeFirestore(app,{localCache:fb.persistentLocalCache({tabManager:fb.persistentMultipleTabManager()})});
  /* each baby is one login, and its log lives under that login's id */
  let base='',days=null;const ref=p=>fb.doc(db,base+p),pack=q=>{const n={};q.docs.forEach(x=>n[x.id]=x.data().e||{});return n};
  const settle=async p=>{let settled=false;const w=p.then(()=>{settled=true});w.catch(e=>{if(settled==='late')store.onLateError?.(e)});await Promise.race([w,new Promise(r=>setTimeout(r,1500))]);if(!settled)settled='late'};
  /* photos and comments: one document each, loaded a day at a time */
  const byDay=n=>({watch:(d,cb,err)=>fb.onSnapshot(fb.query(fb.collection(db,base+n),fb.where('d','==',d)),q=>cb(q.docs.map(x=>({...x.data(),id:x.id}))),err),save:(id,x)=>settle(fb.setDoc(ref(n+'/'+id),x))});
  const store={/* resolves once stored on the phone; if offline, Firebase sends it later */
    write:(p,x)=>settle(fb.setDoc(ref(p),x,{merge:true})),base:()=>base,moments:byDay('moments'),notes:byDay('notes'),
    watch(cut,d,t,say){if(store.guest&&!store.guest.feeds){setTimeout(()=>{d({});t({});say('')});return()=>{}}const meta={includeMetadataChanges:true},err=e=>{console.error(e);say(/permission/.test(e.code)?'this account has no access':'disconnected, reopen the app')};
      const a=fb.onSnapshot(fb.query(days,fb.where('d','>=',cut)),meta,q=>{if(q.metadata.fromCache&&q.empty&&navigator.onLine)return;d(pack(q));say(q.metadata.hasPendingWrites?'waiting to sync':q.metadata.fromCache?'offline':'')},err),b=fb.onSnapshot(ref('state/timers'),s=>t(s.data()||{}),err);return()=>{a();b()}},
    async allDays(){return pack(await fb.getDocs(days))},saveFile,voice:true,
    async signOut(){await fb.signOut(auth);try{await fb.terminate(db);await fb.clearIndexedDbPersistence(db)}catch(e){console.error(e)}location.reload()}};
  let started=false;const show=b=>{$('gate').hidden=!b;$('app').hidden=b};
  const sp=(()=>{try{return localStorage.getItem('babylog-lang')==='es'}catch{return false}})(),g=(e,x)=>sp?x:e;
  $('gate').innerHTML=`<h1>Lecheman’s log</h1><p>${g('Sign in with your email and password.','Entra con tu correo y tu contraseña.')}</p><form id="login"><label>${g('Email','Correo')}<input id="email" type="email" autocomplete="username" required></label><label>${g('Password','Contraseña')}<input id="pw" type="password" autocomplete="current-password" required></label><p class="err" id="lerr" role="alert"></p><button class="go">${g('Sign in','Entrar')}</button></form><button class="plain" id="forgot">${g('Forgot password','He olvidado la contraseña')}</button>`;
  const le=e=>$('lerr').textContent=/invalid|wrong|not-found|missing/.test(e.code)?g('That email or password isn’t right.','El correo o la contraseña no son correctos.'):/network/.test(e.code)?g('No connection. Try again when you’re online.','Sin conexión. Inténtalo cuando tengas internet.'):/too-many/.test(e.code)?g('Too many tries. Wait a few minutes.','Demasiados intentos. Espera unos minutos.'):g('Could not sign in','No se ha podido entrar')+' ('+e.code+').';
  $('login').onsubmit=async e=>{e.preventDefault();$('lerr').textContent='';try{await fb.signInWithEmailAndPassword(auth,$('email').value.trim(),$('pw').value);$('pw').value=''}catch(x){le(x)}};
  $('forgot').onclick=async()=>{const m=$('email').value.trim();if(!m)return $('lerr').textContent=g('Type your email first.','Escribe primero tu correo.');try{await fb.sendPasswordResetEmail(auth,m);$('lerr').textContent=g('Check your email for a reset link.','Mira tu correo: te hemos enviado un enlace.')}catch(x){le(x)}};
  const first=m=>{const w=(m||'').split('@')[0];if(!w.includes('+'))return'';const n=w.split('+').pop().replace(/[._\d-]+/g,' ').trim();return n?n[0].toUpperCase()+n.slice(1):''};
  const mem={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}};
  /* a login is either a family, or a guest that a family invited: invites/{email} says which */
  function begin(u,inv){if(started)return;started=true;const uidF=inv?inv.family:u.uid,fam='logs/'+uidF+'/',kref=fb.doc(db,fam+'state/kids'),pref=fb.doc(db,fam+'state/people'),no=async()=>{};store.uid=u.uid;store.email=u.email;
    if(inv){store.guest={name:inv.name,feeds:!!(inv.feeds||inv.care),care:!!inv.care,pid:inv.pid||null,lang:mem.get('babylog-lang')||'en'};store.setLang=l=>{mem.set('babylog-lang',l);location.reload()}}
    const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
    store.kids={first:inv?'':first(u.email),set:id=>{base=id==='main'?fam:fam+'kids/'+id+'/';days=fb.collection(db,base+'days')},
      watch:cb=>fb.onSnapshot(kref,s=>{const x=s.data()||{};/* the family's time zone, so guests see the baby's hours */if(!inv&&!s.metadata.fromCache&&zone&&x.tz!==zone)fb.setDoc(kref,{tz:zone,...(inv||x.list?{}:{first:first(u.email)})},{merge:true}).catch(console.error);if(inv&&x.first)store.kids.first=x.first;cb(x.list,x.tz)},console.error),
      save:inv&&!inv.care?no:list=>fb.setDoc(kref,{list},{merge:true})};
    store.people={watch:cb=>fb.onSnapshot(pref,s=>cb(s.data()?.list,s.metadata.fromCache),console.error),save:inv?no:list=>fb.setDoc(pref,{list},{merge:true})};
    if(!inv)store.invites={watch:(cb,err)=>fb.onSnapshot(fb.query(fb.collection(db,'invites'),fb.where('family','==',u.uid)),q=>cb(q.docs.map(x=>({...x.data(),id:x.id}))),err),save:(m,x)=>fb.setDoc(fb.doc(db,'invites/'+m),x),/* only what changed, so two phones never undo each other */patch:(m,x)=>fb.setDoc(fb.doc(db,'invites/'+m),{family:u.uid,...x},{merge:true})};
    const url=fb.doc(db,fam+'state/push'),phone=id=>fb.doc(db,fam+'push/'+id);
    store.push={family:uidF,token:()=>u.getIdToken(),watch:cb=>fb.onSnapshot(url,s=>cb(s.data()?.url),console.error),setUrl:x=>fb.setDoc(url,{url:x}),save:(id,x)=>settle(fb.setDoc(phone(id),x,{merge:true})),off:id=>fb.setDoc(phone(id),{on:false},{merge:true}),
      /* removing someone, or hiding feeds from them, also reaches their phones at once */
      limit:async(email,v)=>{const q=await fb.getDocs(fb.query(fb.collection(db,fam+'push'),fb.where('email','==',email)));for(const d of q.docs)await fb.setDoc(phone(d.id),{...(v.on?{}:{on:false}),...(v.feeds?{}:{all:false})},{merge:true})}};
    show(false);startLog(store)}
  const closed=()=>{$('gate').innerHTML=`<h1>Lecheman’s log</h1><p>${g('This login no longer has access. Ask the family to add you again.','Esta cuenta ya no tiene acceso. Pide a la familia que te añada otra vez.')}</p><button class="go" id="bye">${g('Sign out','Cerrar sesión')}</button>`;$('bye').onclick=()=>store.signOut();show(true)};
  let role=null;show(true);fb.onAuthStateChanged(auth,u=>{if(!u||started||role)return;role='?';const own='own:'+u.uid;$('login').hidden=$('forgot').hidden=true;
    if(mem.get('babylog-role')===own)begin(u,null);
    fb.onSnapshot(fb.doc(db,'invites/'+u.email.toLowerCase()),{includeMetadataChanges:true},s=>{const v=s.data(),was=role;
      if(!v){if(s.metadata.fromCache&&!started)return;if(store.guest)return closed();mem.set('babylog-role',own);return begin(u,null)}
      mem.set('babylog-role','guest');role=JSON.stringify([v.family,v.on,!!v.feeds,!!v.care,v.name]);if(!v.on)return closed();
      if(started&&(!store.guest||was!=='?'&&was!==role))return location.reload();begin(u,v)},
      e=>{console.error(e);/* the new rules aren't published yet: works as before */if(store.guest)closed();else begin(u,null)})});
}
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(console.error);
/* coming back after an hour or more loads the newest version, unless a form is open */
const opened=Date.now();document.addEventListener('visibilitychange',()=>{if(!document.hidden&&navigator.onLine&&Date.now()-opened>36e5&&!document.querySelector('dialog[open]'))location.reload()});
const ver=document.createElement('p');ver.textContent='Version 50';ver.style.cssText='text-align:center;color:var(--soft);font-size:13px;margin-top:18px';$('app').append(ver);
