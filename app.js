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
  const store={/* resolves once stored on the phone; if offline, Firebase sends it later */
    async write(p,x){let settled=false;const w=fb.setDoc(ref(p),x,{merge:true}).then(()=>{settled=true});w.catch(e=>{if(settled==='late')store.onLateError?.(e)});await Promise.race([w,new Promise(r=>setTimeout(r,1500))]);if(!settled)settled='late'},
    watch(cut,d,t,say){const meta={includeMetadataChanges:true},err=e=>{console.error(e);say(/permission/.test(e.code)?'this account has no access':'disconnected, reopen the app')};
      const a=fb.onSnapshot(fb.query(days,fb.where('d','>=',cut)),meta,q=>{if(q.metadata.fromCache&&q.empty&&navigator.onLine)return;d(pack(q));say(q.metadata.hasPendingWrites?'waiting to sync':q.metadata.fromCache?'offline':'')},err),b=fb.onSnapshot(ref('state/timers'),s=>t(s.data()||{}),err);return()=>{a();b()}},
    async allDays(){return pack(await fb.getDocs(days))},saveFile,voice:true,
    async signOut(){await fb.signOut(auth);try{await fb.terminate(db);await fb.clearIndexedDbPersistence(db)}catch(e){console.error(e)}location.reload()}};
  let started=false;const show=b=>{$('gate').hidden=!b;$('app').hidden=b};
  $('gate').innerHTML='<h1>Lecheman’s log</h1><p>Sign in with your family’s email and password.</p><form id="login"><label>Email<input id="email" type="email" autocomplete="username" required></label><label>Password<input id="pw" type="password" autocomplete="current-password" required></label><p class="err" id="lerr" role="alert"></p><button class="go">Sign in</button></form><button class="plain" id="forgot">Forgot password</button>';
  const le=e=>$('lerr').textContent=/invalid|wrong|not-found|missing/.test(e.code)?'That email or password isn’t right.':/network/.test(e.code)?'No connection. Try again when you’re online.':/too-many/.test(e.code)?'Too many tries. Wait a few minutes.':'Could not sign in ('+e.code+').';
  $('login').onsubmit=async e=>{e.preventDefault();$('lerr').textContent='';try{await fb.signInWithEmailAndPassword(auth,$('email').value.trim(),$('pw').value);$('pw').value=''}catch(x){le(x)}};
  $('forgot').onclick=async()=>{const m=$('email').value.trim();if(!m)return $('lerr').textContent='Type your email first.';try{await fb.sendPasswordResetEmail(auth,m);$('lerr').textContent='Check your email for a reset link.'}catch(x){le(x)}};
  const first=m=>{const w=(m||'').split('@')[0];if(!w.includes('+'))return'';const n=w.split('+').pop().replace(/[._\d-]+/g,' ').trim();return n?n[0].toUpperCase()+n.slice(1):''};
  show(true);fb.onAuthStateChanged(auth,u=>{show(!u);if(u&&!started){started=true;const fam='logs/'+u.uid+'/',kref=fb.doc(db,fam+'state/kids');
    store.kids={first:first(u.email),set:id=>{base=id==='main'?fam:fam+'kids/'+id+'/';days=fb.collection(db,base+'days')},watch:cb=>fb.onSnapshot(kref,s=>cb(s.data()?.list),console.error),save:list=>fb.setDoc(kref,{list},{merge:true})};
    const pref=fb.doc(db,fam+'state/people');store.people={watch:cb=>fb.onSnapshot(pref,s=>cb(s.data()?.list),console.error),save:list=>fb.setDoc(pref,{list},{merge:true})};
    startLog(store)}});
}
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(console.error);
/* coming back after an hour or more loads the newest version, unless a form is open */
const opened=Date.now();document.addEventListener('visibilitychange',()=>{if(!document.hidden&&navigator.onLine&&Date.now()-opened>36e5&&!document.querySelector('dialog[open]'))location.reload()});
const ver=document.createElement('p');ver.textContent='Version 26';ver.style.cssText='text-align:center;color:var(--soft);font-size:13px;margin-top:18px';$('app').append(ver);
