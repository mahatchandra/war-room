/* ticker.js · war room UI · shared by the 10 sport pages and the Hub.
   1. WR: small helpers both pages use. 2. WR.live: scores. 3. WR.ticker: the rolling score bar pinned to the top.
   Scores: where the page may reach ESPN's public scoreboard, every league with a game near now is read again every 45 seconds. A Claude
   artifact page may not (its content rules block other hosts), so there the bar keeps the last saved scores, says when they were saved,
   and never shows a LIVE light. The page's own content rules are read first, so a blocked page logs no errors. */
(function(g){
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=x=>x===''||x==null||isNaN(+x)?null:+x;
const am=a=>{a=num(a);return a==null?'–':a>0?'+'+Math.round(a):'−'+Math.abs(Math.round(a))};
const sg=(x,d=1)=>{x=num(x);return x==null?'–':(x>0?'+':x<0?'−':'')+Math.abs(x).toFixed(d)};
const ev=x=>{x=num(x);return x==null?'–':(x>=0?'+':'−')+Math.abs(x*100).toFixed(1)+'%'};
const ln=x=>{x=num(x);return x==null?'':x>0?'+'+(+x.toFixed(2)):x<0?'−'+Math.abs(+x.toFixed(2)):'PK'};
const u=x=>num(x)==null?'':(+x).toFixed(2)+'u';
const ms=v=>g.SuiteTime?SuiteTime.parse(v):Date.parse(v);
const T={at:(v,now)=>SuiteTime.smart(ms(v),now??Date.now()),day:v=>SuiteTime.dayKey(ms(v)),full:v=>SuiteTime.dateTime(ms(v))};
const evening=v=>{const d=new Date(ms(v));return d.getHours()>=17||d.getHours()<4};     // the viewer's own evening
const until=t=>{let s=Math.max(0,Math.round((ms(t)-Date.now())/6e4));const h=Math.floor(s/60);return h>=24?Math.floor(h/24)+'d '+h%24+'h':h?h+'h '+String(s%60).padStart(2,'0')+'m':s+'m'};
/* every sport: name, accent, page. A hosted mirror can override the pages with window.WR_URLS. */
const SP={nfl:['NFL','#E31837','VBBm4cPQdzS2DkSYFjJbRh'],nba:['NBA','#E0393E','HuR2m8unZUdwzhvLhp761u'],cfb:['CFB','#3AA0F0','JDKkvkTVth1Hz88Y1ToKMH'],cbb:['CBB','#3AA0F0','QgcoeKQcdWZVR7wV3gKQ9D'],nhl:['NHL','#7CC4FF','MJAVUy8ghWhnZnaVi8sM4A'],mlb:['MLB','#F0284A','T6ye6EXGYTbYE4fPJiU8Vv'],wnba:['WNBA','#FF7A1A','18kNEziepaEyoiPGVBnsv6'],soccer:['SOC','#2FD27A','Ln8qBoJLs2opCQFJDY6TQy'],ufc:['UFC','#F0251E','XLMh9jmPqG1RVxejP7Dqt5'],tennis:['TEN','#D4F23A','2dodiMNB8CxnFL1TTVkafh']};
/* pages of one site share the logo folder and link to each other in the same tab */
const base=g.WR_ART||'',same=!!g.WR_URLS;
const url=s=>(g.WR_URLS||{})[s]||((SP[s]||[])[2]?'https://claude.ai/artifact/'+SP[s][2]:'');
const pill=(t,cls)=>`<span class="tkp ${cls||''}" style="--tc:${esc(t.c||'#3a4256')}">${esc(String(t.a||'').slice(0,4))}</span>`;
const mini=(s,t)=>t.lg?`<img class="tkl" src="${base}${esc(t.lg)}" alt="" width="20" height="20" decoding="async" data-a="${esc(t.a)}" data-c="${esc(t.c||'')}">`:pill(t);
document.addEventListener('error',e=>{const t=e.target;if(t&&t.tagName==='IMG'&&t.classList.contains('tkl')){const s=document.createElement('span');s.innerHTML=pill({a:t.dataset.a,c:t.dataset.c});t.replaceWith(s.firstChild)}},true);
const rank=t=>t.sd?`<i class="tkr sd">${t.sd}</i>`:t.ap?`<i class="tkr">${t.ap}</i>`:'';

/* ---------------------------------------------------------------- scores */
const live={mode:'saved',at:null,want:[],stat:new Map(),games:new Map(),subs:[],
  add(gs){for(const x of gs)if(!this.games.has(x.i))this.games.set(x.i,x);else{const o=this.games.get(x.i);for(const k in x)if(o[k]==null)o[k]=x[k]}},
  on(f){this.subs.push(f)},emit(){for(const f of this.subs)try{f()}catch(e){console.warn(e)}}};
const HOST='https://site.api.espn.com/apis/site/v2/sports/',EVERY=45e3;
const Q={'football/college-football':'?groups=80&limit=200','basketball/mens-college-basketball':'?groups=50&limit=400'};
async function allowed(){
  if(g.WR_POLL===false)return false;
  if(/(^|\.)(claudeusercontent\.com|claude\.ai)$/.test(location.hostname)||!/^https?:$/.test(location.protocol)){
    try{const r=await fetch(location.href.split('#')[0],{method:'HEAD',cache:'no-store'}),c=r.headers.get('content-security-policy');if(!c)return false;
      const m=/(?:^|;)\s*connect-src([^;]*)/i.exec(c)||/(?:^|;)\s*default-src([^;]*)/i.exec(c);return !m||/\*(\s|$)|site\.api\.espn\.com|https:(\s|$)/.test(m[1])}catch(e){return false}}
  const mt=document.querySelector('meta[http-equiv="Content-Security-Policy" i]');if(mt&&/connect-src/i.test(mt.content)&&!/espn\.com|https:(\s|;|$)|\*/.test(mt.content))return false;
  return true}
function patch(path,e){for(const c of e.competitions||[]){const o=live.games.get(String(c.id||e.id));if(!o)continue;const st=c.status||e.status||{},ty=st.type||{};
    o.st=ty.state||o.st;o.d=o.st==='pre'?'':String(ty.shortDetail||'').replace(/^0?(\d+:\d+) - /,'$1 ');if(c.date)o.t=c.date;
    for(const x of c.competitors||[]){const t=x.homeAway==='home'?o.h:x.homeAway==='away'?o.a:[o.h,o.a].find(z=>z.id===String(x.id));if(!t)continue;
      if(o.st!=='pre'&&x.score!=null)t.sc=String(x.score.displayValue??x.score);t.w=x.winner?1:0}}}
/* prop bets under way: the player's line so far from the public box score, four games at most, on the same 45-second beat */
const nm=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g,' ').replace(/[^a-z0-9]/g,'');
const SRC={pts:[['','PTS']],reb:[['','REB']],ast:[['','AST']],'3pm':[['','3PT'],['','3PM']],'pass yds':[['passing','YDS']],'rush yds':[['rushing','YDS']],'rec yds':[['receiving','YDS']],receptions:[['receiving','REC']],sog:[['','S'],['','SOG']]};
function box(E,pl,stat){const k=String(stat).toLowerCase();if(k==='pra'){const v=['pts','reb','ast'].map(x=>box(E,pl,x));return v.some(x=>x==null)?null:v[0]+v[1]+v[2]}
  const A=E.filter(e=>e.n===pl);if(!A.length)return null;const get=(g,l)=>{for(const e of A){if(g&&!e.g.includes(g))continue;const i=e.l.indexOf(l);if(i>=0&&e.s[i]!=null){const m=/^-?\d+(\.\d+)?/.exec(String(e.s[i]));if(m)return +m[0]}}return null};
  if(k==='points'){const a=get('','G'),b=get('','A');return a==null&&b==null?get('','PTS'):(a||0)+(b||0)}
  for(const [g,l] of SRC[k]||[]){const v=get(g,l);if(v!=null)return v}return / yds$|receptions/.test(k)?0:null}
async function props(){const W=(live.want||[]).filter(w=>{const o=live.games.get(String(w.i));return o&&o.st==='in'}),I=[...new Set(W.map(w=>w.i))].slice(0,4);
  await Promise.allSettled(I.map(async i=>{const o=live.games.get(String(i)),r=await fetch(HOST+o.p+'/summary?event='+i,{cache:'no-store'});if(!r.ok)return;const d=await r.json(),E=[];
    for(const t of (d.boxscore||{}).players||[])for(const g of t.statistics||[])for(const a of g.athletes||[])E.push({n:nm((a.athlete||{}).displayName),g:String(g.name||g.type||'').toLowerCase(),l:(g.labels||[]).map(x=>String(x).toUpperCase()),s:a.stats||[]});
    for(const w of W)if(w.i===i){const v=box(E,nm(w.player),w.stat);if(v!=null)live.stat.set(nm(w.player)+'|'+String(w.stat).toLowerCase(),v)}}))}
/* a prop's running number: live when scores are live, else the one saved with the page */
const sofar=(pl,stat,saved)=>{const v=live.stat.get(nm(pl)+'|'+String(stat).toLowerCase());return v!=null?v:live.mode==='live'?null:saved??null};
async function poll(){const now=Date.now(),P=new Set();
  for(const o of live.games.values()){const t=ms(o.t);if(o.p&&(o.st==='in'||(o.st==='pre'&&t-now<30*6e4&&now-t<6*36e5)))P.add(o.p)}
  if(!P.size){for(const o of live.games.values())if(o.p&&Math.abs(ms(o.t)-now)<864e5)P.add(o.p)}
  const R=await Promise.allSettled([...P].map(async p=>{const r=await fetch(HOST+p+'/scoreboard'+(Q[p]||''),{cache:'no-store'});if(!r.ok)throw 0;for(const e of (await r.json()).events||[])patch(p,e);return 1}));
  const ok=R.some(x=>x.status==='fulfilled');if(ok){live.mode='live';live.at=Date.now()}else if(P.size&&live.mode==='live'&&Date.now()-live.at>3*EVERY)live.mode='saved';
  if(ok)await props();live.emit()}
async function start(){if(live.started)return;live.started=1;if(!await allowed())return;await poll();setInterval(()=>{if(!document.hidden)poll()},EVERY);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-(live.at||0)>EVERY)poll()})}

/* ---------------------------------------------------------------- the bar */
const GRP={in:'Live',pre:'Next up',post:'Final'};
function tile(o,home){const nm=(SP[o.s]||[o.s.toUpperCase()])[0],acc=(SP[o.s]||[])[1]||'#8FA3C8',own=o.s===home;
  const team=t=>`<span class="tkt${o.st==='post'&&t.w?' w':''}">${mini(o.s,t)}${rank(t)}<b>${esc(t.a)}</b>${o.st==='pre'?'':`<em>${esc(t.sc??'')}</em>`}</span>`;
  let r='';
  if(o.st==='in')r=`<span class="tkx lv">${esc(o.d)}</span>${o.pk?`<span class="tkd ${esc(o.pk.t)}" title="Open ${esc(o.pk.t)} bet"></span>`:''}`;
  else if(o.st==='pre')r=`<span class="tkx">${esc(T.at(o.t))}</span><span class="tky">${esc([o.ln,o.ou?'O/U '+o.ou:''].filter(Boolean).join(' · ')||(o.rd||''))}</span>${o.pk?`<span class="tke">${ev(o.pk.ev)}</span>`:''}`;
  else r=`<span class="tkx">${esc(o.off||o.d||'Final')}</span>${(o.rs||[]).slice(0,3).map(x=>`<span class="tkw ${esc(x[0])}${x[1]?'':' sm'}" title="${esc((x[1]?'Bet: ':'Small edge, not a bet: ')+x[2])}">${esc(x[0])}</span>`).join('')}`;
  const u=own&&!same?'#g-'+o.i:url(o.s)?url(o.s)+'#g-'+o.i:'';
  return `<a class="tk-i s-${o.st}" ${u?`href="${esc(u)}"`:''}${own||same||!u?'':' target="_blank" rel="noopener"'} data-g="${esc(o.i)}" data-o="${own?1:0}" style="--a:${acc}"><span class="tks">${esc(nm)}</span><span class="tkm">${team(o.a)}${team(o.h)}</span><span class="tkz">${r}</span></a>`}
/* The rolling bar. The tiles sit in one track twice over; CSS moves the track from 0 to -50% and repeats, so the second copy is where the
   first one was when it starts again and the loop never shows a seam. A short list is repeated until one copy is wider than the screen.
   Speed is fixed in pixels a second, whatever the number of games. Score changes are written into the moving tiles; nothing restarts. */
const SPEED=()=>innerWidth<760?46:62,CAP={in:30,pre:22,post:14};
function ticker(el,opt){opt=opt||{};const home=opt.sport||'';let F='all',key='',AN=null,half=0,held=0,ramp=0;const nameHome=(SP[home]||[''])[0],still=matchMedia('(prefers-reduced-motion:reduce)');
  const ch=d=>`<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`;
  el.className='tk';el.innerHTML=`<div class="tk-l"><b class="tk-g">Scores</b><span class="tk-s"></span></div><button class="tk-n" data-d="-1" type="button" aria-label="Back">${ch('M15 5l-7 7 7 7')}</button><div class="tk-v" role="region" aria-label="Scoreboard ticker"><div class="tk-r"></div></div><button class="tk-n" data-d="1" type="button" aria-label="Forward">${ch('M9 5l7 7-7 7')}</button><label class="tk-f"><span class="vh">Show</span><select><option value="all">All Active</option>${home?`<option value="own">Current Sport</option>`:''}<option value="mine">My Picks Only</option></select></label>`;
  const v=el.querySelector('.tk-v'),R=el.querySelector('.tk-r'),gl=el.querySelector('.tk-g'),as=el.querySelector('.tk-s');
  function list(){const now=Date.now(),n={in:0,pre:0,post:0};return [...live.games.values()].filter(o=>{const t=ms(o.t);if(F==='own'&&o.s!==home)return false;if(F==='mine'&&!o.pk&&!(o.rs||[]).some(x=>x[1]))return false;
      return o.st==='in'||(o.st==='pre'&&t>now-3*36e5&&t<now+864e5)||(o.st==='post'&&now-t<30*36e5)})
    .sort((a,b)=>'in pre post'.indexOf(a.st)-'in pre post'.indexOf(b.st)||(b.s===home)-(a.s===home)||(!!b.pk-!!a.pk)||(!!(b.rs||[]).length-!!(a.rs||[]).length)||(!!(b.a.ap||b.h.ap||b.rd)-!!(a.a.ap||a.h.ap||a.rd))||(a.st==='post'?ms(b.t)-ms(a.t):ms(a.t)-ms(b.t)))
    .filter(o=>n[o.st]++<CAP[o.st]*(F==='own'?2:1))}
  function head(L){const on=live.mode==='live',n=L.filter(o=>o.st==='in').length;el.classList.toggle('on',on&&n>0);gl.textContent=on&&n?n+' live':'Scores';
    as.textContent=on?'Updated '+SuiteTime.time(live.at):live.saved?'As of '+SuiteTime.smart(ms(live.saved),Date.now()):''}
  const cells=L=>{let g='',h='';for(const o of L){if(o.st!==g){g=o.st;h+=`<span class="tk-m m-${g}">${GRP[g]}</span>`}h+=tile(o,home)}return h};
  const at=()=>AN&&half?((AN.currentTime||0)/1000*spd)%half:0;let spd=SPEED();
  function draw(){const L=list();head(L);const k=F+'|'+L.map(o=>o.i+o.st).join();
    if(k===key){                                                         // same games: write the new scores into the moving tiles
      const H=new Map(L.map(o=>[String(o.i),tile(o,home)]));
      for(const e of R.querySelectorAll('.tk-i')){const h=H.get(e.dataset.g);if(h==null||e._h===h)continue;const t=document.createElement('template');t.innerHTML=h;e.innerHTML=t.content.firstChild.innerHTML;e._h=h}return}
    // a game started, ended or left the list: redraw, keeping the tile at the left edge where it is
    const x=at();let keep=null;if(key&&key.split('|')[0]===F)for(const e of R.querySelectorAll('.tk-i'))if(e.offsetLeft+e.offsetWidth>x){keep=[e.dataset.g,e.offsetLeft-x];break}
    key=k;R.style.animation='none';if(!L.length){R.innerHTML=`<span class="tk-0">${F==='mine'?'No open or graded picks right now.':'No games in the next 24 hours.'}</span>`;AN=null;half=0;return}
    const one=cells(L);R.innerHTML=`<div class="tk-c">${one}</div>`;const c=R.firstChild;
    if(still.matches){AN=null;half=0;return}
    const w=c.offsetWidth,n=Math.max(1,Math.ceil((v.clientWidth+40)/Math.max(w,1)));if(n>1)c.innerHTML=one.repeat(n);
    const d=c.cloneNode(true);d.setAttribute('aria-hidden','true');for(const a of d.querySelectorAll('a'))a.tabIndex=-1;R.appendChild(d);
    for(const e of c.querySelectorAll('.tk-i'))e.style.width=Math.ceil(e.offsetWidth)+'px';const W=[...c.querySelectorAll('.tk-i')];[...d.querySelectorAll('.tk-i')].forEach((e,i)=>e.style.width=W[i].style.width);
    half=c.getBoundingClientRect().width;spd=SPEED();R.style.animation=`tk-roll ${(half/spd).toFixed(2)}s linear infinite`;AN=R.getAnimations?R.getAnimations()[0]:null;
    if(AN&&keep){const e=[...c.querySelectorAll('.tk-i')].find(e=>e.dataset.g===keep[0]);if(e)seek(e.offsetLeft-keep[1])}
    if(AN&&held)AN.playbackRate=.0001}
  const seek=px=>{if(AN&&half)AN.currentTime=(((px%half)+half)%half)/spd*1000};
  /* ease in and out of a stop instead of freezing mid-step */
  function rate(to){if(!AN)return;cancelAnimationFrame(ramp);const f=AN.playbackRate,t0=performance.now();(function step(t){const p=Math.min(1,(t-t0)/320);if(!AN)return;AN.playbackRate=Math.max(.0001,f+(to-f)*p);if(p<1)ramp=requestAnimationFrame(step)})(t0)}
  let tm=0;const hold=()=>{clearTimeout(tm);tm=0;if(!held){held=1;rate(0)}},free=(wait)=>{clearTimeout(tm);tm=setTimeout(()=>{held=0;rate(1)},wait||0)};
  el.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')hold()});el.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')free()});
  v.addEventListener('focusin',e=>{hold();const a=e.target.closest('.tk-i');if(a&&AN&&!v.matches(':active')){v.scrollLeft=0;seek(a.offsetLeft-60)}});v.addEventListener('focusout',()=>free());
  let x0=null,p0=0;v.addEventListener('touchstart',e=>{hold();x0=e.touches[0].clientX;p0=at()},{passive:true});
  v.addEventListener('touchmove',e=>{if(x0!=null&&AN)seek(p0-(e.touches[0].clientX-x0))},{passive:true});
  for(const k of['touchend','touchcancel'])v.addEventListener(k,()=>{x0=null;free(1800)},{passive:true});
  function glide(d){if(!AN){v.scrollBy({left:d*v.clientWidth*.8});return}const a=at(),dx=d*Math.min(420,v.clientWidth*.7),t0=performance.now();(function step(t){const p=Math.min(1,(t-t0)/360),q=1-Math.pow(1-p,3);seek(a+dx*q);if(p<1)requestAnimationFrame(step)})(t0)}
  el.addEventListener('click',e=>{const b=e.target.closest('.tk-n');if(b)return glide(+b.dataset.d);const a=e.target.closest('.tk-i');if(a&&a.dataset.o==='1'){e.preventDefault();opt.jump&&opt.jump(a.dataset.g)}});
  el.querySelector('select').addEventListener('change',e=>{F=e.target.value;v.scrollLeft=0;draw()});
  const again=()=>{key='';draw()};still.addEventListener&&still.addEventListener('change',again);let rw=innerWidth,rt=0;addEventListener('resize',()=>{if(innerWidth===rw)return;rw=innerWidth;clearTimeout(rt);rt=setTimeout(again,200)});
  document.fonts&&document.fonts.ready.then(()=>{if(key)again()});
  draw();live.on(draw);return {draw}}
/* a bet against the running score: {pct 0..1 toward the line, txt, ok}. Sides and totals from the score, props from the saved box score. */
function sweat(b,o){if(!o||o.st!=='in')return null;const a=num(o.a.sc),h=num(o.h.sc);
  if(b.m==='prop'){const n=num(b.now);if(n==null)return null;const over=b.sd!=='under';return {pct:Math.min(1,n/(b.ln||1)),txt:`${+n.toFixed(1)} of ${b.ln}`,ok:over?n>b.ln:n<b.ln,sure:n>b.ln}}
  if(a==null||h==null)return null;
  if(b.m==='total'){const n=a+h;return {pct:Math.min(1,n/(b.ln||1)),txt:`${n} of ${b.ln}`,ok:b.sd==='over'?n>b.ln:n<b.ln,sure:n>b.ln}}
  const m=b.sd==='home'?h-a:a-h,need=b.m==='spread'?m+(b.ln||0):m;return {pct:Math.max(.04,Math.min(1,.5+need/30)),txt:need>0?(b.m==='spread'?'covering by ':'up ')+Math.abs(need):need<0?(b.m==='spread'?'short by ':'down ')+Math.abs(need):'level',ok:need>0,sure:false}}
g.WR={sofar,base,same,esc,num,am,sg,ev,ln,u,ms,T,evening,until,SP,url,mini,pill,rank,live,start,ticker,sweat};
})(window);
