/* ticker.js · war room UI · shared by the 10 sport pages and the Hub: small helpers both use, and the rolling score bar pinned to the top.
   Scores, clocks and live pick states come from live.js, loaded just before this file. */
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
const mini=(s,t)=>WRM.img({s,kind:s==='ufc'||s==='tennis'?'player':'team',id:t.id,abbr:t.a,name:t.n||t.a,src:t.lg?base+t.lg:'',gone:t.nl,cls:'tkl',w:16,eager:1});
const rank=t=>t.sd?`<i class="tkr sd">${t.sd}</i>`:t.ap?`<i class="tkr">${t.ap}</i>`:'';

const {live,start,clock,secs,status,morph,one,flash}=g.WRL;
/* ---------------------------------------------------------------- the bar */
const GRP={in:'Live',pre:'Next up',post:'Final'};
function tile(o,home){const nm=(SP[o.s]||[o.s.toUpperCase()])[0],acc=(SP[o.s]||[])[1]||'#8FA3C8',own=o.s===home;
  const team=t=>`<span class="tkt${o.st==='post'&&t.w?' w':''}">${mini(o.s,t)}${rank(t)}<b>${esc(t.a)}</b>${o.st==='pre'?'':`<em class="${flash(t).trim()}">${esc(t.sc??'')}</em>`}</span>`;
  let r='';
  if(o.st==='in')r=`<span class="tkx lv">${clock(o)}</span>${o.pk?`<span class="tkd ${esc(o.pk.t)}" title="Open ${esc(o.pk.t)} bet"></span>`:''}`;
  else if(o.st==='pre')r=`<span class="tkx">${esc(T.at(o.t))}</span><span class="tky">${esc([o.ln,o.ou?'O/U '+o.ou:''].filter(Boolean).join(' · ')||(o.rd||''))}</span>${o.pk?`<span class="tke">${ev(o.pk.ev)}</span>`:''}`;
  else r=`<span class="tkx">${esc(o.off||o.d||'Final')}</span>${(o.rs||[]).slice(0,3).map(x=>`<span class="tkw ${esc(x[0])}${x[1]?'':' sm'}" title="${esc((x[1]?'Bet: ':'Small edge, not a bet: ')+x[2])}">${esc(x[0])}</span>`).join('')}`;
  const u=own&&!same?'#g-'+o.i:url(o.s)?url(o.s)+'#g-'+o.i:'';
  return `<a class="tk-i s-${o.st}" ${u?`href="${esc(u)}"`:''}${own||same||!u?'':' target="_blank" rel="noopener"'} data-g="${esc(o.i)}" data-o="${own?1:0}" style="--a:${acc}"><span class="tks">${esc(nm)}</span><span class="tkm">${team(o.a)}${team(o.h)}</span><span class="tkz">${r}</span></a>`}
/* The rolling bar. Only the games on and next to the screen are in the page: a track about three screens wide moves by one CSS transform
   (translate3d, on the graphics chip), and when a screenful has rolled past, those tiles go and the next games join at the far end. The whole
   list used to sit in one strip up to 29,000 pixels long, twice over, which a phone had to hold in memory. Speed is fixed in pixels a second.
   A score or clock is written into its own text; tiles are never drawn again for it. */
const SPEED=()=>innerWidth<760?46:62,CAP={in:30,pre:22,post:14};
function ticker(el,opt){opt=opt||{};const home=opt.sport||'';let F='all',L=[],Q=[],qi=0,AN=null,from=0,to=0,held=0,ramp=0,spd=SPEED();const nameHome=(SP[home]||[''])[0],still=matchMedia('(prefers-reduced-motion:reduce)');
  const ch=d=>`<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`;
  el.className='tk';el.innerHTML=`<div class="tk-l"><b class="tk-g">Scores</b><span class="tk-s"></span></div><button class="tk-n" data-d="-1" type="button" aria-label="Back">${ch('M15 5l-7 7 7 7')}</button><div class="tk-v" role="region" aria-label="Scoreboard ticker"><div class="tk-r"></div></div><button class="tk-n" data-d="1" type="button" aria-label="Forward">${ch('M9 5l7 7-7 7')}</button><label class="tk-f"><span class="vh">Show</span><select><option value="all">All Active</option>${home?`<option value="own">Current Sport</option>`:''}<option value="mine">My Picks Only</option></select></label>`;
  const v=el.querySelector('.tk-v'),R=el.querySelector('.tk-r'),gl=el.querySelector('.tk-g'),as=el.querySelector('.tk-s');
  function list(){const now=Date.now(),n={in:0,pre:0,post:0};return [...live.games.values()].filter(o=>{const t=ms(o.t);if(o.q&&o.s!==home)return false;if(F==='own'&&o.s!==home)return false;if(F==='mine'&&!o.pk&&!(o.rs||[]).some(x=>x[1]))return false;
      return o.st==='in'||(o.st==='pre'&&t>now-3*36e5&&t<now+864e5)||(o.st==='post'&&now-t<30*36e5)})
    .sort((a,b)=>'in pre post'.indexOf(a.st)-'in pre post'.indexOf(b.st)||(b.s===home)-(a.s===home)||(!!b.pk-!!a.pk)||(!!(b.rs||[]).length-!!(a.rs||[]).length)||(!!(b.a.ap||b.h.ap||b.rd)-!!(a.a.ap||a.h.ap||a.rd))||(a.st==='post'?ms(b.t)-ms(a.t):ms(a.t)-ms(b.t)))
    .filter(o=>n[o.st]++<CAP[o.st]*(F==='own'?2:1))}
  const txt=(e,t)=>{if(e.textContent!==t)e.textContent=t};
  function head(){const on=live.mode==='live',n=(home||F!=='all'?L:[...live.games.values()].filter(o=>!o.off)).filter(o=>o.st==='in').length;el.classList.toggle('on',on&&n>0);txt(gl,on&&n?n+' live':'Scores');
    txt(as,on?'Updated '+SuiteTime.time(live.at):live.saved?'As of '+SuiteTime.smart(ms(live.saved),Date.now()):'')}
  /* the list as a ring of tiles: each group starts with its marker */
  function ring(){Q=[];let g='';for(const o of L){if(o.st!==g){g=o.st;Q.push({m:g})}Q.push({o})}}
  const node=q=>{const t=document.createElement('template');if(q.m){t.innerHTML=`<span class="tk-m m-${q.m}">${GRP[q.m]}</span>`;return t.content.firstChild}t.innerHTML=tile(q.o,home);const e=t.content.firstChild;e._o=q.o;e._h=t.innerHTML;return e};
  const at=()=>AN?from+Math.min(1,(AN.currentTime||0)/Math.max(1,(to-from)/spd*1e3))*(to-from):from,W=()=>v.clientWidth||320,wide=e=>e.getBoundingClientRect().width;
  /* roll from x: keep a screen behind for the back arrow, a screen in view and the next one ready */
  function roll(x){if(!Q.length)return;let first=R.firstElementChild,cut=0;const w=W();
    while(first&&R.childElementCount>2){const k=wide(first);if(cut+k>x-w)break;cut+=k;const n=first.nextElementSibling;first.remove();first=n}
    x-=cut;let have=0;for(const e of R.children)have+=wide(e);while(have<x+2.2*w){const e=node(Q[qi]);qi=(qi+1)%Q.length;R.appendChild(e);have+=wide(e)}
    from=x;to=x+w;spd=SPEED();const nm=R.style.animationName==='tk-roll-a'?'tk-roll-b':'tk-roll-a';R.style.setProperty('--f',-from+'px');R.style.setProperty('--t',-to+'px');R.style.animation=`${nm} ${((to-from)/spd).toFixed(3)}s linear both`;
    AN=R.getAnimations?R.getAnimations()[0]||null:null;if(AN&&held)AN.playbackRate=.0001;if(document.hidden&&AN)AN.pause()}
  R.addEventListener('animationend',e=>{if(e.target===R)roll(to)});
  /* move by hand: within the piece that is rolling, else roll on from the new place; far enough back, the games before are put in front again */
  function move(dx){if(!AN){v.scrollBy({left:dx});return}let x=at()+dx;if(x<0){let i=0;const f=R.firstElementChild,q=f&&Q.findIndex(q=>f._o?q.o===f._o:q.m&&f.classList.contains('m-'+q.m));i=q>=0?q:0;while(x<W()*.5){i=(i-1+Q.length)%Q.length;const e=node(Q[i]);R.prepend(e);x+=wide(e)}return roll(x)}
    if(x>=from&&x<to)AN.currentTime=(x-from)/spd*1e3;else roll(x)}
  function fresh(){R.style.animation='none';R.textContent='';AN=null;qi=0;from=to=0;v.scrollLeft=0;if(!L.length){R.innerHTML=`<span class="tk-0">${F==='mine'?'No open or graded picks right now.':'No games in the next 24 hours.'}</span>`;return}
    if(still.matches){R.append(...Q.map(node));return}
    roll(0)}
  let key='';
  function draw(){L=list();head();const k=F+'|'+L.map(o=>o.i+o.st).join();
    for(const e of R.querySelectorAll('.tk-i')){const h=tile(e._o,home);if(h!==e._h){const t=document.createElement('template');t.innerHTML=h;e.className=t.content.firstChild.className;morph(e,t.content.firstChild.innerHTML);e._h=h}}
    if(k===key)return;const was=key;key=k;ring();if(!was||was.split('|')[0]!==F||!R.querySelector('.tk-i')||!L.length||still.matches)return fresh();
    // a game started, ended or joined: what is on screen stays, the new order follows from the last tile
    const z=R.lastElementChild,i=Q.findIndex(q=>z._o?q.o===z._o:q.m&&z.classList.contains('m-'+q.m));qi=i<0?0:(i+1)%Q.length}
  /* ease in and out of a stop instead of freezing mid-step */
  function rate(to_){if(!AN)return;cancelAnimationFrame(ramp);const f=AN.playbackRate,t0=performance.now();(function step(t){const p=Math.min(1,(t-t0)/320);if(!AN)return;AN.playbackRate=Math.max(.0001,f+(to_-f)*p);if(p<1)ramp=requestAnimationFrame(step)})(t0)}
  let tm=0;const hold=()=>{clearTimeout(tm);tm=0;if(!held){held=1;rate(0)}},free=(wait)=>{clearTimeout(tm);tm=setTimeout(()=>{held=0;rate(1)},wait||0)};
  el.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')hold()});el.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')free()});
  v.addEventListener('focusin',e=>{hold();const a=e.target.closest('.tk-i');if(a&&AN&&!v.matches(':active')){v.scrollLeft=0;const r=a.getBoundingClientRect(),b=v.getBoundingClientRect();if(r.left<b.left||r.right>b.right)move(r.left-b.left-60)}});v.addEventListener('focusout',()=>free());
  let x0=null;v.addEventListener('touchstart',e=>{hold();x0=e.touches[0].clientX},{passive:true});
  v.addEventListener('touchmove',e=>{if(x0!=null&&AN){const x=e.touches[0].clientX;move(x0-x);x0=x}},{passive:true});
  for(const k of['touchend','touchcancel'])v.addEventListener(k,()=>{x0=null;free(1800)},{passive:true});
  function glide(d){if(!AN){v.scrollBy({left:d*v.clientWidth*.8});return}const dx=d*Math.min(420,v.clientWidth*.7),t0=performance.now();let done=0;(function step(t){const p=Math.min(1,(t-t0)/360),q=1-Math.pow(1-p,3);move(dx*q-done);done=dx*q;if(p<1)requestAnimationFrame(step)})(t0)}
  el.addEventListener('click',e=>{const b=e.target.closest('.tk-n');if(b)return glide(+b.dataset.d);const a=e.target.closest('.tk-i');if(a&&a.dataset.o==='1'){e.preventDefault();opt.jump&&opt.jump(a.dataset.g)}});
  el.querySelector('select').addEventListener('change',e=>{F=e.target.value;draw()});
  document.addEventListener('visibilitychange',()=>{if(AN)document.hidden?AN.pause():AN.play()});
  const again=()=>{key='';draw()};still.addEventListener&&still.addEventListener('change',again);let rw=innerWidth,rt=0;addEventListener('resize',()=>{if(innerWidth===rw)return;rw=innerWidth;clearTimeout(rt);rt=setTimeout(again,200)});
  live.peek=()=>{const b=v.getBoundingClientRect(),r=[];if(b.bottom<0)return r;for(const e of R.querySelectorAll('.s-in')){const c=e.getBoundingClientRect();if(c.right>b.left&&c.left<b.right+120)r.push(e.dataset.g)}return r};
  draw();live.on(draw);return {draw}}
/* the board and the record both need dash.json: read and parsed once */
let DP=null;const dash=again=>{if(!DP||again)DP=fetch('dash.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()});return DP};
g.WR={dash,clock,secs,status,morph,one,flash,base,same,esc,num,am,sg,ev,ln,u,ms,T,evening,until,SP,url,mini,rank,live,start,ticker};
})(window);
