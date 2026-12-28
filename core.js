/* Lecheman’s log: everything on screen. startLog(store) is called by one of the store files, which decide where entries are kept. */
function startLog(store){
const $=i=>document.getElementById(i),MIN=6e4,H=36e5,esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),p2=n=>String(n).padStart(2,'0'),num=v=>Number.isFinite(+v)?+v:0;
const key=ms=>{const d=new Date(ms);return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())},day0=k=>{const[a,b,c]=k.split('-');return new Date(+a,b-1,+c).getTime()},shift=(k,n)=>{const d=new Date(day0(k));d.setDate(d.getDate()+n);return key(d)},today=()=>key(Date.now());
const hm=ms=>{const d=new Date(ms);return p2(d.getHours())+':'+p2(d.getMinutes())},local=ms=>key(ms)+'T'+hm(ms),fmt=(k,o)=>new Date(day0(k)).toLocaleDateString('en-GB',o);
const dur=ms=>{const m=Math.max(0,Math.floor(ms/MIN));return m<60?m+'m':Math.floor(m/60)+'h '+p2(m%60)+'m'},ago=ms=>Date.now()-ms<MIN?'Just now':dur(Date.now()-ms)+' ago';
const clock=ms=>{const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600);return(h?h+':'+p2(Math.floor(s/60)%60):Math.floor(s/60))+':'+p2(s%60)};
const dayName=k=>k===today()?'Today':k===shift(today(),-1)?'Yesterday':fmt(k,{weekday:'short',day:'numeric',month:'short'});
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
let days={},timers={},ready=false,sel=null,cutoff=shift(today(),-60),off=null,ctx=null,touched=false,busy=false;

/* entries: one document per day, {d, e:{id: entry}}; a deleted entry becomes null */
const all=()=>Object.entries(days).flatMap(([d,m])=>Object.entries(m||{}).filter(([,e])=>e&&(e.t==='feed'||e.t==='pump')&&num(e.s)).map(([id,e])=>({...e,id,d,s:num(e.s),e:num(e.e)||null}))).sort((a,b)=>b.s-a.s);
let chain=Promise.resolve();const queue=f=>{const p=chain.then(f);chain=p.catch(()=>{});return p};
const saveE=(id,e,old)=>queue(async()=>{const d=key(e.s);await store.write('days/'+d,{d,e:{[id]:e}});if(old&&old!==d)await store.write('days/'+old,{d:old,e:{[id]:null}})});
const dropE=(id,d)=>queue(()=>store.write('days/'+d,{d,e:{[id]:null}})),setT=(k,v)=>queue(()=>store.write('state/timers',{[k]:v}));
const entry=o=>({t:null,k:null,s:null,e:null,ml:null,l:null,r:null,b:null,last:null,note:'',...o});
const why=x=>x?.code==='quota_exceeded'?'The log is full. Download it, then delete old entries.':/permission|invalid/.test(x?.code||'')?'Not saved. This account can’t change the log.':'Not saved. Please try again.';
let tt;function toast(m,label,fn){const b=$('toast');b.firstChild.textContent=m;b.lastChild.textContent=label||'OK';b.lastChild.onclick=()=>{b.hidden=true;fn&&run(fn)};b.hidden=false;clearTimeout(tt);tt=setTimeout(()=>b.hidden=true,8000)}
async function run(f){if(busy||!ready)return;busy=true;try{await f()}catch(x){console.error(x);toast(why(x))}busy=false}
store.onLateError=x=>toast(why(x));

/* words and sums */
const KIND={formula:'Formula',milk:'Breast milk'},mins=e=>num(e.l)+num(e.r),pumped=e=>e.l==null&&e.r==null?num(e.ml):mins(e),bottle=e=>e.t==='feed'&&num(e.ml)>0;
const name=e=>e.t==='pump'?'Pumped':e.k==='combo'?'Combo, '+(KIND[e.b]||'bottle').toLowerCase():e.k==='breast'?'Breastfed':KIND[e.k]||'Bottle';
const todo=e=>e.t==='pump'?(pumped(e)?'':e.e?'Add ml':'Add details'):e.k==='combo'?(!mins(e)&&!num(e.ml)?'Add details':!mins(e)?'Add minutes':!num(e.ml)?'Add ml':''):e.k==='breast'?(mins(e)?'':'Add minutes'):num(e.ml)?'':'Add ml';
const value=e=>todo(e)||valueOf(e);
const valueOf=e=>e.t==='pump'?(pumped(e)?Math.round(pumped(e))+' ml':dur(num(e.e)-e.s)):e.k==='breast'?mins(e)+' min':e.k==='combo'?mins(e)+' min, '+Math.round(num(e.ml))+' ml':Math.round(num(e.ml))+' ml';
const extra=e=>[e.t==='feed'&&mins(e)?`Left ${num(e.l)}, right ${num(e.r)} min`:'',e.t==='pump'&&(num(e.l)||num(e.r))?`Left ${num(e.l)}, right ${num(e.r)} ml`:'',e.t==='pump'&&e.e?dur(e.e-e.s):'',e.note].filter(Boolean).map(esc).join('<br>');
const stats=(L,k)=>{const D=L.filter(e=>key(e.s)===k),f=D.filter(e=>e.t==='feed'),p=D.filter(e=>e.t==='pump'),S=(x,g)=>Math.round(x.reduce((n,e)=>n+g(e),0));return{n:f.length,ml:S(f,e=>num(e.ml)),bm:S(f.filter(e=>(e.k==='combo'?e.b:e.k)==='milk'),e=>num(e.ml)),fo:S(f.filter(e=>(e.k==='combo'?e.b:e.k)==='formula'),e=>num(e.ml)),nm:S(f,mins),p:S(p,pumped),pn:p.length,f,ps:p}};
let byAv=()=>'';const row=e=>`<button data-id="${esc(e.id)}"><time>${hm(e.s)}</time><span>${byAv(e)}${name(e)}${extra(e)?`<em>${extra(e)}</em>`:''}</span><b${todo(e)?' class="todo"':''}>${value(e)}</b></button>`;
const big=(v,u)=>`<p class="num">${v}${u?`<small> ${u}</small>`:''}</p>`;
const nurse=(t,now)=>{const o={l:num(t.l),r:num(t.r)};if(t.side&&t.since)o[t.side]+=Math.max(0,now-t.since);return o};

/* the feeding and pumping panels: the last one in large, then the chosen day's entries */
const cur=()=>sel||today(),open={feed:false,pump:false};let listDay=null;
function list(t,D,k){const n=D.length,w=t==='feed'?'feeds':'sessions',L=open[t]?D:D.slice(0,3);
  return`<div class="rows" data-list="${t}">${L.map(row).join('')||`<p class="none">${!ready?'Opening your log…':`No ${w} ${k===today()?'yet today':'on this day'}`}</p>`}</div>${n>3?`<button class="all" id="all-${t}">${open[t]?'Show fewer':`Show all ${n} ${w}`}</button>`:''}`}
function drawPanels(){const A=all(),k=cur(),now=k===today(),z=stats(A,k),f=A.find(e=>e.t==='feed'),p=A.find(e=>e.t==='pump'),tf=timers.feed,tp=timers.pump,dis=ready?'':' disabled',top={};
  document.querySelectorAll('[data-list]').forEach(x=>top[x.dataset.list]=x.scrollTop);
  const B=(id,txt,cls='',x='')=>`<button id="b-${id}" class="${cls}"${dis}${x}>${txt}</button>`,S=(c,n)=>B('s'+c,`${n}<small data-side="${c}"></small>`,'',` data-a="side" data-s="${c}" aria-pressed="${tf.side===c}"`),join=x=>x.filter(Boolean).join(', ');
  const P=(t,h,n,sub,add,acts,D)=>`<section class="panel ${t==='pump'?'pu':'fe'}"><div class="head"><div><h2>${h}</h2>${n}</div>${add}</div><p class="sub">${sub}</p>${acts?`<div class="acts">${acts}</div>`:''}${list(t,D,k)}</section>`;
  const fn=tf?'<p class="num" data-c="feed"></p>':!now?big(z.n,z.n===1?'feed':'feeds'):f?(num(f.ml)?big(Math.round(f.ml),'ml'):mins(f)?big(mins(f),'min'):big('–')):big('–'),fs=tf?'<span id="fstate"></span>':!now?join([z.ml?z.ml+' ml':'',z.nm?z.nm+' min breastfeeding':''])||'Nothing logged':f?`<span data-ago="${f.s}"></span>, ${name(f).toLowerCase()}`:ready?'No feeds yet':'&nbsp;';
  const pn=tp?'<p class="num" data-c="pump"></p>':!now?big(z.p,'ml'):p?(pumped(p)?big(Math.round(pumped(p)),'ml'):p.e?big(Math.round((p.e-p.s)/MIN),'min'):big('–')):big('–'),ps=tp?(tp.end?'Stopped, not saved yet':'Started '+hm(num(tp.s))):!now?(z.pn?z.pn+(z.pn===1?' session':' sessions'):'Nothing logged'):p?`<span data-ago="${p.s}"></span>${p.e&&pumped(p)?', '+dur(p.e-p.s):''}`:ready?'No sessions yet':'&nbsp;';
  $('panels').innerHTML=P('feed','Feeding',fn,fs,tf?'':B('feed','Add feed','add'),tf?S('l','Left')+S('r','Right')+B('fin',tf.combo?'Add bottle':'Finish','m',' data-a="finish"')+B('dis','Discard','',' data-a="discard"'):'',z.f)+P('pump','Pumping',pn,ps,tp?'':B('pump','Add pumping','add'),tp?B('pumpend',tp.end?'Add amount':'Finish','m')+B('pumpdrop','Discard'):'',z.ps);
  fitLists();if(listDay===k)for(const t in top){const x=document.querySelector(`[data-list=${t}]`);if(x)x.scrollTop=top[t]}listDay=k;$('hint').hidden=!(z.n+z.pn);tick()}
/* an opened list shows five entries and a glimpse of the sixth; the rest scroll inside it */
function fitLists(){document.querySelectorAll('[data-list]').forEach(l=>{const r=l.children,m=r.length>5;l.classList.toggle('more',m);l.style.maxHeight=m?r[5].offsetTop-l.offsetTop+18+'px':''})}
addEventListener('resize',fitLists);document.fonts?.ready.then(fitLists);
/* the chosen day on a 24-hour line */
function drawDay(){const k=cur(),a=day0(k),b=day0(shift(k,1)),A=all(),z=stats(A,k),now=Date.now(),D=A.filter(e=>key(e.s)===k),run=['feed','pump'].filter(t=>timers[t]).map(t=>({t,s:num(timers[t].s),e:num(timers[t].end)||now})).filter(e=>key(e.s)===k),pc=ms=>(Math.min(ms,b)-a)/(b-a)*100,full=fmt(k,{weekday:'long',day:'numeric',month:'long'});
  $('dayname').textContent=k===today()?'Today':k===shift(today(),-1)?'Yesterday':fmt(k,{weekday:'long'});$('date').textContent=full;$('next').disabled=k>=today();
  const tot={feed:[z.n+(z.n===1?' feed':' feeds'),[z.ml?z.ml+' ml':'',z.nm?z.nm+' min':'']],pump:[z.pn+(z.pn===1?' pumping session':' pumping sessions'),[z.p?z.p+' ml':'']]};
  const bg=e=>e.t==='pump'?'var(--pump)':e.k==='breast'?'var(--nurse)':e.k==='combo'?'linear-gradient(90deg,var(--nurse) 50%,var(--feed) 50%)':'var(--feed)';$('lanes').innerHTML=['feed','pump'].map(t=>`<div class="lane"><div><span>${tot[t][0]}</span><span>${tot[t][1].filter(Boolean).join(', ')}</span></div><div class="track">${[...D,...run].filter(e=>e.t===t).map(e=>`<i style="left:min(${pc(e.s)}%,100% - 8px);width:${e.e?Math.max(0,pc(e.e)-pc(e.s)):0}%;background:${bg(e)}"></i>`).join('')}${k===today()?`<u style="left:${pc(now)}%"></u>`:''}</div></div>`).join('')}
/* seven days up to the chosen day; averages use finished days that have entries */
/* bottles: each bar split into breast milk and formula, with the ml of both under every day */
function bottles(Z,N,m){const c=i=>i===N?'t':'';
  return`<p class="keys"><span><i class="bm"></i>Breast milk</span><span><i class="fo"></i>Formula</span></p><div class="cols">${Z.map((z,i)=>`<div class="${c(i)}">${z.ml||'–'}<small>${z.ml?'ml':'&nbsp;'}</small>${z.ml?`<span class="st" style="height:${z.ml/m*96}px" role="img" aria-label="Breast milk ${z.bm} ml, formula ${z.fo} ml">${z.fo?`<i class="fo" style="flex:${z.fo}"></i>`:''}${z.bm?`<i class="bm" style="flex:${z.bm}"></i>`:''}</span>`:'<i class="z"></i>'}</div>`).join('')}</div>
  <div class="cols parts">${Z.map((z,i)=>`<div class="${c(i)}"><b class="bm">${z.ml?z.bm:'&nbsp;'}</b><b class="fo">${z.ml?z.fo:''}</b></div>`).join('')}</div>`}
function drawWeek(){const A=all(),t=today(),K=[...Array(7)].map((_,i)=>shift(cur(),i-6)),Z=K.map(k=>stats(A,k)),full=Z.filter((z,i)=>K[i]!==t&&z.n+z.pn>0),N=K.length-1;
  $('avgnote').textContent=full.length?(K[N]===t?'Averages leave out today':'Daily averages'):'';
  $('week').innerHTML=[['feed','Number of feeds','',z=>z.n],['feed','Bottles',' ml',z=>z.ml],['feed','Breastfeeding',' min',z=>z.nm],['pump','Pumped',' ml',z=>z.p]].map(([c,n,u,g])=>{const V=Z.map(g),m=Math.max(1,...V),v=full.reduce((x,z)=>x+g(z),0)/(full.length||1);return`<div class="wk" style="--c:var(--${c})"><header>${n}${full.length?`<span><b>${u?Math.round(v):Math.round(v*10)/10}${u}</b> a day</span>`:''}</header>${n==='Bottles'?bottles(Z,N,m):`<div class="cols">${V.map((x,i)=>`<div class="${i===N?'t':''}">${x||'–'}${u?`<small>${x?u.trim():'&nbsp;'}</small>`:''}<i class="${x?'':'z'}" style="height:${x/m*52}px"></i></div>`).join('')}</div>`}</div>`}).join('')+`<div class="cols" style="margin:0">${K.map((k,i)=>`<span class="${i===N?'t':''}">${fmt(k,{weekday:'short'})}</span>`).join('')}</div>`}
const draw=()=>{const id=document.activeElement?.id;drawPanels();drawDay();drawWeek();if(id&&$(id)&&$(id)!==document.activeElement&&$('app').contains($(id)))$(id).focus({preventScroll:true});if($('timer').open)drawTimer()};
function tick(){const now=Date.now(),tf=timers.feed,tp=timers.pump;document.querySelectorAll('[data-ago]').forEach(x=>{const v=ago(+x.dataset.ago);if(x.textContent!==v)x.textContent=v});
  document.querySelectorAll('[data-c]').forEach(x=>{if(x.dataset.c==='feed'&&tf){const o=nurse(tf,now);x.textContent=clock(o.l+o.r)}else if(tp)x.textContent=clock((num(tp.end)||now)-num(tp.s))});if(ctx?.tb)pumpClock();
  if(tf){const o=nurse(tf,now);document.querySelectorAll('[data-side]').forEach(x=>x.textContent=clock(o[x.dataset.side]))}
  if($('fstate')&&tf)$('fstate').textContent=tf.side?(tf.side==='l'?'Left':'Right')+' side now':'Paused';if($('timer').open)drawTimer();
  if(ctx?.isNew&&!touched&&ctx.at!==local(now)){ctx.at=local(now);when()}}

/* a new entry starts now; while looking at an earlier day it starts on that day at this time */
const fresh=(e,c={})=>sel?openS({...e,s:new Date(sel+'T'+hm(Date.now())).getTime()},{...c,tb:false}):openS({...e,s:Date.now()},{...c,isNew:true});
/* breastfeeding timer */
let combo=false;const lastSide=()=>all().find(e=>e.t==='feed'&&e.last)?.last;
function drawTimer(){const t=timers.feed,o=t?nurse(t,Date.now()):{l:0,r:0},sum=o.l+o.r;$('tt').textContent=(t?t.combo:combo)?'Combo feed':'Breastfeeding';$('tclock').textContent=clock(sum);$('tl').textContent=clock(o.l);$('tr').textContent=clock(o.r);$('arc').setAttribute('stroke-dasharray',Math.min(60,sum/MIN)+' 60');
  $('tside').textContent=!t?(lastSide()?'Last side: '+(lastSide()==='l'?'left':'right'):'Tap a side to start'):t.side?(t.side==='l'?'Left':'Right')+' side now':'Paused, tap a side';document.querySelectorAll('[data-s]').forEach(b=>b.setAttribute('aria-pressed',!!t&&t.side===b.dataset.s));$('byhand').hidden=!!t;$('tdis').hidden=!t;$('tfin').disabled=!t;$('tfin').textContent=(t?t.combo:combo)?'Finish, then add bottle':'Finish and save'}
$('timer').onclick=e=>act(e.target.closest('button')?.dataset);
function act(a){if(!a?.a)return;
  if(a.a==='close')$('timer').close();
  if(a.a==='byhand'){$('timer').close();fresh({t:'feed',k:combo?'combo':'breast'})}
  if(a.a==='discard')run(async()=>{const t=timers.feed;await setT('feed',null);$('timer').close();toast('Timer discarded','Undo',()=>setT('feed',t))});
  if(a.a==='side')run(async()=>{const now=Date.now(),t=timers.feed,s=a.s;if(!t)return setT('feed',{id:uid(),s:now,side:s,since:now,l:0,r:0,last:s,combo});const o=nurse(t,now),stop=t.side===s;await setT('feed',{...t,...o,side:stop?null:s,since:stop?null:now,last:s})});
  if(a.a==='finish')run(async()=>{const t=timers.feed;if(!t)return;const now=Date.now(),o=nurse(t,now),m=v=>v?Math.max(1,Math.round(v/MIN)):0,l=m(o.l),r=m(o.r),u={...t,...o,side:null,since:null};
    if(t.combo){await setT('feed',u);$('timer').close();return openS({t:'feed',k:'combo',s:num(t.s),l,r,last:t.last},{id:t.id,timer:'feed'})}
    await saveE(t.id,entry({t:'feed',k:'breast',s:num(t.s),e:now,l,r,last:t.last||null,by:store.me?.()||null}));await setT('feed',null);$('timer').close();toast('Saved, '+(l+r)+' min','Undo',async()=>{await dropE(t.id,key(num(t.s)));await setT('feed',u)})})}

/* menu and buttons */
$('menu').onclick=e=>{const b=e.target.closest('button');if(!b)return e.target===$('menu')&&$('menu').close();const m=b.dataset.m;$('menu').close();if(m!=='bottle'&&!sel){combo=m==='combo';$('timer').showModal();return drawTimer()}fresh({t:'feed',k:m})};
$('app').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.id?.startsWith('all-')){const t=b.id.slice(4);open[t]=!open[t];return drawPanels()}
  if(b.dataset.a)return act(b.dataset);
  if(b.dataset.id){const x=all().find(y=>y.id===b.dataset.id);if(x)openS(x,{id:x.id,old:x.d})}
  if(b.id==='b-feed')$('menu').showModal();if(b.id==='b-pump')openPump();
  if(b.id==='b-pumpend'&&timers.pump)run(async()=>{const t=timers.pump;if(!t.end)await setT('pump',{...t,end:Date.now()});openPump()});
  if(b.id==='b-pumpdrop')run(async()=>{const t=timers.pump;await setT('pump',null);toast('Timer discarded','Undo',()=>setT('pump',t))})});
const move=n=>{const k=shift(cur(),n);sel=k>=today()?null:k;open.feed=open.pump=false;if(shift(cur(),-8)<cutoff){cutoff=shift(cur(),-60);listen()}draw()};$('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);

/* pumping: the same form with a timer on top; a stopped timer is kept until it is saved or discarded */
function openPump(){const t=timers.pump;t?openS({t:'pump',s:num(t.s)},{id:t.id,timer:'pump',tb:true}):fresh({t:'pump'},{tb:true})}
const pStart=()=>ctx.at===ctx.o.at?ctx.o.s:new Date(ctx.at).getTime(),pMin=ms=>Math.max(1,Math.round(ms/MIN));
function pumpClock(){const t=ctx.timer&&timers.pump?.id===ctx.id?timers.pump:null,on=!!t&&!t.end,ms=t?Math.max(0,(num(t.end)||Date.now())-pStart()):0;$('pclock').textContent=ctx.minSet?clock(num($('f-min').value)*MIN):clock(ms);$('pgo').textContent=on?'Stop timer':t?'Keep going':'Start timer';$('pgo').classList.toggle('on',on);if(t&&!ctx.minSet)$('f-min').value=on?'':pMin(ms);saveLabel()}
$('pgo').onclick=()=>run(async()=>{const c=ctx,now=Date.now(),t=c.timer?timers.pump:null;if(!t){const s=touched?pStart():now,id=c.id||uid();await setT('pump',{id,s,end:null});if(ctx!==c)return;Object.assign(c,{id,timer:'pump',isNew:false,minSet:false,at:local(s)});c.o.s=s;c.o.at=c.at;$('f-min').value='';when()}else{c.minSet=false;await setT('pump',{...t,end:t.end?null:now})}if(ctx===c)pumpClock()});
$('f-min').oninput=()=>{ctx.minSet=$('f-min').value!=='';if(ctx.tb)pumpClock()};

/* entry form */
const TITLE={breast:'Breastfeed',bottle:'Bottle feed',combo:'Combo feed',pump:'Pumping'},F=['f-ml','f-l','f-r','f-pl','f-pr','f-pt','f-min','f-note'];let dayOpts='';
function when(){const[d,t]=ctx.at.split('T'),K=[...Array(14)].map((_,i)=>shift(today(),-i));if(!K.includes(d))K.push(d);if(dayOpts!==K.join()){dayOpts=K.join();$('f-day').innerHTML=K.map(k=>`<option value="${k}">${dayName(k)}</option>`).join('')}$('f-day').value=d;if($('f-time').value!==t)$('f-time').value=t;$('daytext').textContent=dayName(d);$('timetext').textContent=t}
/* a time still to come today means last night, so it moves to Yesterday */
function pick(byTime){const t=$('f-time').value;if(!t)return;if(!byTime||!ctx.day)ctx.day=$('f-day').value;let d=ctx.day;if(byTime&&d===today()&&new Date(d+'T'+t).getTime()>Date.now()+MIN)d=shift(d,-1);touched=true;ctx.at=d+'T'+t;when()}
function saveLabel(){const m=ctx.mode,v=i=>num($(i).value),ml=v('f-ml'),mi=v('f-l')+v('f-r'),some=m==='pump'?(ctx.split==='lr'?v('f-pl')+v('f-pr'):v('f-pt'))||v('f-min')||ctx.timer:m==='bottle'?ml:m==='breast'?mi:ml&&mi;$('save').textContent=some?(m==='pump'?'Save session':'Save feed'):'Save, fill in later'}
$('form').addEventListener('input',()=>ctx&&saveLabel());
function fields(){const m=ctx.mode;$('sheet').dataset.m=m;$('st').textContent=TITLE[m];document.querySelectorAll('[data-for]').forEach(x=>x.hidden=!x.dataset.for.split(' ').includes(m));document.querySelectorAll('[data-amt]').forEach(x=>x.hidden=m!=='pump'||x.dataset.amt!==ctx.split);document.querySelectorAll('[data-p]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.p===ctx.split));$('ptimer').hidden=!(m==='pump'&&ctx.tb);if(m==='pump'&&ctx.tb)pumpClock();document.querySelectorAll('[data-k]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===ctx.kind));$('del').hidden=!ctx.old;saveLabel();$('save').disabled=false;$('err').hidden=true;when()}
function openS(e,c){const L=e.k==='milk'||e.k==='formula',pump=e.t==='pump',lastB=all().find(bottle),lp=c.old?e:all().find(x=>x.t==='pump'&&pumped(x)),n=v=>v==null?'':v,r=v=>v==null?'':Math.round(v);
  ctx={...c,mode:pump?'pump':L?'bottle':e.k,kind:L?e.k:e.b||(c.old?null:lastB?.b||lastB?.k)||null,at:local(e.s),split:lp&&(lp.l!=null||lp.r!=null)?'lr':'total',o:{s:e.s,by:e.by||null,at:local(e.s),last:e.last||null,e:e.e||null}};touched=false;{const w=$('sby');if(w){const p=e.by&&store.who?.(e.by);w.hidden=!p||c.isNew;w.innerHTML=p?store.av(p,'tiny')+'Logged by '+esc(p.name):''}}
  const v={'f-ml':pump?'':c.old?r(e.ml):r(lastB?.ml),'f-l':pump?'':n(e.l),'f-r':pump?'':n(e.r),'f-pl':pump?r(e.l):'','f-pr':pump?r(e.r):'','f-pt':pump&&e.l==null&&e.r==null?r(e.ml):'','f-min':pump&&e.e?Math.round((e.e-e.s)/MIN):'','f-note':n(e.note)};F.forEach(i=>$(i).value=v[i]);fields();$('sheet').showModal();$('sheet').scrollTop=0;document.activeElement?.blur?.()}
$('sclose').onclick=()=>$('sheet').close();$('sheet').onclose=()=>ctx=null;$('f-day').onchange=()=>pick(false);$('f-time').oninput=()=>pick(true);$('f-time').onblur=()=>ctx&&when();
$('form').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.k){ctx.kind=b.dataset.k;fields()}if(b.dataset.p){if(b.dataset.p==='total'&&$('f-pt').value===''&&(num($('f-pl').value)+num($('f-pr').value)))$('f-pt').value=num($('f-pl').value)+num($('f-pr').value);ctx.split=b.dataset.p;fields()}if(b.dataset.d){const i=$('f-ml');i.value=Math.max(0,(Math.round(num(i.value)/10)*10)+ +b.dataset.d);saveLabel()}};
$('form').onsubmit=async ev=>{ev.preventDefault();if($('save').disabled)return;const bad=m=>{$('err').textContent=m;$('err').hidden=false;$('save').disabled=false;$('err').scrollIntoView({block:'nearest'})},c=ctx,m=c.mode,now=Date.now(),g=i=>$(i).value===''?null:+$(i).value;
  if(!ready)return bad('Your log isn’t connected yet.');const s=c.isNew&&!touched?now:c.at===c.o.at?c.o.s:new Date(c.at).getTime(),x=entry({t:m==='pump'?'pump':'feed',s,by:c.o.by||store.me?.()||null,note:$('f-note').value.trim()});
  if(s>now+MIN)return bad('The start time is in the future.');if(F.slice(0,7).some(i=>g(i)<0))return bad('Amounts can’t be negative.');
  if(m==='bottle'||m==='combo'){if(!c.kind)return bad('Choose breast milk or formula.');x.ml=g('f-ml')||null;if(m==='bottle')x.k=c.kind;else x.b=c.kind}
  if(m==='breast'||m==='combo'){x.k=m;x.l=g('f-l')||0;x.r=g('f-r')||0;if(x.l+x.r){x.e=s+(x.l+x.r)*MIN;x.last=c.o.last&&x[c.o.last]?c.o.last:x.r?'r':'l'}else x.l=x.r=null}
  if(m==='pump'){if(c.split==='lr'){x.l=g('f-pl');x.r=g('f-pr')}else x.ml=g('f-pt');const d=g('f-min'),t=c.timer&&timers.pump?.id===c.id?timers.pump:null;x.e=t&&!c.minSet?Math.max(s,num(t.end)||now):c.old&&c.o.e&&d===Math.round((c.o.e-c.o.s)/MIN)?s+c.o.e-c.o.s:d?s+d*MIN:null;}
  $('save').disabled=true;try{const id=c.id||(c.id=uid());await saveE(id,x,c.old);if(c.timer)await setT(c.timer,null);$('sheet').close();toast(todo(x)?'Saved. Tap it in the list to add the rest':key(x.s)===cur()?'Saved':'Saved to '+dayName(key(x.s)).replace('Yesterday','yesterday').replace('Today','today'),c.old?'':'Undo',c.old?null:()=>dropE(id,key(x.s)))}catch(e){console.error(e);bad(why(e))}};
$('del').onclick=()=>{const c=ctx,e=days[c.old]?.[c.id];$('sheet').close();run(async()=>{await dropE(c.id,c.old);if(e)toast('Entry deleted','Undo',()=>saveE(c.id,{...e}))})};

/* CSV out and in */
const HEAD=['type','kind','start','end','bottle_type','bottle_ml','nursing_left_min','nursing_right_min','pumped_left_ml','pumped_right_ml','note'],TOT='pumped_total_ml';
$('csv').onclick=async()=>{if(!ready)return;try{const D=await store.allDays(),R=Object.values(D).flatMap(m=>Object.values(m||{})).filter(e=>e&&(e.t==='feed'||e.t==='pump')).sort((a,b)=>a.s-b.s),q=v=>{v=String(v??'');if(/^[=+\-@]/.test(v))v="'"+v;return'"'+v.replace(/"/g,'""')+'"'},w=v=>v?local(v).replace('T',' '):'';
  await store.saveFile('baby-log-'+today()+'.csv',[[...HEAD,TOT],...R.map(e=>{const f=e.t==='feed';return[e.t,e.k,w(e.s),w(e.e),f?(e.k==='combo'?e.b:e.k==='breast'?'':e.k):'',f?e.ml:'',f?e.l:'',f?e.r:'',f?'':e.l,f?'':e.r,e.note,f?'':pumped(e)||'']})].map(r=>r.map(q).join(',')).join('\r\n'))}catch(x){if(x?.name!=='AbortError'){console.error(x);toast('The file was not saved.')}}};
const parse=t=>{const R=[[]];let v='',q=false;t=t.replace(/^\uFEFF/,'');for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){v+='"';i++}else q=false}else v+=c}else if(c==='"')q=true;else if(c===','){R[R.length-1].push(v);v=''}else if(c==='\n'){R[R.length-1].push(v);v='';R.push([])}else if(c!=='\r')v+=c}R[R.length-1].push(v);return R};
$('imp').onclick=()=>ready&&$('impfile').click();$('impfile').onchange=async()=>{const f=$('impfile').files[0];$('impfile').value='';if(!f)return;try{
  const[h,...rw]=parse(await f.text());if(HEAD.some(k=>!h.includes(k)))return toast('That is not a Lecheman’s log CSV.');
  const D=await store.allDays(),sig=e=>[e.t,e.k||'',Math.floor(e.s/MIN),e.ml??'',e.l??'',e.r??''].join('|'),seen=new Set(Object.values(D).flatMap(m=>Object.values(m||{})).filter(Boolean).map(sig)),add={},n=v=>v===''||!Number.isFinite(+v)||+v<0?null:+v,tm=v=>{const x=new Date(v.replace(' ','T')).getTime();return Number.isFinite(x)?x:null};let a=0,dup=0;
  for(const r of rw){const g=k=>r[h.indexOf(k)]??'',t=g('type'),s=tm(g('start')),fd=t==='feed',k=fd?g('kind'):null;if(!(fd||t==='pump')||!s||fd&&!['formula','milk','breast','combo'].includes(k))continue;
    const l=n(g(fd?'nursing_left_min':'pumped_left_ml')),rr=n(g(fd?'nursing_right_min':'pumped_right_ml')),e=entry({t,k,s,e:tm(g('end')),ml:fd?n(g('bottle_ml')):l==null&&rr==null&&h.includes(TOT)?n(g(TOT)):null,l,r:rr,b:k==='combo'?g('bottle_type'):null,last:fd&&(l||rr)?(rr?'r':'l'):null,note:g('note').replace(/^'(?=[=+\-@])/,'').slice(0,300)});
    if(seen.has(sig(e))){dup++;continue}seen.add(sig(e));(add[key(s)]??={})[uid()]=e;a++}
  for(const d in add)await queue(()=>store.write('days/'+d,{d,e:add[d]}));toast(a+(a===1?' entry added':' entries added')+(dup?', '+dup+' already there':''))}catch(x){console.error(x);toast('The file could not be imported.')}};
/* the CSV buttons only show when the address ends in #backup */
const backup=()=>$('csv').hidden=$('imp').hidden=location.hash!=='#backup';backup();addEventListener('hashchange',backup);
if(store.signOut){$('out').hidden=false;$('out').onclick=()=>store.signOut()}

/* voice: the phone writes down the words, readSpeech finds the entry, and the normal form opens to check and save */
if(store.voice){
  const R=window.SpeechRecognition||window.webkitSpeechRecognition,EX={'en-GB':'Pumped 110 ml in 18 minutes','es-ES':'90 ml de fórmula a las cuatro y media'};let rec=null,quiet=0,lang=/^es/i.test(navigator.language)?'es-ES':'en-GB';
  try{lang=EX[localStorage.getItem('voice-lang')]?localStorage.getItem('voice-lang'):lang}catch{}
  const msg=t=>$('vmsg').textContent=t,keyboard='You can also tap the box and use the microphone on your keyboard.';
  const look=on=>{$('vmics').classList.toggle('on',on);document.querySelectorAll('[data-lang]').forEach(b=>{const me=on&&b.dataset.lang===lang,es=b.dataset.lang==='es-ES';b.setAttribute('aria-pressed',me);b.lastChild.textContent=me?(es?'Escuchando, toca para parar':'Listening, tap to stop'):es?'Habla español':'Speak English'});$('vtext').lang=lang;$('vtext').placeholder=EX[lang]};
  const stop=()=>{clearTimeout(quiet);const r=rec;rec=null;if(r){r.onresult=r.onend=r.onerror=null;try{r.abort()}catch{}}look(false)};
  const use=()=>{const e=readSpeech($('vtext').value,Date.now());if(!e)return msg($('vtext').value.trim()?'I couldn’t find a feed or pumping in that. Change the words, or say it again.':'Say or type what happened first.');
    if(e.at>Date.now()+MIN)e.at=Date.now();stop();$('voice').close();const pump=e.mode==='pump';
    if(e.start&&pump){if(timers.pump)return openPump();openS({t:'pump',s:e.at},{isNew:!e.timed,tb:true});touched=e.timed;$('err').textContent=e.timed?`Tap Start timer to count from ${hm(e.at)}.`:'Tap Start timer to begin.';$('err').hidden=false;return}
    if(e.start&&!e.timed){combo=false;$('timer').showModal();return drawTimer()}
    openS({t:pump?'pump':'feed',k:e.mode==='bottle'?(e.kind||'formula'):pump?null:e.mode,b:e.kind,s:e.at,e:pump&&e.min?e.at+e.min*MIN:null},{isNew:!e.timed});
    ctx.kind=e.kind;const set=(i,v)=>$(i).value=v==null?'':Math.round(v);set('f-ml',e.mode==='bottle'||e.mode==='combo'?e.ml:null);
    if(pump){ctx.split=e.l!=null||e.r!=null?'lr':'total';set('f-pl',e.l);set('f-pr',e.r);set('f-pt',e.ml);set('f-min',e.min)}else{set('f-l',e.l);set('f-r',e.r)}
    fields();if(e.ask){$('err').textContent=e.ask;$('err').hidden=false}};
  /* a pause ends one round of listening, so the next round starts by itself; silence after that means you are done */
  let heard='';const add=(a,b)=>(a+' '+b).trim();
  const done=()=>{stop();const t=$('vtext').value.trim();if(!t)return msg('I didn’t hear anything. Tap to try again.');if(speechUnfinished(t))return msg('That sounds unfinished. Tap your language to add the rest, or tap Continue.');use()};
  const wait=()=>{clearTimeout(quiet);if(heard)quiet=setTimeout(done,speechUnfinished(heard)?8000:3500)};
  const round=()=>{const r=rec=new R();let last='',fin=false;r.lang=lang;r.interimResults=true;r.continuous=false;r.maxAlternatives=1;
    r.onresult=e=>{clearTimeout(quiet);last='';for(const x of e.results)last=add(last,x[0].transcript);fin=e.results[e.results.length-1].isFinal;$('vtext').value=add(heard,last)};
    r.onerror=e=>{if(e.error==='no-speech'||e.error==='aborted')return;stop();msg(/not-allowed|service/.test(e.error)?'The microphone isn’t available here. '+keyboard:e.error==='network'?'Speech needs an internet connection. '+keyboard:'That didn’t work. '+keyboard)};
    r.onend=()=>{if(rec!==r)return;if(!last)return done();heard=add(heard,last);$('vtext').value=heard;msg('Keep talking, or tap to finish.');wait();setTimeout(()=>{if(rec===r)try{round()}catch(x){console.error(x);done()}},150)};
    r.start();look(true)};
  const listenNow=()=>{heard=$('vtext').value.trim();msg('');try{round()}catch(x){console.error(x);stop();msg('That didn’t work. '+keyboard)}};
  $('say').hidden=false;$('vmics').hidden=!R;$('say').onclick=()=>{if(!ready)return;$('vtext').value='';msg(R?'':'Tap the box and use the microphone on your keyboard.');look(false);$('voice').showModal();if(!R)$('vtext').focus()};
  $('vgo').onclick=use;$('vclose').onclick=()=>$('voice').close();$('voice').onclose=stop;
  document.querySelectorAll('[data-lang]').forEach(b=>b.onclick=()=>{const l=b.dataset.lang;if(rec&&l===lang)return done();if(rec)$('vtext').value='';stop();lang=l;try{localStorage.setItem('voice-lang',lang)}catch{}listenNow()});
}
const say=m=>$('status').textContent=m?', '+m:'';
function listen(){off&&off();off=store.watch(cutoff,d=>{days=d;ready=true;draw()},t=>{timers=t||{};if(!timers.feed&&$('timer').open&&ready&&timerWas)$('timer').close();timerWas=!!timers.feed;draw()},say)}
/* family: one login, a log per child; the first child keeps the family's original log */
if(store.kids){const K=store.kids,P=store.people;let kids=[],kid='main',people=null,me=null,editing=false;try{kid=localStorage.getItem('babylog-kid')||'main';me=localStorage.getItem('babylog-me')}catch{}
  /* pictures are cut to a small square on the phone and kept with the family's log */
  const shrink=f=>new Promise((ok,no)=>{const u=URL.createObjectURL(f),i=new Image();i.onload=()=>{const n=240,c=document.createElement('canvas'),w=i.naturalWidth,h=i.naturalHeight,m=Math.min(w,h);c.width=c.height=n;c.getContext('2d').drawImage(i,(w-m)/2,(h-m)/2,m,m,0,0,n,n);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',.82))};i.onerror=()=>{URL.revokeObjectURL(u);no(new Error('pic'))};i.src=u});
  const pick=()=>new Promise(ok=>{const f=document.createElement('input');f.type='file';f.accept='image/*';f.onchange=async()=>{if(!f.files[0])return;try{ok(await shrink(f.files[0]))}catch{toast('That picture could not be opened. Try a JPEG or PNG.')}};f.click()});
  const hue=t=>[...String(t)].reduce((a,c)=>a+c.charCodeAt(0),0)*47%360,av=(p,c='')=>p?.pic?`<img class="av ${c}" src="${esc(p.pic)}" alt="">`:`<span class="av ${c}" style="--h:${hue(p?.name||'?')}" aria-hidden="true">${esc((p?.name||'?').trim()[0]?.toUpperCase()||'?')}</span>`;
  const top=document.createElement('div');top.className='fam';top.innerHTML='<button id="kid" class="baby"></button><button id="me" class="me"></button>';document.querySelector('.top').before(top);const b=$('kid'),mb=$('me');
  const list=()=>kids.length?kids:[{id:'main',name:K.first||'My baby'}],kidOf=id=>list().find(k=>k.id===id)||list()[0],nm=id=>kidOf(id).name;
  const show=()=>{const k=kidOf(kid);b.innerHTML=`${av(k,'big')}<span>${esc(k.name)} ▾</span>`;b.setAttribute('aria-label','Change child, now '+k.name);document.title=k.name+'’s log';
    $('klist').innerHTML=list().map(k=>`<div class="kr"><button class="pic" data-pic="${esc(k.id)}" aria-label="Change ${esc(k.name)}’s picture">${av(k)}<i>Photo</i></button><input value="${esc(k.name)}" data-r="${esc(k.id)}" maxlength="40" aria-label="Name"><button data-o="${esc(k.id)}" class="${k.id===kid?'go':''}">${k.id===kid?'Showing':'Open'}</button></div>`).join('')};
  const openKid=id=>{if(id===kid)return $('kids').close();kid=id;try{localStorage.setItem('babylog-kid',id)}catch{}K.set(id);days={};timers={};ready=false;sel=null;open.feed=open.pump=false;show();listen();draw();$('kids').close();scrollTo(0,0)};
  const save=async(S,l)=>{try{await S.save(l)}catch(x){console.error(x);toast(why(x))}};
  b.onclick=()=>{show();$('kids').showModal()};$('kclose').onclick=()=>$('kids').close();
  $('klist').onclick=async e=>{const o=e.target.closest('[data-o]')?.dataset.o;if(o)return openKid(o);const p=e.target.closest("[data-pic]")?.dataset.pic;if(p){const pic=await pick();if(pic)save(K,list().map(k=>k.id===p?{...k,pic}:k))}};
  $('klist').onchange=e=>{const i=e.target.dataset.r,v=e.target.value.trim();if(!i||!v)return show();save(K,list().map(k=>k.id===i?{...k,name:v}:k))};
  $('kadd').onsubmit=async e=>{e.preventDefault();const v=$('kname').value.trim();if(!v)return;const id=uid();$('kname').value='';await save(K,[...list(),{id,name:v}]);openKid(id)};
  K.set(kid);K.watch(l=>{kids=Array.isArray(l)?l.filter(k=>k&&k.id&&k.name):[];if(!list().some(k=>k.id===kid))openKid('main');show()});show();
  /* who is logging: chosen once on each phone, changed by tapping the picture at the top */
  const ppl=()=>people?.length?people:[{id:'mom',name:'Mom'},{id:'dad',name:'Dad'},{id:'c1',name:'Caregiver 1'}],who=id=>ppl().find(p=>p.id===id);
  store.me=()=>who(me)?me:null;store.who=who;store.av=av;byAv=e=>{const p=e.by&&who(e.by);return p?av(p,'tiny'):''};
  const drawWho=()=>{const p=who(me);mb.innerHTML=p?`${av(p)}<span>${esc(p.name)}</span>`:'<span>Who?</span>';mb.setAttribute('aria-label',p?'Logging as '+p.name+'. Change':'Choose who is logging');
    $('wt').textContent=editing?'Edit people':'Who’s logging?';$('wedit').textContent=editing?'Done':'Edit people';$('who').classList.toggle('editing',editing);
    $('wlist').innerHTML=ppl().map(p=>editing?`<div class="wp"><button class="pic" data-pic="${esc(p.id)}" aria-label="Change ${esc(p.name)}’s picture">${av(p,'huge')}<i>Change photo</i></button><input value="${esc(p.name)}" data-r="${esc(p.id)}" maxlength="24" size="1" aria-label="Name"><button class="plain" data-x="${esc(p.id)}">Remove</button></div>`:`<button class="wp" data-w="${esc(p.id)}">${av(p,'huge')}<span>${esc(p.name)}</span></button>`).join('')+(editing?'<button class="wp add" id="wadd"><span class="av huge">+</span><span>Add a person</span></button>':'')};
  const savePeople=l=>save(P,l);
  const choose=id=>{me=id;try{localStorage.setItem('babylog-me',id)}catch{}drawWho();draw();$('who').close()};
  mb.onclick=()=>{editing=false;drawWho();$('who').showModal()};
  $('wedit').onclick=()=>{editing=!editing;drawWho()};
  $('wlist').onclick=async e=>{const t=e.target.closest('button');if(!t)return;
    if(t.dataset.w)return choose(t.dataset.w);
    if(t.dataset.pic){const pic=await pick();if(pic)savePeople(ppl().map(p=>p.id===t.dataset.pic?{...p,pic}:p));return}
    if(t.dataset.x){if(ppl().length<2)return toast('Keep at least one person.');const p=who(t.dataset.x);if(!confirm('Remove '+p.name+'? Entries they logged stay.'))return;savePeople(ppl().filter(q=>q.id!==p.id));if(me===p.id){me=null;try{localStorage.removeItem('babylog-me')}catch{}}return}
    if(t.id==='wadd'){const id=uid();await savePeople([...ppl(),{id,name:'Caregiver '+(ppl().length)}]);setTimeout(()=>$('wlist').querySelector(`[data-r="${id}"]`)?.select(),50)}};
  $('wlist').onchange=e=>{const i=e.target.dataset.r,v=e.target.value.trim();if(!i||!v)return drawWho();savePeople(ppl().map(p=>p.id===i?{...p,name:v}:p))};
  $('who').addEventListener('cancel',e=>{if(!who(me))e.preventDefault()});
  let asked=false;P.watch(l=>{people=Array.isArray(l)?l.filter(p=>p&&p.id&&p.name):null;if(!$('who').open||!document.activeElement?.dataset?.r)drawWho();draw();if(!asked&&!who(me)){asked=true;editing=false;drawWho();$('who').showModal()}})}
let timerWas=false;draw();say('opening your log');listen();setInterval(tick,1000);setInterval(()=>{if(!document.hidden)draw()},MIN);document.addEventListener('visibilitychange',()=>document.hidden||draw());
store.ui={get:()=>ctx?{ctx,touched,sel,v:Object.fromEntries(F.map(i=>[i,$(i).value]))}:{sel},set:d=>{if(d?.sel){sel=d.sel;draw()}if(d?.ctx){ctx=d.ctx;touched=d.touched;F.forEach(i=>$(i).value=d.v?.[i]??'');fields();$('sheet').showModal()}}};
}
