/* site.js · the one place for the name, the run times and the pauses. Loaded first on the Hub and on every sport page.
   Change a schedule here when the real one changes: every "next picks" and "next site update" on the site is worked out from these lists.
   All times are Pacific wall-clock times and are shown in the viewer's own zone. Nothing here starts a run.

   A source: t = start times, m = months, d = days of the month, w = weekdays (0 = Sunday). With both d and w, either one is enough. */
(function(g){
'use strict';
const ED=[1,2,3,9,10,14,16,17,18,20,23,24,30,31],COLD=[10,11,12,1,2,3,4,5,6];          // ED: the day-game dates of December and January
/* when this site takes the saved picks over from the models */
const SITE={t:['08:54','10:54','12:54','15:54','16:54','18:54','22:54']};
/* when each model runs */
const RUNS={
  nfl:[{t:['08:02','08:37','12:32','16:07'],m:[9,10,11,12,1,2],w:[0,1,4,6]}],
  nba:[{t:['10:17','15:31','18:31'],m:COLD},{t:['08:23','12:13'],m:[12,1],d:ED}],
  cfb:[{t:['07:05','11:05','15:05','18:05'],m:[8,9,10,11,12]},{t:['07:05','11:05','15:05','18:05'],m:[1],d:[1,2,14,15,25]}],
  cbb:[{t:['08:41','16:41'],m:[11,12,1,2,3,4]},{t:['12:41'],m:[11,12,1,2,3,4],w:[2,3,4,6],d:[1,15,18]}],
  nhl:[{t:['09:53','15:26','18:26'],m:COLD},{t:['08:40'],m:[12,1],d:ED}],
  mlb:[{t:['09:16','12:46','16:16'],m:[3,4,5,6,7,8,9,10,11]}],
  wnba:[{t:['09:15','15:15','18:15'],m:[5,6,7,8,9,10]}],
  soccer:[{t:['05:34','08:34','11:04','21:37']}],
  ufc:[{t:['10:00','13:30']}],
  tennis:[{t:['01:47','05:47','09:47','13:47','17:47','21:47']}]};
/* models that are switched off: since when, and the day they come back if there is one. A pause ends by itself on that day, or as soon as newer picks arrive */
const PAUSE={soccer:{at:'2026-12-30T22:03:00Z',back:'2027-01-15'},ufc:{at:'2026-12-30T22:03:00Z',back:'2027-01-15'},tennis:{at:'2026-12-30T21:48:00Z'}};
/* the free scoreboards behind each sport, and the months they have games */
const ALL=[1,2,3,4,5,6,7,8,9,10,11,12];
const BOARDS=[['nfl','football/nfl',[8,9,10,11,12,1,2]],['nba','basketball/nba',COLD],['cfb','football/college-football',[8,9,10,11,12,1]],['cbb','basketball/mens-college-basketball',[11,12,1,2,3,4]],
  ['nhl','hockey/nhl',[9,...COLD]],['mlb','baseball/mlb',[3,4,5,6,7,8,9,10,11]],['wnba','basketball/wnba',[5,6,7,8,9,10]],
  ...['eng.1','esp.1','ger.1'].map(l=>['soccer','soccer/'+l,[8,9,10,11,12,1,2,3,4,5]]),['soccer','soccer/uefa.champions',[7,8,9,10,11,12,1,2,3,4,5]],['ufc','mma/ufc',ALL],['tennis','tennis/atp',ALL],['tennis','tennis/wta',ALL]];

const DAY=864e5,LEAD=10*6e4,GEN={};                                      // a run needs about ten minutes to finish and save before the site can pick it up
const nx=(s,now)=>SuiteCountdown.nextRun(s,now);
const day0=d=>SuiteTime.parse(d+' 00:00 PT');
const nextRun=(k,now)=>(RUNS[k]||[]).reduce((b,s)=>{const n=nx(s,now);return n&&(!b||n<b)?n:b},null);
const nextSite=now=>nx(SITE,now??Date.now());
function lastSite(now){let a=null,n=nx(SITE,now-DAY);while(n&&n<=now){a=n;n=nx(SITE,n)}return a??now-DAY}
/* the newest data of a sport: a pause that older news announced is over once newer picks are here */
const gen=(k,v)=>{const t=SuiteTime.parse(v);if(t&&t>(GEN[k]||0))GEN[k]=t};
function paused(k,now){const p=PAUSE[k];if(!p||(GEN[k]||0)>Date.parse(p.at))return null;const b=p.back?day0(p.back):null;return b&&now>=b?null:{back:b}}
/* the site update that will carry this sport's next run. Kept until it has passed: working it out takes many calendar conversions */
const MEM={};
function nextPicks(k,now){now=now??Date.now();const P=paused(k,now),key=k+(P?'p':''),c=MEM[key];if(c)for(const x of c)if(now>=x.a&&now<x.v)return x.v;
  const from=P?P.back:lastSite(now)-LEAD,r=from?nextRun(k,from):null;if(!r)return null;let v=nx(SITE,r+LEAD-1);while(v&&v<=now)v=nx(SITE,v);
  (MEM[key]=c||[]).unshift({a:P?now:Math.max(from+LEAD,Math.min(now,r)),v});if(MEM[key].length>4)MEM[key].pop();return v}
/* {k: on | off | paused, next, back}: off = nothing due for twelve days or more */
function state(k,now){now=now??Date.now();const P=paused(k,now),n=nextPicks(k,now);if(P)return {k:'paused',back:P.back,next:n};return n&&n-now<12*DAY?{k:'on',next:n}:{k:'off',back:n,next:n}}
const word=z=>z.k==='paused'?(z.back?'Back '+SuiteTime.date(z.back):'Paused'):z.k==='off'?(z.back?'Back '+SuiteTime.date(z.back):'Off-season'):'';
/* what the countdown bar of a sport page says */
const bar=(k,now)=>{const z=state(k,now);return z.k==='on'?{label:'Next picks'}:z.k==='paused'?(z.back?{off:1,label:'Paused · back in'}:{off:1,blank:1,label:'Picks paused · live scores stay on'}):{off:1,label:'Off-season · back in'}};
const boards=(home,now)=>{const mo=+new Date(now??Date.now()).toLocaleDateString('en-US',{month:'numeric',timeZone:'America/New_York'});return BOARDS.filter(([s,,m])=>m.includes(mo)&&(s!=='tennis'||!home||home==='tennis')).map(([s,p])=>({s,p}))};

/* new picks without a reload. Every site update rewrites data/parlays.json, a small file, so that one is looked at every two minutes while the page is
   open and each time it comes back into view. Only when it has changed are the picks read again */
function watch(url,f){let v=null,at=0,busy=0,T=0;
  const look=async(force)=>{if(document.hidden||busy||(!force&&Date.now()-at<2e4))return false;busy=1;at=Date.now();
    try{const r=await fetch(url,{cache:'no-cache'});if(r.ok){const n=String((await r.json()).generated_utc||'');const was=v;if(was===null){v=n;if(force)await f()}else if(n!==was||force){await f();v=n}return true}}catch(e){}finally{busy=0}return false};
  const go=()=>{clearInterval(T);if(document.hidden)return;look();T=setInterval(look,12e4)};document.addEventListener('visibilitychange',go);addEventListener('pageshow',e=>{if(e.persisted)look()});
  return {start:go,now:()=>look(true)}}
/* ---------------------------------------------------------------- the phone bar: Today, Live, Sports, Record, Refresh */
const IC={today:'<path d="M3 11l9-7 9 7"/><path d="M5.5 9.500V20h13V9.500"/>',live:'<circle cx="12" cy="12" r="2.500"/><path d="M7.200 16.800a7 7 0 010-9.600M16.800 7.200a7 7 0 010 9.600M4 20a11.500 11.500 0 010-16M20 4a11.500 11.500 0 010 16"/>',
  sports:'<rect x="3.500" y="3.500" width="7" height="7" rx="1.800"/><rect x="13.500" y="3.500" width="7" height="7" rx="1.800"/><rect x="3.500" y="13.500" width="7" height="7" rx="1.800"/><rect x="13.500" y="13.500" width="7" height="7" rx="1.800"/>',
  record:'<path d="M4 20V4M4 20h16"/><path d="M8 15l4-4 3 2.500L20 8"/>',go:'<path d="M20 11a8 8 0 10-2.300 6.300"/><path d="M20 5v6h-6"/>'};
const ico=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
function phoneBar(){const d=document,sport=(d.body.dataset.sport||'').toLowerCase(),hub=sport==='hub',home=hub?'':(g.WR_ART||'');if(d.querySelector('.nb'))return;
  const b=d.createElement('nav');b.className='nb';b.setAttribute('aria-label','Main');
  b.innerHTML=`<a href="${home}hub.html#today" data-n="today">${ico('today')}Today</a><a href="${home}hub.html#live" data-n="live">${ico('live')}Live<i class="n" style="font-style:normal"></i></a><button type="button" data-n="sports">${ico('sports')}Sports</button><a href="${home}hub.html#record" data-n="record">${ico('record')}Record</a><button type="button" class="go-r" data-n="go">${ico('go')}Refresh</button>`;
  d.body.appendChild(b);const live=()=>[...g.WR.live.games.values()].filter(o=>o.st==='in'&&!o.off),on=()=>g.WR&&g.WR.live.mode==='live';
  const cur=()=>{const n=hub?({'#live':'live','#record':'record'}[location.hash]||'today'):'sports';for(const e of b.children)e.dataset.n===n?e.setAttribute('aria-current','page'):e.removeAttribute('aria-current')};cur();for(const v of['hashchange','wr-view'])addEventListener(v,()=>setTimeout(cur));
  const num=b.querySelector('.n');if(g.WR)g.WR.live.on(()=>{const c=on()?String(live().length||''):'';if(num.textContent!==c)num.textContent=c});
  let D=null;const sheet=()=>{if(!D){D=d.createElement('dialog');D.className='sps';D.setAttribute('aria-label','Sports');d.body.appendChild(D);D.addEventListener('click',e=>{if(e.target===D||e.target.closest('[data-x]'))D.close()})}
    const n={};if(on())for(const o of live())n[o.s]=(n[o.s]||0)+1;const K=Object.keys(RUNS).sort((x,y)=>(n[y]||0)-(n[x]||0));
    D.innerHTML=`<p class="sps-h">Sports<button type="button" data-x aria-label="Close">×</button></p><div class="sps-g">${K.map(k=>{const s=g.WR.SP[k],w=word(state(k));return `<a href="${g.WR.url(k)}" style="--a:${s[1]}">${{soccer:'Soccer',tennis:'Tennis'}[k]||s[0]}<span${n[k]?' class="lv"':''}>${n[k]?n[k]+' live':w}</span></a>`}).join('')}</div>`;D.showModal()};
  b.addEventListener('click',async e=>{const t=e.target.closest('[data-n]');if(!t)return;if(t.dataset.n==='sports')sheet();
    else if(t.dataset.n==='go'){t.classList.remove('on');void t.offsetWidth;t.classList.add('on');if(g.SuiteBoard&&SuiteBoard.refresh)await SuiteBoard.refresh();setTimeout(()=>t.classList.remove('on'),700)}
    else if(hub&&t.getAttribute('aria-current'))scrollTo({top:0,behavior:'smooth'})})}
g.WRS={NAME:'War Room',phoneBar,SITE,RUNS,PAUSE,boards,gen,paused,state,word,bar,nextRun,nextSite,nextPicks,lastSite,watch};
})(window);
