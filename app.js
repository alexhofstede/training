{
/* ---------- Speicher ---------- */
const KEY="gymapp-v1",VERSION="7 · 15.12.2026";
const EQN={M:"Maschine",K:"Kabel",KH:"Kurzhantel",LH:"Langhantel",KG:"Körpergewicht",B:"Band"};
const ring=(n,of)=>{const C=2*Math.PI*38,p=Math.min(1,n/of);return `<svg class="ringsvg" viewBox="0 0 92 92" aria-hidden="true"><circle class="bg" cx="46" cy="46" r="38" fill="none" stroke-width="9"/><circle class="fg" cx="46" cy="46" r="38" fill="none" stroke-width="9" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C*(1-p)).toFixed(1)}" transform="rotate(-90 46 46)"/><text x="46" y="53" text-anchor="middle" font-size="22">${n}/${of}</text></svg>`};
const pad=n=>String(n).padStart(2,"0");
const today=()=>{const d=new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
const pd=s=>{const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d)};
const fmtD=s=>{const d=pd(s);return pad(d.getDate())+"."+pad(d.getMonth()+1)+"."+String(d.getFullYear()).slice(2)};
const DAY=864e5;
let S;
function load(){let s=null;try{s=JSON.parse(localStorage.getItem(KEY))}catch(e){}
 S=Object.assign({start:today(),next:"A",sessions:[],draft:null,body:[],videos:{},swaps:{},phase:0,goal:100},s||{});}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){toast("Speichern fehlgeschlagen")}}
load();
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num=v=>{const n=parseFloat(String(v).replace(",","."));return isFinite(n)?n:null};
const fk=n=>(Math.round(n*100)/100).toLocaleString("de-DE");

/* ---------- Plan ---------- */
const week=()=>Math.max(1,Math.floor((pd(today())-pd(S.start))/DAY/7)+1);
const phaseNo=()=>S.phase||(week()<=6?1:week()<=12?2:3);
const phaseInfo=p=>PHASES[p-1];
function lastUse(id){for(let i=S.sessions.length-1;i>=0;i--){const x=S.sessions[i];if(x.items.some(t=>t.ex===id)||(x.mobIds||[]).includes(id))return i}return -1}
function pick(cands,ex){
 let c=cands.filter(id=>!ex.has(id));if(!c.length)c=cands.slice();
 const sc=c.map(id=>[id,lastUse(id)+Math.random()*0.9]);sc.sort((a,b)=>a[1]-b[1]);return sc[0][0];
}
const eligible=(sl,ph)=>Object.keys(EX).filter(id=>EX[id].sl===sl&&EX[id].p.includes(ph));
const mobPool=(m,z)=>Object.keys(EX).filter(id=>EX[id].m===m&&(!z||EX[id].z===z));
const dn=w=>(DAYS[w]||{n:"Training"}).n;
function factor(){const r=S.sessions.filter(s=>s.est&&s.min>=10).slice(-6).map(s=>s.min/s.est);if(r.length<2)return TIME.factor;r.sort((x,y)=>x-y);return Math.min(1.7,Math.max(0.9,r[Math.floor(r.length/2)]))}
function exMin(x,first){const e=EX[x.id],work=e.t?Math.max(TIME.set,x.r2/60+0.25):TIME.set;return (TIME.setup[e.eq]||1.5)+(first?TIME.firstWarm:0)+x.s*work+(x.s-1)*x.rest/60}
function mobMin(mob,cool,T){return (T<=45?4:5)+(mob.length-1)*TIME.mob+cool.length*TIME.mob}
function estRaw(p){return mobMin(p.mob,p.cool,p.T)+p.k.reduce((t,x,i)=>t+exMin(x,i===0),0)}
const est=p=>Math.round(estRaw(p)*factor());
function gen(L,ph,avoid,T){
 T=T||S.time||60;const used=new Set(),av=avoid||new Set(),ex=()=>new Set([...used,...av]);
 const take=c=>{const id=pick(c,ex());used.add(id);return id};
 const short=T<=45;
 const mob=[take(mobPool("cardio"))];mob.push(take(mobPool("warm","o")));if(!short)mob.push(take(mobPool("warm","o")));mob.push(take(mobPool("warm","u")));
 const cool=[take(mobPool("cool","o"))];if(!short)cool.push(take(mobPool("cool","u")));
 let k=DAYS[L].k.map(([sl,s,r1,r2,rest,pr])=>{const id=take(eligible(sl,ph));const rr=EX[id].rr||[r1,r2];return {id,sl,s,r1:rr[0],r2:rr[1],rest:short?Math.max(45,rest-15):rest,pr}});
 const p={L,ph,T,mob,cool,k};
 // an Zeit anpassen: erst Sätze der unwichtigsten Übungen kürzen, dann Übungen weglassen
 let guard=40;
 while(est(p)>T&&guard--){
  const red=p.k.filter(x=>x.s>2).sort((a,b)=>b.pr-a.pr||p.k.indexOf(b)-p.k.indexOf(a))[0];
  const lowPr=Math.max(...p.k.map(x=>x.pr));
  if(red&&red.pr>=lowPr-1&&red.pr>1){red.s--;continue}
  if(p.k.length>3){const drop=p.k.filter(x=>x.pr===lowPr).pop();p.k.splice(p.k.indexOf(drop),1);continue}
  if(red){red.s--;continue}
  break;
 }
 p.est=est(p);return p;
}
function preview(){const ph=phaseNo();if(!S.preview||S.preview.L!==S.next||S.preview.ph!==ph||S.preview.T!==(S.time||60)||!S.preview.est){S.preview=gen(S.next,ph);save()}return S.preview}
function lastFor(id){for(let i=S.sessions.length-1;i>=0;i--){const it=S.sessions[i].items.find(x=>x.ex===id&&x.sets.length);if(it)return {date:S.sessions[i].date,sets:it.sets}}return null}
function suggest(id,s,r1,r2){
 const e=EX[id],l=lastFor(id);if(!l)return {kg:"",msg:"Erstes Mal: leichtes Gewicht wählen, Technik zuerst."};
 const top=Math.max(...l.sets.map(x=>x.kg||0));
 if(e.t)return {kg:top||"",msg:l.sets.every(x=>x.r>=r2)?"Ziel erreicht – heute ein paar Sekunden länger.":"Gleiche Zeit nochmal anpeilen."};
 const hit=l.sets.length>=s&&l.sets.every(x=>x.r>=r2);
 if(hit){const nk=Math.max(0,top+(e.inc||2.5));return {kg:nk,msg:`Alle Sätze bei ${r2} Wdh. geschafft → heute <b>${fk(nk)} kg</b>${e.inc<0?" (weniger Unterstützung)":""}.`}}
 return {kg:top,msg:`Gleiches Gewicht, Ziel: alle Sätze auf <b>${r2} Wdh.</b> bringen.`};
}
const lastTxt=id=>{const l=lastFor(id);if(!l)return "";const e=EX[id];return `Letztes Mal (${fmtD(l.date)}): `+l.sets.map(x=>(x.kg?fk(x.kg)+" kg × ":"")+x.r+(e.t?" s":"")).join(", ")};

/* ---------- Woche / Motivation ---------- */
const monday=d=>{const x=new Date(d);x.setHours(0,0,0,0);x.setDate(x.getDate()-((x.getDay()+6)%7));return x};
const wkKey=s=>monday(pd(s)).getTime();
function weekCount(){const k=monday(new Date()).getTime();return S.sessions.filter(s=>wkKey(s.date)===k).length}
function streak(){const by={};S.sessions.forEach(s=>{const k=wkKey(s.date);by[k]=(by[k]||0)+1});
 let n=0,k=monday(new Date()).getTime();if((by[k]||0)<3)k-=7*DAY;
 while((by[k]||0)>=3){n++;k-=7*DAY}return n}
const lastBody=()=>S.body.length?S.body[S.body.length-1]:null;

/* ---------- UI-Helfer ---------- */
const V=document.getElementById("view"),dlg=document.getElementById("dlg");
let tab=S.draft?"work":"home";
function toast(t){const e=document.getElementById("toast");e.textContent=t;e.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("on"),2200)}
function modal(html){dlg.innerHTML=html;try{dlg.showModal()}catch(e){dlg.setAttribute("open","")}}
function closeModal(){try{dlg.close()}catch(e){dlg.removeAttribute("open")}}
function go(t){tab=t;render();window.scrollTo(0,0)}
document.getElementById("tabs").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const t=b.dataset.t;go(t==="home"&&S.draft?"work":t)});
function setTabs(){document.querySelectorAll("#tabs button").forEach(b=>b.classList.toggle("on",b.dataset.t===tab||(tab==="work"&&b.dataset.t==="home")))}

/* ---------- Diagramm ---------- */
function chart(pts,opt={}){
 if(pts.length<2)return `<p class="mut sm">Ab zwei Einträgen erscheint hier ein Diagramm.</p>`;
 const W=340,H=170,L=34,R=8,T=10,B=22;
 const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]).concat(opt.goal!=null?[opt.goal]:[]);
 let y0=Math.min(...ys),y1=Math.max(...ys);if(y1-y0<2){y0-=1;y1+=1}const pad2=(y1-y0)*.1;y0-=pad2;y1+=pad2;
 const x0=xs[0],x1=xs[xs.length-1]||x0+1;
 const X=x=>L+(x-x0)/((x1-x0)||1)*(W-L-R),Y=y=>T+(1-(y-y0)/(y1-y0))*(H-T-B);
 let g="";for(let i=0;i<=3;i++){const v=y0+(y1-y0)*i/3;g+=`<line class="gl" x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="2" y="${Y(v)+4}">${Math.round(v)}</text>`}
 if(opt.goal!=null)g+=`<line class="tg" x1="${L}" x2="${W-R}" y1="${Y(opt.goal)}" y2="${Y(opt.goal)}"/><text x="${W-R-40}" y="${Y(opt.goal)-4}">Ziel ${opt.goal}</text>`;
 const d=pts.map((p,i)=>(i?"L":"M")+X(p[0]).toFixed(1)+" "+Y(p[1]).toFixed(1)).join(" ");
 const f=t=>{const z=new Date(t);return pad(z.getDate())+"."+pad(z.getMonth()+1)};
 return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opt.label||"Verlauf")}">${g}<path class="ln" d="${d}"/>${pts.map(p=>`<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="3"/>`).join("")}<text x="${L}" y="${H-4}">${f(x0)}</text><text x="${W-R-30}" y="${H-4}">${f(x1)}</text></svg>`;
}

/* ---------- Animationen ---------- */
const Lp=(a,b,t)=>a&&b?[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]:a;
const ln=(c,p,q)=>p&&q?`<line class="${c}" x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}"/>`:"";
const dbl=w=>w?`<line class="eq" x1="${(w[0]-9).toFixed(1)}" y1="${w[1].toFixed(1)}" x2="${(w[0]+9).toFixed(1)}" y2="${w[1].toFixed(1)}"/><rect class="eqf" x="${(w[0]-12).toFixed(1)}" y="${(w[1]-6).toFixed(1)}" width="5" height="12" rx="1"/><rect class="eqf" x="${(w[0]+7).toFixed(1)}" y="${(w[1]-6).toFixed(1)}" width="5" height="12" rx="1"/>`:"";
const dot=(w,r)=>w?`<circle class="eqf" cx="${w[0].toFixed(1)}" cy="${w[1].toFixed(1)}" r="${r}"/>`:"";
function poseOf(k){let d=POSE[k];if(!d)return null;if(d.ref){const b=POSE[d.ref];d=Object.assign({},b,d,{a:b.a,b:b.b,rev:d.rev||b.rev})}return d}
function draw(svg,key,t){
 const d=poseOf(key);if(!d)return;if(d.rev)t=1-t;const P={};for(const k in d.a)P[k]=Lp(d.a[k],(d.b&&d.b[k])||d.a[k],t);
 const back=d.front?"b":"b2";let o=d.pr||"";
 if(d.cab)o+=`<line class="cb" x1="${P.w[0].toFixed(1)}" y1="${P.w[1].toFixed(1)}" x2="${d.cab[0]}" y2="${d.cab[1]}"/>`;
 if(d.cab2&&P.w2)o+=`<line class="cb" x1="${P.w2[0].toFixed(1)}" y1="${P.w2[1].toFixed(1)}" x2="${d.cab2[0]}" y2="${d.cab2[1]}"/>`;
 o+=ln(back,P.p,P.k2)+ln(back,P.k2,P.f2)+ln(back,P.s,P.e2)+ln(back,P.e2,P.w2);
 o+=P.c?`<path class="b" d="M${P.s[0]} ${P.s[1]} Q${P.c[0].toFixed(1)} ${P.c[1].toFixed(1)} ${P.p[0]} ${P.p[1]}"/>`:ln("b",P.s,P.p);
 o+=ln("b",P.p,P.k)+ln("b",P.k,P.f)+ln("b",P.s,P.e)+ln("b",P.e,P.w);
 o+=`<line class="b" x1="${P.s[0].toFixed(1)}" y1="${P.s[1].toFixed(1)}" x2="${(P.s[0]+(P.h[0]-P.s[0])*.4).toFixed(1)}" y2="${(P.s[1]+(P.h[1]-P.s[1])*.4).toFixed(1)}"/><circle class="hd" cx="${P.h[0].toFixed(1)}" cy="${P.h[1].toFixed(1)}" r="9"/>`;
 if(d.db){o+=dbl(P.w);if(d.front)o+=dbl(P.w2)}
 if(d.bar)o+=dot(P.w,11);
 if(d.stick&&P.w2)o+=`<line class="eq" x1="${(P.w[0]-8).toFixed(1)}" y1="${P.w[1].toFixed(1)}" x2="${(P.w2[0]+8).toFixed(1)}" y2="${P.w2[1].toFixed(1)}"/>`;
 if(d.cab||d.hd){o+=dot(P.w,4.5);if(d.front&&P.w2)o+=dot(P.w2,4.5)}
 if(d.pad)o+=dot([P.f[0],P.f[1]-2],6);
 if(d.plate)o+=`<line class="eq" x1="${(P.f[0]-14).toFixed(1)}" y1="${(P.f[1]-14).toFixed(1)}" x2="${(P.f[0]+14).toFixed(1)}" y2="${(P.f[1]+14).toFixed(1)}"/>`;
 svg.innerHTML=o;
}
const RM=matchMedia("(prefers-reduced-motion: reduce)").matches;
const openFigs=new Set();let raf=0;
function loop(ts){const t=RM?1:(1-Math.cos(ts/1000*Math.PI*2/3.2))/2;
 openFigs.forEach(f=>{if(!f.isConnected){openFigs.delete(f);return}draw(f,f.dataset.a,t)});
 raf=openFigs.size&&!RM?requestAnimationFrame(loop):0}
const kick=()=>{if(!raf)raf=requestAnimationFrame(loop)};

/* ---------- Video ---------- */
const ytSearch=q=>"https://www.youtube.com/results?search_query="+encodeURIComponent(q)+"&sp=EgIYAQ%253D%253D";
function mediaHTML(id){
 const e=EX[id];
 return (e.a?`<svg viewBox="0 0 200 160" role="img" aria-label="Animation ${esc(e.n)}" data-a="${e.a}"></svg>`:`<p class="cap">Keine Animation für diese Übung.</p>`)
  +`<div class="cap"><a href="${ytSearch(e.yt)}" target="_blank" rel="noopener">Echtes Video auf YouTube suchen</a></div>`;
}
function toggleMedia(box,id){
 if(box.innerHTML){box.innerHTML="";box.hidden=true;return}
 box.hidden=false;box.innerHTML=mediaHTML(id);const s=box.querySelector("svg[data-a]");if(s){draw(s,s.dataset.a,RM?1:0);openFigs.add(s);kick()}
}
/* ---------- Timer ---------- */
let tEnd=0,tIv=null;
function tick(){const el=document.getElementById("tv");const r=Math.max(0,Math.ceil((tEnd-Date.now())/1000));
 if(el){el.textContent=Math.floor(r/60)+":"+pad(r%60);el.classList.toggle("run",r>0)}
 if(r<=0){clearInterval(tIv);tIv=null;if(tEnd){tEnd=0;try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(e){}}}}
function startT(s){tEnd=Date.now()+s*1000;clearInterval(tIv);tIv=setInterval(tick,250);tick()}
function stopT(){tEnd=0;clearInterval(tIv);tIv=null;tick()}
let wl=null;async function wake(){try{if("wakeLock" in navigator&&!wl){wl=await navigator.wakeLock.request("screen");wl.addEventListener("release",()=>wl=null)}}catch(e){}}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"){autoCheck();if(S.draft)wake()}tick()});

/* ---------- Training starten / beenden ---------- */
function startWorkout(L){
 const ph=phaseNo(),d=(S.preview&&S.preview.L===L&&S.preview.ph===ph&&S.preview.T===(S.time||60))?S.preview:gen(L,ph);
 S.draft={w:L,ph,t0:Date.now(),T:d.T,est:d.est,
  mob:d.mob.map(id=>({id,txt:EX[id].m==="cardio"&&d.T<=45?"4 Min":EX[id].d,done:false})),
  k:d.k.map(x=>{const sg=suggest(x.id,x.s,x.r1,x.r2);return Object.assign({},x,{sets:Array.from({length:x.s},()=>({kg:sg.kg,r:"",done:false}))})}),
  cool:d.cool.map(id=>({id,txt:EX[id].d,done:false}))};
 S.preview=null;save();wake();go("work");
 if(S.watch)setTimeout(()=>{location.href="shortcuts://run-shortcut?name="+encodeURIComponent(S.watchName||"Gym Watch")},300);
}
function finishWorkout(opt){
 opt=opt||{};const d=S.draft,items=d.k.map(x=>({ex:x.id,sets:x.sets.filter(s=>s.done).map(s=>({kg:num(s.kg)||0,r:num(s.r)||0}))})).filter(x=>x.sets.length);
 if(!items.length&&!confirmEmpty)return;
 const vol=items.reduce((a,x)=>a+x.sets.reduce((b,s)=>b+(EX[x.ex].t?0:s.kg*s.r),0),0);
 const st=new Date(d.t0),mins=opt.min!=null?opt.min:Math.max(1,Math.round(((opt.end||Date.now())-d.t0)/60000));
 S.sessions.push({id:Date.now(),date:st.getFullYear()+"-"+pad(st.getMonth()+1)+"-"+pad(st.getDate()),w:d.w,ph:d.ph,min:mins,auto:!!opt.auto,items,mob:d.mob.concat(d.cool).filter(m=>m.done).length,est:d.est||0,T:d.T||0,mobIds:d.mob.concat(d.cool).filter(m=>m.done).map(m=>m.id),vol:Math.round(vol)});
 S.sessions.sort((p,q)=>p.date<q.date?-1:p.date>q.date?1:p.id-q.id);const order=["A","B","C"];if(d.w!=="Q")S.next=order[(order.indexOf(d.w)+1)%3];S.draft=null;S.preview=null;save();stopT();
 try{wl&&wl.release()}catch(e){}
 const wc=weekCount();modal(`${opt.auto?`<p class="mut sm" style="margin:0 0 6px">${esc(opt.auto)}</p>`:""}<h3>Stark, ${esc(dn(d.w))} erledigt! 💪</h3><p>${items.length} Übungen · ${items.reduce((a,x)=>a+x.sets.length,0)} Sätze · ${S.sessions[S.sessions.length-1].min} Min${vol?` · ${Math.round(vol).toLocaleString("de-DE")} kg bewegt`:""}</p>
 <p>${wc>=3?"Wochenziel geschafft – 3 von 3. Genau so.":`Diese Woche: ${wc} von 3. Nächstes Mal: Training ${S.next}.`}</p><button class="btn w" data-d="x">Weiter</button>`);
 dlg.onclick=ev=>{if(ev.target.closest("[data-d]")||ev.target===dlg)closeModal()};go("home");
}
const confirmEmpty=true;
const IDLE=45*60000;
function touch(){if(S.draft)S.draft.last=Date.now()}
function allDone(){const d=S.draft;return d&&d.k.every(x=>x.sets.every(s=>s.done))&&d.cool.every(m=>m.done)}
function autoCheck(){
 const d=S.draft;if(!d)return;const now=Date.now(),any=d.k.some(x=>x.sets.some(s=>s.done));
 if(d.last&&now-d.last>IDLE){if(any)finishWorkout({end:d.last+60000,auto:"Automatisch beendet – du warst länger als 45 Min inaktiv. Gezählt bis zu deiner letzten Eingabe."});else{S.draft=null;save();render()}return}
 if(!d.last&&now-d.t0>3*3600000){
  modal(`<h3>Training noch offen</h3><p class="sm">Dein ${esc(dn(d.w))} vom ${new Date(d.t0).toLocaleString("de-DE",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})} wurde nicht beendet. Wie lange hast du ungefähr trainiert?</p><div class="row"><input class="n" id="amin" inputmode="numeric" value="${d.est||60}" style="flex:1"><span>Min</span></div><div class="row" style="margin-top:12px"><button class="btn g" data-d="drop">Verwerfen</button><span class="sp"></span><button class="btn" data-d="ok">Speichern</button></div>`);
  dlg.onclick=ev=>{const b=ev.target.closest("[data-d]");if(!b)return;closeModal();if(b.dataset.d==="drop"){S.draft=null;save();go("home");return}
   finishWorkout({min:Math.max(1,num(document.getElementById("amin").value)||d.est||60)})};
 }
}


/* ---------- Views ---------- */
function vHome(){
 const ph=phaseNo(),pi=phaseInfo(ph),wc=weekCount(),lb=lastBody();
 const pv=S.draft?null:preview(),D=DAYS[S.next];
 const wk=["A","B","C"].map(L=>`<button data-act="pick" data-l="${L}" class="${S.next===L?"nx":""}">${DAYS[L].n}<small>${esc(DAYS[L].f)}</small></button>`).join("");
 const hh=new Date().getHours(),greet=hh<11?"Guten Morgen":hh<18?"Hallo":"Guten Abend";
 return `<div class="wrap"><div class="top-h"><div><p class="mut sm" style="margin:0">${greet}, Alex</p><h1>Training</h1></div><span class="pill">Woche ${week()} · Phase ${ph}</span></div>
 <div class="wkcard">${ring(wc,3)}<div><h1>${wc>=3?"Woche geschafft! 🔥":wc===0?"Neue Woche, los geht's":`Noch ${3-wc} ${3-wc===1?"Training":"Trainings"}`}</h1><p>${wc>=3?"3 von 3 – stark. Alles darüber ist Bonus.":"Ziel: 3 Trainings pro Woche"}${streak()?` · ${streak()} ${streak()===1?"Woche":"Wochen"} in Folge`:""}</p></div></div>
 ${S.draft?`<div class="card" style="box-shadow:inset 0 0 0 2px var(--red),var(--sh)"><div class="nx-h"><div><p class="mut sm" style="margin:0">Läuft gerade</p><h3 style="font-size:24px;margin-top:2px">${esc(dn(S.draft.w))}</h3></div><span class="estb">seit ${new Date(S.draft.t0).toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"})}</span></div><div class="row" style="margin-top:14px"><button class="btn g" data-act="finish">Beenden</button><button class="btn sp" data-act="resume">Weitermachen</button></div></div>`:
 `<h2>Wie viel Zeit hast du?</h2><div class="tchips">${TIME.opts.map(t=>`<button data-act="time" data-t="${t}" class="${(S.time||60)===t?"on":""}" aria-pressed="${(S.time||60)===t}">${t} Min</button>`).join("")}</div>
 <div class="card"><div class="nx-h"><div><p class="mut sm" style="margin:0">Als Nächstes</p><h3 style="font-size:26px;margin-top:2px">${D.n}</h3><p class="mut sm" style="margin:2px 0 0">${esc(D.f)}</p></div><span class="estb">≈ ${pv.est} Min</span></div>
 <p class="mobl"><b>Aufwärmen</b> ${pv.mob.map(id=>esc(EX[id].n)).join(" · ")}</p>
 <ul class="exl">${pv.k.map(x=>`<li><span class="nmx">${esc(EX[x.id].n)}<br><span class="eqp">${EQN[EX[x.id].eq]||""}</span></span><span class="sx">${x.s}×${x.r1}–${x.r2}${EX[x.id].t?" s":""}</span></li>`).join("")}</ul>
 <p class="mobl" style="margin-bottom:14px"><b>Cooldown</b> ${pv.cool.map(id=>esc(EX[id].n)).join(" · ")}</p>
 <div class="row"><button class="btn g" data-act="reroll" aria-label="Andere Übungen würfeln">🎲 Würfeln</button><button class="btn sp" data-act="start" data-l="${S.next}">Training starten</button></div></div>
 <p class="mut sm" style="margin:16px 0 6px">Anderes Training wählen</p><div class="wk">${wk}</div>`}
 <h2>Stand</h2>
 <div class="stats"><div><b>${S.sessions.length}</b><span>Trainings gesamt</span></div><div><b>${streak()}</b><span>Wochen in Folge mit 3×</span></div>
 <div><b>${lb?fk(lb.kg):"–"}</b><span>${lb?(lb.kg>S.goal?`noch ${fk(lb.kg-S.goal)} kg bis ${S.goal}`:"Ziel erreicht!"):"kg – noch nicht erfasst"}</span></div></div>
 <div class="card"><h3>Gewicht eintragen</h3><div class="row" style="margin-top:8px"><input class="n" id="qkg" inputmode="decimal" placeholder="${lb?fk(lb.kg):"113,5"}" style="flex:1"><button class="btn" data-act="qkg">Speichern</button></div><p class="mut sm" style="margin:8px 0 0">Am besten morgens nüchtern, 1–2× pro Woche.</p></div>
 <div class="card"><h3>${esc(pi.n)}</h3><p class="mut sm" style="margin:6px 0 0">${esc(pi.d)}</p></div>
 </div>`;
}
function exCard(x,i){
 const e=EX[x.id],tm=!!e.t,fin=x.sets.every(s=>s.done);const sg=suggest(x.id,x.s,x.r1,x.r2);const lt=lastTxt(x.id);
 return `<div class="ex ${fin?"fin":""}" data-i="${i}"><div class="top"><span class="nm">${x.lab?`<span class="pill" style="background:var(--red);color:#fff">${esc(x.lab)}</span>`:""}${esc(e.n)}</span><span class="rx">${x.sets.length}×${x.r1}–${x.r2}${tm?" s":""}</span></div>
 <div class="meta"><span class="eqp">${EQN[e.eq]||""}</span><span class="eqp">${x.rest} s Pause</span></div><p class="tip">${esc(e.tip)}</p>${lt?`<div class="last">${esc(lt)}<br>${sg.msg}</div>`:`<div class="last">${sg.msg}</div>`}
 <div class="sets"><span></span><span class="h">${tm?"Zusatz kg":"kg"}</span><span class="h">${tm?"Sekunden":"Wdh."}</span><span></span>
 ${x.sets.map((s,j)=>`<span class="no">${j+1}</span><input class="n" inputmode="decimal" data-f="kg" data-j="${j}" value="${esc(s.kg)}" placeholder="–"><input class="n" inputmode="numeric" data-f="r" data-j="${j}" value="${esc(s.r)}" placeholder="${x.r2}"><button class="chk ${s.done?"on":""}" data-act="set" data-j="${j}" aria-pressed="${s.done}" aria-label="Satz ${j+1} erledigt">✓</button>`).join("")}</div>
 <div class="tools"><button data-act="media" data-id="${x.id}">▶ Animation</button><button data-act="swap">⇄ Tauschen</button><button data-act="addset">+ Satz</button>${x.sets.length>1?`<button data-act="rmset">− Satz</button>`:""}</div>
 <div class="fig2" hidden></div></div>`;
}
function mobCard(m,sec,i){const e=EX[m.id];
 return `<div class="ex ${m.done?"fin":""}" data-sec="${sec}" data-i="${i}"><div class="mob"><button class="chk ${m.done?"on":""}" data-act="mob" aria-pressed="${m.done}" aria-label="${esc(e.n)} erledigt">✓</button>
 <div class="sp"><div class="top"><span class="nm">${esc(e.n)}</span><span class="rx">${esc(m.txt)}</span></div><p class="tip" style="margin-bottom:0">${esc(e.tip)}</p></div></div>
 <div class="tools"><button data-act="media" data-id="${m.id}">▶ Animation</button></div><div class="fig2" hidden></div></div>`}
function vWork(){
 const d=S.draft;if(!d)return vHome();const pd2={n:dn(d.w)};
 const done=d.k.reduce((a,x)=>a+x.sets.filter(s=>s.done).length,0),all=d.k.reduce((a,x)=>a+x.sets.length,0);
 return `<div class="timer"><div class="wrap"><span class="tv" id="tv">0:00</span><span class="sp"></span><button data-act="t" data-s="60">60 s</button><button data-act="t" data-s="90">90 s</button><button data-act="t" data-s="120">2 min</button><button class="g" data-act="tstop" aria-label="Timer stoppen">■</button></div><div class="pbar"><i id="pbar" style="width:${all?Math.round(done/all*100):0}%"></i></div></div>
 <div class="wrap"><section class="hero" style="padding-top:16px"><p class="mut sm" style="margin:0">${esc(phaseInfo(d.ph).n)}</p><h1>${esc(pd2.n)}</h1>${d.est?`<p class="mut sm" style="margin:4px 0 0">Geplant ca. ${d.est} Min · fertig gegen ${new Date(d.t0+d.est*60000).toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"})}</p>`:""}<p class="mut sm" style="margin:4px 0 0">${done} von ${all} Kraftsätzen erledigt</p></section>
 <div class="sec"><h2>Aufwärmen</h2><span class="mut sm">locker</span></div>${d.mob.map((m,i)=>mobCard(m,"mob",i)).join("")}
 <div class="sec"><h2>Kraft</h2><span class="mut sm">Pause startet beim Abhaken</span></div>${d.k.map(exCard).join("")}
 <div class="sec"><h2>Cooldown</h2><span class="mut sm">dehnen</span></div>${d.cool.map((m,i)=>mobCard(m,"cool",i)).join("")}
 <div style="margin:28px 0"><button class="btn w" data-act="finish">Training beenden</button><button class="btn g w" style="margin-top:10px" data-act="cancel">Training verwerfen</button></div></div>`;
}
let histEx="";
function vHist(){
 const ids=[...new Set(S.sessions.flatMap(s=>s.items.map(i=>i.ex)))].filter(id=>EX[id]);
 if(!histEx||!ids.includes(histEx))histEx=ids[0]||"";
 let ex="";if(histEx){const pts=[],rows=[];S.sessions.forEach(s=>{const it=s.items.find(i=>i.ex===histEx);if(!it)return;const top=Math.max(...it.sets.map(x=>EX[histEx].t?x.r:x.kg));pts.push([pd(s.date).getTime(),top]);rows.push(`<li><span>${fmtD(s.date)}</span><span class="r">${it.sets.map(x=>(x.kg?fk(x.kg)+"×":"")+x.r).join(" · ")}</span></li>`)});
  ex=`<select id="hsel" aria-label="Übung wählen">${ids.map(id=>`<option value="${id}" ${id===histEx?"selected":""}>${esc(EX[id].n)}</option>`).join("")}</select><p class="mut sm" style="margin:8px 0 0">${EX[histEx].t?"Längste Zeit (s)":"Höchstes Gewicht (kg)"} pro Training</p>${chart(pts,{label:"Übungsverlauf"})}<ul class="lst">${rows.reverse().slice(0,10).join("")}</ul>`}
 const list=S.sessions.slice().reverse().map(s=>`<li><div><b>${esc(dn(s.w))}</b><div class="mut sm">${fmtD(s.date)} · ${s.min} Min · ${s.items.length} Übungen${s.vol?` · ${s.vol.toLocaleString("de-DE")} kg`:""}</div></div><span class="r"><button class="x" data-act="editsess" data-id="${s.id}" aria-label="Training bearbeiten">✎</button><button class="x" data-act="delsess" data-id="${s.id}" aria-label="Training löschen">×</button></span></li>`).join("");
 return `<div class="wrap"><section class="hero"><h1>Verlauf</h1></section>
 ${S.sessions.length?`<div class="card"><h3>Fortschritt pro Übung</h3><div style="margin-top:8px">${ex}</div></div><div class="card"><h3>Alle Trainings</h3><ul class="lst">${list}</ul></div>`:`<div class="card"><p>Noch keine Trainings gespeichert. Nach dem ersten Training siehst du hier deinen Fortschritt.</p></div>`}</div>`;
}
function vBody(){
 const b=S.body,lb=lastBody(),first=b[0];let proj="";
 if(b.length>=2){const cut=pd(lb.d).getTime()-28*DAY;const ref=b.find(x=>pd(x.d).getTime()>=cut)||first;const wks=(pd(lb.d)-pd(ref.d))/DAY/7;
  if(wks>=1){const rate=(ref.kg-lb.kg)/wks;proj=rate>0.05?`Tempo zuletzt: <b>${fk(rate.toFixed(2))} kg/Woche</b>.`+(lb.kg>S.goal?` So wärst du ca. am <b>${new Date(pd(lb.d).getTime()+(lb.kg-S.goal)/rate*7*DAY).toLocaleDateString("de-DE",{day:"numeric",month:"long",year:"numeric"})}</b> bei ${S.goal} kg.`:""):`Zuletzt kein Abwärtstrend. Gut sind etwa 0,5 kg pro Woche.`}}
 return `<div class="wrap"><section class="hero"><h1>Körpergewicht</h1><p class="mut" style="margin:6px 0 0">Ziel: ${S.goal} kg${lb?` · aktuell ${fk(lb.kg)} kg${first&&first!==lb?` · seit Start ${lb.kg<=first.kg?"−":"+"}${fk(Math.abs(first.kg-lb.kg))} kg`:""}`:""}</p></section>
 <div class="card"><div class="row"><input class="n" id="bkg" inputmode="decimal" placeholder="kg" style="flex:1"><input class="t" id="bd" type="date" value="${today()}" style="flex:1.3"><button class="btn" data-act="bsave">Speichern</button></div></div>
 <div class="card">${chart(b.map(x=>[pd(x.d).getTime(),x.kg]),{goal:S.goal,label:"Gewichtsverlauf"})}${proj?`<p class="sm" style="margin:10px 0 0">${proj}</p>`:""}</div>
 ${b.length?`<div class="card"><ul class="lst">${b.slice().reverse().map(x=>`<li><span>${fmtD(x.d)}</span><span class="r">${fk(x.kg)} kg</span><button class="x" data-act="bdel" data-d="${x.d}" aria-label="Eintrag löschen">×</button></li>`).join("")}</ul></div>`:""}</div>`;
}
function vSet(){
 const ph=phaseNo();
 const struct=["A","B","C"].map(L=>`<div class="card"><h3>${DAYS[L].n}</h3><p class="mut sm" style="margin:2px 0 8px">${esc(DAYS[L].f)}</p><ul class="lst sm">${DAYS[L].k.map(k=>`<li><span>${esc(SLOTS[k[0]])}</span><span class="r mut">${k[1]}×${k[2]}–${k[3]}</span></li>`).join("")}</ul></div>`).join("");
 const exRow=id=>{const e=EX[id],on=e.m?true:e.p.includes(ph);return `<div class="ex" data-db="${id}" style="${on?"":"opacity:.55"}"><div class="top"><span class="nm" style="font-size:15px">${esc(e.n)}</span><span class="mut sm">${e.m?esc(e.d):e.p.map(x=>"P"+x).join(" ")}</span></div><div class="tools" style="margin-top:6px"><button data-act="media" data-id="${id}">▶ Animation</button></div><div class="fig2" hidden></div></div>`};
 const grp=Object.keys(SLOTS).map(sl=>`<details><summary class="cond" style="font-size:19px;padding:10px 0;cursor:pointer">${esc(SLOTS[sl])} <span class="mut sm">(${eligible(sl,ph).length} aktiv)</span></summary>${Object.keys(EX).filter(id=>EX[id].sl===sl).map(exRow).join("")}</details>`).join("")
  +[["cardio","Cardio zum Aufwärmen"],["warm","Mobility – Aufwärmen"],["cool","Mobility – Dehnen"]].map(([m,t])=>`<details><summary class="cond" style="font-size:19px;padding:10px 0;cursor:pointer">${t} <span class="mut sm">(${mobPool(m).length})</span></summary>${mobPool(m).map(exRow).join("")}</details>`).join("");
 return `<div class="wrap"><section class="hero"><h1>Plan & Einstellungen</h1></section>
 <div class="card"><h3>Einstellungen</h3>
 <label class="sm mut" for="sstart">Startdatum (Woche 1)</label><input class="t" type="date" id="sstart" value="${S.start}">
 <label class="sm mut" for="sph" style="display:block;margin-top:10px">Phase</label><select id="sph"><option value="0" ${!S.phase?"selected":""}>Automatisch nach Woche (jetzt Woche ${week()})</option>${PHASES.map((p,i)=>`<option value="${i+1}" ${S.phase===i+1?"selected":""}>${esc(p.n)}</option>`).join("")}</select>
 <label class="sm mut" for="sgoal" style="display:block;margin-top:10px">Zielgewicht kg</label><input class="t" id="sgoal" inputmode="decimal" value="${fk(S.goal)}">
 <button class="btn w" style="margin-top:12px" data-act="ssave">Speichern</button></div>
 <div class="card"><h3>Apple Watch</h3><p class="sm" style="margin:6px 0 10px">Startet beim Trainingsstart über einen Kurzbefehl automatisch „Krafttraining“ auf deiner Watch. So zählen Herzfrequenz, Kalorien und Ringe. Einrichtung: Kurzbefehle-App → + → Aktion „Training starten“ → Training „Traditionelles Krafttraining“ → Kurzbefehl so benennen wie unten.</p>
 <label class="row" style="gap:10px;margin-bottom:10px"><input type="checkbox" id="won" ${S.watch?"checked":""} style="width:24px;height:24px;accent-color:var(--red)"><span>Beim Start Watch-Training öffnen</span></label>
 <label class="sm mut" for="wname">Name des Kurzbefehls</label><input class="t" id="wname" value="${esc(S.watchName||"Gym Watch")}"><button class="btn g w" style="margin-top:10px" data-act="wsave">Speichern</button></div>
 <div class="card"><h3>Zeitplanung</h3><p class="sm" style="margin:6px 0 0">Die App rechnet pro Übung Umbauen und Einstellen (Maschine 1,5 Min, Kurzhantel 2, Langhantel 3), ca. 45 s pro Satz plus Pause. Darauf kommt ein Puffer für Warten und Eintragen. Diesen Puffer lernt sie aus deinen echten Trainingszeiten: aktuell <b>×${fk(Math.round(factor()*100)/100)}</b>${S.sessions.filter(s=>s.est).length<2?" (Startwert, wird nach 2 Trainings angepasst)":""}. Passt die Zeit nicht, kürzt sie zuerst Sätze, dann die unwichtigsten Übungen. Brust und Rücken bleiben immer drin.</p></div>
 <h2>So entstehen deine Trainings</h2><p class="sm" style="margin:0">Jedes Training hat feste Bausteine (z. B. „Brust – Drücken“). Für jeden Baustein wählt die App aus der Datenbank die Übung, die du am längsten nicht gemacht hast. So wechseln die Übungen ständig, kommen aber regelmäßig wieder, damit du dich steigern kannst. Mit 🎲 würfelst du vor dem Start neu, mit ⇄ tauschst du im Training einzelne Übungen.</p>${struct}
 <h2>Übungsdatenbank</h2><p class="mut sm" style="margin:0 0 6px">${Object.keys(EX).length} Übungen. P1–P3 = Phasen, in denen die Übung vorkommt. Ausgegraut = in deiner aktuellen Phase nicht dabei.</p>${grp}
 <div class="card"><h3>So steigerst du</h3><p class="sm" style="margin:6px 0 0">Doppelte Progression: Erst die Wiederholungen bis zum oberen Wert steigern. Schaffst du in allen Sätzen den oberen Wert, schlägt die App beim nächsten Mal mehr Gewicht vor.</p></div>
 <div class="card"><h3>Datensicherung</h3><p class="mut sm" style="margin:6px 0 10px">Deine Daten liegen nur auf diesem Gerät. Mach ab und zu ein Backup (z. B. in iCloud Drive speichern).</p>
 <div class="row"><button class="btn" data-act="exp">Backup erstellen</button><label class="btn g" style="display:inline-flex;align-items:center">Backup laden<input type="file" id="imp" accept="application/json,.json" hidden></label></div></div>
 <div class="card"><h3>Als App installieren</h3><p class="sm" style="margin:6px 0 0">iPhone: In Safari Teilen-Symbol → „Zum Home-Bildschirm“. PC: In Edge „…“ → Apps → „Diese Website als App installieren“.</p></div>
 <button class="btn g w" style="margin:10px 0 10px" data-act="upd">Nach Update suchen</button>
 <button class="btn g w" style="margin:0 0 10px" data-act="wipe">Alle Daten löschen</button><p class="mut sm" style="text-align:center;margin:6px 0 30px">Version ${VERSION}</p></div>`;
}
function render(){
 openFigs.clear();
 V.innerHTML=tab==="work"?vWork():tab==="hist"?vHist():tab==="body"?vBody():tab==="set"?vSet():vHome();
 setTabs();if(tab==="work")tick();
}

/* ---------- Eingaben im Training ---------- */
V.addEventListener("input",e=>{
 const inp=e.target;if(inp.id==="hsel"){histEx=inp.value;render();return}
 if(!S.draft||!inp.dataset.f)return;const c=inp.closest(".ex");const x=S.draft.k[+c.dataset.i];x.sets[+inp.dataset.j][inp.dataset.f]=inp.value;save();
});
V.addEventListener("change",e=>{if(e.target.id==="hsel"){histEx=e.target.value;render()}
 if(e.target.id==="imp"){const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const d=JSON.parse(r.result);if(!d||!Array.isArray(d.sessions))throw 0;S=Object.assign(S,d);save();render();toast("Backup geladen")}catch(err){toast("Datei ist kein gültiges Backup")}};r.readAsText(f)}});
V.addEventListener("click",e=>{
 const b=e.target.closest("[data-act]");if(!b)return;const a=b.dataset.act,c=b.closest(".ex");
 if(a==="start"){if(S.draft){toast("Es läuft schon ein Training");go("work");return}startWorkout(b.dataset.l);return}
 if(a==="resume"){go("work");return}
 if(a==="time"){S.time=+b.dataset.t;S.preview=null;save();render();return}
 if(a==="pick"){S.next=b.dataset.l;S.preview=null;save();render();return}
 if(a==="reroll"){const p=preview();const av=new Set([...p.k.map(x=>x.id),...p.mob,...p.cool]);S.preview=gen(S.next,phaseNo(),av,S.time||60);save();render();toast("Neue Übungen gewürfelt");return}
 if(a==="t"){startT(+b.dataset.s);return}
 if(a==="tstop"){stopT();return}
 if(a==="media"){toggleMedia(c.querySelector(".fig2"),b.dataset.id);return}
 if(a==="mob"){const m=S.draft[c.dataset.sec][+c.dataset.i];m.done=!m.done;touch();save();if(allDone()){finishWorkout({auto:"Alle Übungen erledigt – Training automatisch gespeichert."});return}b.classList.toggle("on",m.done);c.classList.toggle("fin",m.done);b.setAttribute("aria-pressed",m.done);return}
 if(a==="set"){const x=S.draft.k[+c.dataset.i],j=+b.dataset.j,s=x.sets[j];s.done=!s.done;touch();
  if(s.done){if(s.r===""){s.r=String(x.r2);c.querySelector(`input[data-f=r][data-j="${j}"]`).value=s.r}if(s.kg===""&&j>0&&x.sets[j-1].kg!==""){s.kg=x.sets[j-1].kg;c.querySelector(`input[data-f=kg][data-j="${j}"]`).value=s.kg}
   if(j<x.sets.length-1&&x.sets[j+1].kg===""&&s.kg!==""){x.sets[j+1].kg=s.kg;c.querySelector(`input[data-f=kg][data-j="${j+1}"]`).value=s.kg}
   startT(x.rest)}
  save();if(s.done&&allDone()){finishWorkout({auto:"Alle Übungen erledigt – Training automatisch gespeichert."});return}b.classList.toggle("on",s.done);b.setAttribute("aria-pressed",s.done);c.classList.toggle("fin",x.sets.every(z=>z.done));
  const done=S.draft.k.reduce((q,y)=>q+y.sets.filter(z=>z.done).length,0),all=S.draft.k.reduce((q,y)=>q+y.sets.length,0);const p=V.querySelector(".hero .mut.sm:last-child");if(p)p.textContent=`${done} von ${all} Kraftsätzen erledigt`;const pb=document.getElementById("pbar");if(pb)pb.style.width=Math.round(done/all*100)+"%";return}
 if(a==="addset"){const x=S.draft.k[+c.dataset.i];const l=x.sets[x.sets.length-1];x.sets.push({kg:l?l.kg:"",r:"",done:false});save();rerenderCard(c);return}
 if(a==="rmset"){const x=S.draft.k[+c.dataset.i];x.sets.pop();save();rerenderCard(c);return}
 if(a==="swap"){swapDialog(+c.dataset.i);return}
 if(a==="finish"){const n=S.draft.k.reduce((q,y)=>q+y.sets.filter(z=>z.done).length,0);
  if(!n){modal(`<h3>Noch kein Satz abgehakt</h3><p>Trotzdem beenden? Es wird dann nichts gespeichert.</p><div class="row"><button class="btn g" data-d="no">Zurück</button><span class="sp"></span><button class="btn" data-d="yes">Verwerfen</button></div>`);
   dlg.onclick=ev=>{const d=ev.target.closest("[data-d]");if(ev.target===dlg||(d&&d.dataset.d==="no")){closeModal();return}if(d){S.draft=null;save();stopT();closeModal();go("home")}};return}
  const d0=S.draft,end=(d0.last&&Date.now()-d0.last>10*60000)?d0.last+60000:Date.now(),m0=Math.max(1,Math.round((end-d0.t0)/60000));
  modal(`<h3>Training beenden</h3><p class="mut sm" style="margin:0 0 12px">Stimmt die Dauer? Falls du später auf Beenden tippst, hier korrigieren.</p><label class="sm mut" for="fmin">Dauer in Minuten</label><input class="n" id="fmin" inputmode="numeric" value="${m0}"><div class="row" style="margin-top:14px"><button class="btn g" data-d="no">Zurück</button><span class="sp"></span><button class="btn" data-d="ok">Speichern</button></div>`);
  dlg.onclick=ev=>{const b2=ev.target.closest("[data-d]");if(!b2)return;if(b2.dataset.d==="no"){closeModal();return}const m=num(document.getElementById("fmin").value);if(!m||m<1||m>400){toast("Bitte gültige Minuten eingeben");return}closeModal();finishWorkout({min:Math.round(m)})};return}
 if(a==="cancel"){modal(`<h3>Training verwerfen?</h3><p>Alle Eingaben dieses Trainings gehen verloren.</p><div class="row"><button class="btn g" data-d="no">Behalten</button><span class="sp"></span><button class="btn" data-d="yes">Verwerfen</button></div>`);
  dlg.onclick=ev=>{const d=ev.target.closest("[data-d]");if(ev.target===dlg||(d&&d.dataset.d==="no")){closeModal();return}if(d){S.draft=null;save();stopT();closeModal();go("home")}};return}
 if(a==="qkg"||a==="bsave"){const v=num(document.getElementById(a==="qkg"?"qkg":"bkg").value);const dt=a==="bsave"?document.getElementById("bd").value||today():today();
  if(!v||v<30||v>300){toast("Bitte ein gültiges Gewicht eingeben");return}
  S.body=S.body.filter(x=>x.d!==dt);S.body.push({d:dt,kg:v});S.body.sort((p,q)=>p.d<q.d?-1:1);save();render();toast("Gewicht gespeichert");return}
 if(a==="bdel"){S.body=S.body.filter(x=>x.d!==b.dataset.d);save();render();return}
 if(a==="editsess"){const s=S.sessions.find(x=>x.id===+b.dataset.id);if(!s)return;
  modal(`<h3>Training bearbeiten</h3><label class="sm mut" for="emin">Dauer in Minuten</label><input class="n" id="emin" inputmode="numeric" value="${s.min}"><label class="sm mut" for="edate" style="display:block;margin-top:10px">Datum</label><input class="t" type="date" id="edate" value="${s.date}"><div class="row" style="margin-top:12px"><button class="btn g" data-d="no">Abbrechen</button><span class="sp"></span><button class="btn" data-d="ok">Speichern</button></div>`);
  dlg.onclick=ev=>{const d=ev.target.closest("[data-d]");if(ev.target===dlg||(d&&d.dataset.d==="no")){closeModal();return}if(!d)return;
   const m=num(document.getElementById("emin").value);if(!m||m<1||m>400){toast("Bitte gültige Minuten eingeben");return}
   s.min=Math.round(m);s.auto=false;const dt=document.getElementById("edate").value;if(dt)s.date=dt;S.sessions.sort((p,q)=>p.date<q.date?-1:p.date>q.date?1:p.id-q.id);save();closeModal();render();toast("Training gespeichert")};return}
 if(a==="delsess"){const id=+b.dataset.id;modal(`<h3>Training löschen?</h3><div class="row"><button class="btn g" data-d="no">Abbrechen</button><span class="sp"></span><button class="btn" data-d="yes">Löschen</button></div>`);
  dlg.onclick=ev=>{const d=ev.target.closest("[data-d]");if(ev.target===dlg||(d&&d.dataset.d==="no")){closeModal();return}if(d){S.sessions=S.sessions.filter(s=>s.id!==id);save();closeModal();render()}};return}
 if(a==="ssave"){const st=document.getElementById("sstart").value;if(st)S.start=st;S.phase=+document.getElementById("sph").value;const g=num(document.getElementById("sgoal").value);if(g)S.goal=g;save();render();toast("Gespeichert");return}
 if(a==="exp"){exportData();return}
 if(a==="wsave"){S.watch=document.getElementById("won").checked;S.watchName=document.getElementById("wname").value.trim()||"Gym Watch";save();toast("Gespeichert");return}
 if(a==="upd"){(async()=>{try{const r=await navigator.serviceWorker?.getRegistration();if(r)await r.update();const ks=await caches.keys();await Promise.all(ks.map(k=>caches.delete(k)))}catch(e){}location.reload()})();return}
 if(a==="wipe"){modal(`<h3>Wirklich alles löschen?</h3><p>Trainings, Gewicht und Einstellungen werden gelöscht. Mach vorher ein Backup.</p><div class="row"><button class="btn g" data-d="no">Abbrechen</button><span class="sp"></span><button class="btn" data-d="yes">Alles löschen</button></div>`);
  dlg.onclick=ev=>{const d=ev.target.closest("[data-d]");if(ev.target===dlg||(d&&d.dataset.d==="no")){closeModal();return}if(d){try{localStorage.removeItem(KEY)}catch(err){}load();closeModal();go("home")}};return}
});
function rerenderCard(c){const i=+c.dataset.i;const t=document.createElement("div");t.innerHTML=exCard(S.draft.k[i],i);c.replaceWith(t.firstElementChild)}
function swapDialog(i){
 const x=S.draft.k[i];x.sl=x.sl||EX[x.id].sl;const inUse=new Set(S.draft.k.map(y=>y.id)),alts=eligible(x.sl,S.draft.ph).filter(id=>!inUse.has(id));
 modal(`<h3>Übung tauschen</h3><p class="mut sm">${esc(SLOTS[x.sl])}: Gerät belegt oder keine Lust? Wähle eine Alternative.</p>
 ${alts.length?`<button class="opt" data-d="__rnd" style="font-weight:600">🎲 Zufällige Alternative</button>`:""}${alts.map(id=>`<button class="opt" data-d="${id}">${esc(EX[id].n)}</button>`).join("")||`<p>Keine weitere Übung für diesen Baustein in deiner Phase.</p>`}
 <button class="btn g w" data-d="__x" style="margin-top:8px">Abbrechen</button>`);
 dlg.onclick=ev=>{const d=ev.target.closest("[data-d]");if(ev.target===dlg){closeModal();return}if(!d)return;let v=d.dataset.d;if(v==="__x"){closeModal();return}
  if(v==="__rnd")v=alts[Math.floor(Math.random()*alts.length)];
  const rr=EX[v].rr||[x.r1,x.r2];x.r1=rr[0];x.r2=rr[1];
  const sg=suggest(v,x.s,x.r1,x.r2);x.id=v;x.sets=x.sets.map(()=>({kg:sg.kg,r:"",done:false}));save();closeModal();rerenderCard(V.querySelector(`.ex[data-i="${i}"]:not([data-sec])`))};
}
async function exportData(){
 const txt=JSON.stringify(S),name="training-backup-"+today()+".json";
 try{const f=new File([txt],name,{type:"application/json"});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:"Training Backup"});return}}catch(e){if(e&&e.name==="AbortError")return}
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([txt],{type:"application/json"}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}

render();
autoCheck();
if(S.draft)wake();
if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("sw.js").catch(()=>{});
}
