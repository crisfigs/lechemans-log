/* Turns a spoken sentence, in English or Spanish, into a feed or pumping entry. Runs on the phone; nothing is saved here. */
function readSpeech(text,now){
  const MIN=6e4,strip=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const U={zero:0,cero:0,one:1,un:1,uno:1,una:1,two:2,dos:2,three:3,tres:3,four:4,cuatro:4,five:5,cinco:5,six:6,seis:6,seven:7,siete:7,eight:8,ocho:8,nine:9,nueve:9,ten:10,diez:10,eleven:11,once:11,twelve:12,doce:12,thirteen:13,trece:13,fourteen:14,catorce:14,fifteen:15,quince:15,sixteen:16,dieciseis:16,seventeen:17,diecisiete:17,eighteen:18,dieciocho:18,nineteen:19,diecinueve:19,veintiun:21,veintiuno:21,veintidos:22,veintitres:23,veinticuatro:24,veinticinco:25,veintiseis:26,veintisiete:27,veintiocho:28,veintinueve:29},
    T={twenty:20,veinte:20,thirty:30,treinta:30,forty:40,cuarenta:40,fifty:50,cincuenta:50,sixty:60,sesenta:60,seventy:70,setenta:70,eighty:80,ochenta:80,ninety:90,noventa:90},H={hundred:100,cien:100,ciento:100,doscientos:200,trescientos:300};
  let w=strip(text).replace(/(\d),(\d)/g,'$1.$2').replace(/[,;!?¿¡]|\.(?!\d)/g,' ').replace(/-/g,' ').split(/\s+/).filter(Boolean),o=[];
  /* number words to digits: "ciento veinte", "a hundred and twenty", "treinta y cinco" */
  for(let i=0;i<w.length;){let v=0,j=i,any=false;
    if((w[j]==='a'||w[j]==='one')&&w[j+1]==='hundred'){v=100;j+=2;any=true}else if(w[j] in H){v=H[w[j]];j++;any=true}
    const and=k=>any&&(w[k]==='and'||w[k]==='y')&&(w[k+1] in T||w[k+1] in U)?k+1:k;let k=and(j);
    if(w[k] in T){v+=T[w[k]];any=true;j=k+1;k=(w[j]==='y'||w[j]==='and')&&w[j+1] in U&&U[w[j+1]]<10?j+1:j;if(w[k] in U&&U[w[k]]<10){v+=U[w[k]];j=k+1}}
    else if(w[k] in U){v+=U[w[k]];any=true;j=k+1}
    if(any){o.push(String(v));i=j}else o.push(w[i++])}
  let s=' '+o.join(' ')+' ';const cut=r=>{const m=s.match(r);if(m)s=s.replace(m[0],' ');return m};

  /* when */
  let at=null,timed=false;const D=n=>{const d=new Date(now);d.setDate(d.getDate()-n);return d};
  const yest=cut(/ (yesterday|ayer) /),night=cut(/ (last night|anoche) /);let m;
  if(m=cut(/ (half an hour|hace media hora|media hora) (ago )?/))at=now-30*MIN;
  else if(m=cut(/ (?:hace )(\d+)? ?horas? y media /))at=now-((+m[1]||1)*60+30)*MIN;
  else if(m=cut(/ hace (\d+) (?:horas?)(?: y (\d+)(?: min\w*)?)? /)||cut(/ (\d+|an) hours?(?: and (\d+) min\w*)? ago /))at=now-((+m[1]||1)*60+(+m[2]||0))*MIN;
  else if(m=cut(/ hace (\d+) min\w* /)||cut(/ (\d+) min\w* ago /))at=now-m[1]*MIN;
  if(at!=null)timed=true;
  else{
    const part=s.match(/ (?:(am|a m|in the morning|de la manana|de la madrugada)|(pm|p m|in the afternoon|in the evening|at night|de la tarde|de la noche)) /);if(part)s=s.replace(part[0],' ');
    let h=null,mi=0;
    if(m=cut(/ (?:at |a las? )?(\d{1,2})[:.](\d{2})(?: ?h| horas)? /)){h=+m[1];mi=+m[2]}
    else if(m=cut(/ (?:at )?half past (\d{1,2}) /)){h=+m[1];mi=30}
    else if(m=cut(/ (?:at )?quarter past (\d{1,2}) /)){h=+m[1];mi=15}
    else if(m=cut(/ (?:at )?quarter to (\d{1,2}) /)){h=+m[1]-1;mi=45}
    else if(m=cut(/ a las? (\d{1,2}) y (media|cuarto|\d{1,2})(?! ?(?:ml|mil|min)) /)){h=+m[1];mi=m[2]==='media'?30:m[2]==='cuarto'?15:+m[2]}
    else if(m=cut(/ a las? (\d{1,2}) menos (cuarto|\d{1,2}) /)){h=+m[1]-1;mi=60-(m[2]==='cuarto'?15:+m[2])}
    else if(m=cut(/ (?:at|a las?) (\d{1,2})(?: (\d{2})(?! ?(?:ml|mil|min)))?(?: o'?clock| en punto)? /)){h=+m[1];mi=+m[2]||0}
    else if(part&&(m=cut(/ (\d{1,2}) $/)||cut(/ (\d{1,2})(?= (?!ml|mil|min))/)))h=+m[1];
    if(h!=null&&h>=0&&h<24&&mi<60){timed=true;const mk=(n,hh)=>{const d=D(n);d.setHours(hh,mi,0,0);return d.getTime()};
      if(part)h=part[2]?(h<12?h+12:h):(h===12?0:h);
      if(night){at=h>=5&&h<12?mk(1,h+12):h>=12?mk(1,h):mk(0,h)}
      else if(yest)at=mk(1,h);
      else{const C=[mk(0,h),mk(1,h)];if(!part&&h<=12&&h>0){const g=h===12?0:h+12;C.push(mk(0,g),mk(1,g))}at=Math.max(...C.filter(x=>x<=now+MIN))}}
    else if(yest||night){timed=true;at=D(1).getTime()}
  }

  /* what */
  const milk=!!cut(/ (breast ?milk|leche materna|leche de pecho|my milk|mi leche) /),formula=/ formula /.test(s),pump=/ (pump\w*|express\w*|extra(?:je|jo|ido|er|cion|ccion|igo)|sacaleches|saque|sacado|sacarme) /.test(s),breast=/ (breast ?f\w*|breast|nurs\w*|pecho|pechos|teta|mamado|mamo|lactancia|amamant\w*) /.test(s);
  const ML='(?:ml|mls|mil|mils|mililitros?|milliliters?|millilitres?|cc)',side='(left|right|izquierd[oa]|derech[oa])';
  s=s.replace(/ (\d+(?:\.\d+)?) (?:oz|ounces?|onzas?) /g,(_,n)=>` ${Math.round(n*29.5735)} ml `).replace(new RegExp(`(\\d)${ML}\\b`,'g'),'$1 ml').replace(/(\d)min\w*/g,'$1 min');
  /* left and right: "10 left 5 right" or "left 10 right 5" */
  const tok=[...s.matchAll(new RegExp(` (\\d+)(?: (${ML}|min\\w*))?(?= )| ${side}(?= )`,'g'))].map(x=>x[3]?{side:/^(l|i)/.test(x[3])?'l':'r'}:{n:+x[1],u:x[2]?(/^min/.test(x[2])?'min':'ml'):''});
  const sides=tok.filter(x=>x.side),first=tok.findIndex(x=>x.side),numFirst=tok.slice(0,first).some(x=>x.n!=null),L={l:null,r:null},want=pump?'ml':'min';
  if(sides.length)tok.forEach((x,i)=>{if(!x.side)return;const R=numFirst?tok.slice(0,i).reverse():tok.slice(i+1);for(const y of R){if(y.side)break;if(!y.used&&(y.u===want||!y.u)){y.used=true;L[x.side]=y.n;break}}});
  const start=/ (start\w*|begin\w*|began|begun|empec\w*|empez\w*|empiez\w*|comenc\w*|comenz\w*|comienz\w*|inici\w*) /.test(s);
  const free=tok.filter(x=>x.n!=null&&!x.used),ml=free.find(x=>x.u==='ml')?.n??null,min=free.find(x=>x.u==='min')?.n??null,bare=free.find(x=>!x.u)?.n??null;
  const both=/ (both|each|ambos|ambas|cada|los dos|las dos|dos pechos) /.test(s.replace(/ 2 /g,' dos '));
  let r=null,ask='';
  if(pump)r={mode:'pump',l:L.l,r:L.r,ml:L.l==null&&L.r==null?ml??bare:null,min};
  else if(breast||/ (combo|combi\w*|mixta|mixto) /.test(s)||L.l!=null||L.r!=null||(sides.length&&ml==null&&!milk&&!formula)){
    const combo=milk||formula||ml!=null;r={mode:combo?'combo':'breast',l:L.l,r:L.r,ml:combo?ml??bare:null,kind:formula?'formula':milk?'milk':null,min:null};
    const tot=min??(combo?null:bare);if(r.l==null&&r.r==null&&tot!=null){if(/ (each|cada) /.test(s))r.l=r.r=tot;else if(both){r.l=Math.ceil(tot/2);r.r=Math.floor(tot/2)}else if(sides.length===1)r[sides[0].side]=tot;else ask=`Heard ${tot} min. Enter it on the left or the right side.`}
  }else if(milk||formula||ml!=null||(bare!=null&&/ (bottle|biberon|toma|feed|fed|leche|milk|drank|tomo|bebio) /.test(s)))r={mode:'bottle',ml:ml??bare,kind:formula?'formula':milk?'milk':null,l:null,r:null,min:null};
  if(!r)return null;
  if(!ask&&r.mode!=='pump'&&r.mode!=='breast'&&!r.kind)ask='Choose breast milk or formula.';
  const len=r.mode==='pump'?r.min||0:(r.l||0)+(r.r||0);
  if(!timed&&len){at=now-len*MIN;timed=true}
  const none=r.ml==null&&r.l==null&&r.r==null&&r.min==null;
  return{...r,ask,timed,at:at??now,start:start&&none&&(r.mode==='pump'||r.mode==='breast')};
}
/* true when a sentence stops halfway, as in "started to pump at" */
function speechUnfinished(text){const w=text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f.,;!?]/g,'').trim().split(/\s+/).pop();
  return/^(at|a|an|the|to|and|in|on|of|for|from|with|about|around|my|half|past|quarter|started|then|las?|los|el|de|del|en|y|con|por|para|hace|sobre|durante|desde|empece|un|una|me|al)$/.test(w)}
if(typeof module!=='undefined')module.exports=Object.assign(readSpeech,{speechUnfinished});
