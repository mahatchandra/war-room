/* live.js · the Live Engine, shared by the 10 sport pages and the Hub. Display only: it reads ESPN's free public scoreboard and box score in
   the viewer's browser, keeps them in memory and shows them. It never computes, changes, saves or grades a pick.
   - Scoreboards: a league with a game in progress is read every 15 seconds, one with a game about to start every 45, any other every 10 minutes.
   - Clocks: one timer a second moves every running clock. Each read sets the clock back to ESPN's. A clock stops at once at a timeout, halftime,
     end of a period or a delay, and when ESPN's clock has not moved between two reads. It never passes 0:00 or runs more than 30 seconds alone.
   - Box scores: a game in progress with a logged prop, touchdown pick or parlay leg is read every 30 seconds, six games at most each time.
   - Nothing is read while the tab is hidden. A page that may not reach ESPN (a Claude artifact) keeps its saved scores and says so. */
(function(g){
'use strict';
const HOST='https://site.api.espn.com/apis/site/v2/sports/',LIVE=15e3,SOON=45e3,IDLE=6e5,BOX=30e3,MAXBOX=6,ALONE=30;
const num=x=>x===''||x==null||isNaN(+x)?null:+x,ms=v=>g.SuiteTime?SuiteTime.parse(v):Date.parse(v);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g,' ').replace(/[^a-z0-9]/g,'');
const live={mode:'saved',at:null,want:[],box:new Map(),games:new Map(),subs:[],
  add(gs){for(const x of gs)if(!this.games.has(x.i))this.games.set(x.i,x);else{const o=this.games.get(x.i);for(const k in x)if(o[k]==null)o[k]=x[k]}},
  on(f){this.subs.push(f)},emit(){clearTimeout(this._t);this._t=setTimeout(()=>{for(const f of this.subs)try{f()}catch(e){console.warn(e)}},120)}};
const Q={'football/college-football':'groups=80&limit=200&','basketball/mens-college-basketball':'groups=50&limit=400&'};

/* may this page reach ESPN? A Claude page's own content rules are read first, so a blocked page logs no errors */
async function allowed(){
  if(g.WR_POLL===false)return false;
  if(/(^|\.)(claudeusercontent\.com|claude\.ai)$/.test(location.hostname)||!/^https?:$/.test(location.protocol)){
    try{const r=await fetch(location.href.split('#')[0],{method:'HEAD',cache:'no-store'}),c=r.headers.get('content-security-policy');if(!c)return false;
      const m=/(?:^|;)\s*connect-src([^;]*)/i.exec(c)||/(?:^|;)\s*default-src([^;]*)/i.exec(c);return !m||/\*(\s|$)|site\.api\.espn\.com|https:(\s|$)/.test(m[1])}catch(e){return false}}
  const mt=document.querySelector('meta[http-equiv="Content-Security-Policy" i]');if(mt&&/connect-src/i.test(mt.content)&&!/espn\.com|https:(\s|;|$)|\*/.test(mt.content))return false;
  return true}
const get=async u=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),12e3);try{const r=await fetch(HOST+u,{cache:'no-store',signal:c.signal});if(!r.ok)throw new Error(r.status);return await r.json()}finally{clearTimeout(t)}};

/* ---------------------------------------------------------------- the clock */
const RUN=/IN_PROGRESS|FIRST_HALF|SECOND_HALF|OVERTIME|EXTRA_TIME/,STOP=/time ?out|end ?(of )?(period|game|half|quarter)|stoppage|challenge|review|two.?minute/i;
const mmss=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
function setClock(o,st,sit){const ty=st.type||{},sd=String(ty.shortDetail||''),v=num(st.clock),up=o.s==='soccer'?1:o.s==='ufc'?0:-1,now=Date.now(),p=o.ck2;
  if(o.st!=='in'||v==null||o.s==='mlb'||o.s==='tennis'){o.ck2=null;return}
  const m=/^\d+:\d\d(?:\.\d)? - (.+)$/.exec(sd)||/^\d+(?:\.\d+)? - (.+)$/.exec(sd),dc=String(st.displayClock||'');
  const sfx=up<0?m&&m[1]:up>0?'':'R'+(st.period||1);
  if(!RUN.test(ty.name||'')||(up<0&&!m)||(up>0&&/\+/.test(dc))){o.ck2=null;return}              // halftime, end of period, delay, added time: ESPN's own words
  const same=p&&p.v===v&&p.per===st.period,dir=up||(p&&p.per===st.period&&p.v!==v?Math.sign(v-p.v):p?p.dir:0),lp=((sit||{}).lastPlay||{}).type;
  o.ck2={v,at:now,per:st.period,dir,sfx,run:!!dir&&!same&&!STOP.test((lp||{}).text||'')}}
function secs(o,now){const c=o.ck2;if(!c)return null;const d=c.run?Math.min(ALONE,Math.max(0,((now||Date.now())-c.at)/1e3)):0;return c.dir<0?Math.max(0,Math.ceil(c.v-d)):Math.floor(c.v+d)}
const ckText=o=>{const s=secs(o);return s==null?'':mmss(s)};
/* the state of a game as text; a running clock sits in its own element so that the one-second timer rewrites that text and nothing else */
const clock=o=>o.ck2&&live.mode==='live'?`<span class="ck" data-ck="${esc(o.i)}">${ckText(o)}</span>${o.ck2.sfx?' '+esc(o.ck2.sfx):''}`:esc(o.d);
function tick(){if(document.hidden)return;for(const e of document.querySelectorAll('[data-ck]')){const o=live.games.get(e.dataset.ck),t=o&&ckText(o),n=e.firstChild;if(t&&n&&n.data!==t)n.data=t}}

/* ---------------------------------------------------------------- scoreboards */
const etDay=t=>new Date(t).toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,'');
function patch(path,e){for(const c of e.competitions||(e.groupings||[]).flatMap(x=>x.competitions||[])){const o=live.games.get(String(c.id||e.id))||live.games.get(String(e.id));if(!o)continue;
    const st=c.status||e.status||{},ty=st.type||{},sit=c.situation||null,was=o.st,known=o.seen;o.seen=1;
    o.st=ty.state||o.st;if(/POSTPONED|CANCELED|FORFEIT/.test(ty.name||'')){o.st='post';o.off=ty.description||'Postponed'}
    o.pd=st.period||0;o.sn=ty.name||'';o.d=o.st==='pre'?'':String(ty.shortDetail||'').replace(/^0?(\d+:\d+) - /,'$1 ');if(c.date)o.t=c.date;
    if(o.s==='mlb'&&o.st==='in'&&sit&&num(sit.outs)!=null)o.d+=` · ${sit.outs} ${+sit.outs===1?'out':'outs'}`,o.outs=+sit.outs;
    for(const x of c.competitors||[]){const id=String(x.id),t=x.homeAway==='home'?o.h:x.homeAway==='away'?o.a:[o.h,o.a].find(z=>z.id===id);if(!t)continue;
      let sc=x.score!=null?String(x.score.displayValue??x.score):null;const L=(x.linescores||[]).map(z=>num(z.value)).filter(z=>z!=null);
      if(o.s==='tennis'){sc=String((x.linescores||[]).filter(z=>z.winner).length);t.gm=L.reduce((a,b)=>a+b,0);t.set=L[L.length-1]??0;t.sv=x.possession===true?1:0}
      if(o.s==='ufc')sc=null;
      if(o.st!=='pre'&&sc!=null){if(known&&was==='in'&&t.sc!=null&&t.sc!==''&&t.sc!==sc)t.fx=Date.now(),t.fn=(t.fn||0)+1;t.sc=sc}t.w=x.winner?1:0}
    if(o.s==='tennis'&&o.st==='in')o.d=`Set ${o.pd||1} · ${o.a.set??0}-${o.h.set??0}`;
    o.fb=o.st==='in'&&(o.s==='nfl'||o.s==='cfb')&&sit&&(sit.possession||sit.downDistanceText)?{pos:String(sit.possession||''),dn:sit.shortDownDistanceText||'',at:sit.possessionText||'',rz:sit.isRedZone===true}:null;
    setClock(o,st,sit)}}
const PT=new Map();                                                     // league path -> when it was read, and how it went
function due(p,now){let d=IDLE;for(const o of live.games.values()){if(o.p!==p)continue;const t=ms(o.t);if(o.st==='in')return LIVE;if(o.st==='pre'&&t-now<18e5&&now-t<216e5)d=SOON}return d}
/* the game days still open for a league, one request each (ESPN takes one day at a time) */
function days(p,now,wide){if(/^(mma|tennis)\//.test(p))return[''];const D=[...new Set([...live.games.values()].filter(o=>o.p===p&&!o.off&&(o.st==='in'||(o.st==='pre'&&(wide?Math.abs(ms(o.t)-now)<216e5:ms(o.t)-now<18e5&&now-ms(o.t)<216e5)))).map(o=>etDay(ms(o.t))))].sort();return D.slice(0,3).map(d=>'dates='+d)}
async function readBoard(p,S,now){S.busy=1;const wide=!S.ok||now-(S.wide||0)>IDLE;
  try{const R=await Promise.all(days(p,now,wide).map(d=>get(p+'/scoreboard?'+(Q[p]||'')+d)));for(const d of R)for(const e of d.events||[])patch(p,e);S.ok=1;S.bad=0;if(wide)S.wide=now;if(R.length){live.mode='live';live.at=Date.now()}else if(live.mode!=='live'&&[...PT.values()].every(x=>x===S||x.ok)){live.mode='live';live.at=Date.now()}}
  catch(e){S.bad=(S.bad||0)+1;if(live.mode==='live'&&Date.now()-live.at>9e4)live.mode='saved'}
  S.at=Date.now();S.busy=0;live.emit()}

/* ---------------------------------------------------------------- box scores */
function parseBox(d,final){const E=new Map();
  for(const t of (d.boxscore||{}).players||[])for(const s of t.statistics||[]){const gp=String(s.name||s.type||'').toLowerCase(),L=(s.labels||[]).map(x=>String(x).toUpperCase());
    for(const a of s.athletes||[]){const id=String((a.athlete||{}).id||''),nm=(a.athlete||{}).displayName||'';if(!id)continue;const x=E.get(id)||{id,n:nm,k:key(nm),tm:String((t.team||{}).id||''),g:{}};if(a.didNotPlay)x.dnp=1;
      if((a.stats||[]).length)x.g[gp]=Object.fromEntries(L.map((l,i)=>[l,a.stats[i]]));E.set(id,x)}}
  const td=(d.scoringPlays||[]).find(x=>(x.scoringType||{}).name==='touchdown'||/^TD$/i.test((x.type||{}).abbreviation||''));let first=null;
  if(td){const s=String(td.text||''),m=/\bpass (?:complete )?to (.+?)(?: for\b|,|\(|$)/i.exec(s)||/^(.+?)\s+(?:\d+ (?:yd|yard)|run\b|rush\b|interception|fumble|punt|kick|blocked|return)/i.exec(s),w=m&&key(m[1]);first='?';
    if(w){const T=[...E.values()].filter(x=>x.tm===String((td.team||{}).id||x.tm)),I=/^([a-z])\.?\s*(.+)$/i.exec(m[1].trim()),A=T.filter(x=>x.k===w),B=A.length||!/^[a-z]\./i.test(m[1].trim())?A:T.filter(x=>x.k[0]===I[1].toLowerCase()&&x.k.endsWith(key(I[2])));if(B.length===1)first=B[0].id}}
  return {E,first,final,at:Date.now()}}
const lead=v=>{const m=/^-?\d+(\.\d+)?/.exec(String(v??''));return m?+m[0]:null};
const pick=(x,gs,l)=>{for(const k of Object.keys(x.g))if((!gs||gs.includes(k))&&x.g[k][l]!=null){const v=lead(x.g[k][l]);if(v!=null)return v}return null};
const add=(...a)=>a.some(v=>v==null)?null:a.reduce((p,q)=>p+q,0);
const NBA={pts:x=>pick(x,0,'PTS'),reb:x=>pick(x,0,'REB'),ast:x=>pick(x,0,'AST'),'3pm':x=>pick(x,0,'3PT'),stl:x=>pick(x,0,'STL'),blk:x=>pick(x,0,'BLK'),pra:x=>add(NBA.pts(x),NBA.reb(x),NBA.ast(x))};
const fb=(gp,l)=>x=>pick(x,[gp],l)??(Object.keys(x.g).length?0:null);
const NFL={'pass yds':fb('passing','YDS'),'rush yds':fb('rushing','YDS'),'rec yds':fb('receiving','YDS'),receptions:fb('receiving','REC'),rec:fb('receiving','REC'),'pass tds':fb('passing','TD'),'pass td':fb('passing','TD'),'pass att':x=>{const m=/\/(\d+)/.exec(String((x.g.passing||{})['C/ATT']||''));return m?+m[1]:null},completions:x=>lead((x.g.passing||{})['C/ATT'])};
const STATS={nba:NBA,wnba:NBA,cbb:NBA,nfl:NFL,cfb:NFL,nhl:{sog:x=>pick(x,0,'S'),goals:x=>pick(x,0,'G'),assists:x=>pick(x,0,'A'),points:x=>add(pick(x,0,'G'),pick(x,0,'A')),saves:x=>pick(x,['goalies'],'SV')},
  mlb:{ks:x=>pick(x,['pitching'],'K'),strikeouts:x=>pick(x,['pitching'],'K'),outs:x=>{const m=/^(\d+)(?:\.([012]))?$/.exec((x.g.pitching||{}).IP||'');return m?m[1]*3+ +(m[2]||0):null},hits:x=>pick(x,['batting'],'H'),hr:x=>pick(x,['batting'],'HR'),rbi:x=>pick(x,['batting'],'RBI'),runs:x=>pick(x,['batting'],'R')}};
/* a player in a box score: by ESPN id, else by a full name that fits exactly one player */
function who(B,b){if(b.aid&&B.E.has(String(b.aid)))return B.E.get(String(b.aid));const k=key(b.player),A=[...B.E.values()].filter(x=>x.k===k);return A.length===1?A[0]:null}
const tds=x=>{let n=0;for(const k of['rushing','receiving','kickreturns','puntreturns','interceptions','defensive','fumbles'])n+=lead((x.g[k]||{}).TD)||0;return n};
async function readBox(o){o.bx=Date.now();const fin=o.st==='post';try{live.box.set(o.i,parseBox(await get(o.p+'/summary?event='+o.i),fin));live.emit()}catch(e){if(fin)o.bxn=(o.bxn||0)+1}}
function boxes(now){const W=new Map();for(const w of live.want){const i=String(w.i);W.set(i,Math.max(W.get(i)||0,w.pri||0))}
  const L=[];for(const [i,pri] of W){const o=live.games.get(i);if(!o||!STATS[o.s]||now-(o.bx||0)<BOX)continue;const B=live.box.get(i);
    if(o.st==='in'||(o.st==='post'&&!o.off&&!(B&&B.final)&&(o.bxn||0)<3))L.push({o,pri})}
  const busy=[...live.games.values()].filter(o=>now-(o.bx||0)<BOX).length;
  L.sort((a,b)=>b.pri-a.pri||(a.o.bx||0)-(b.o.bx||0));for(const x of L.slice(0,Math.max(0,MAXBOX-busy)))readBox(x.o)}

/* ---------------------------------------------------------------- one beat a second */
function beat(){if(document.hidden)return;const now=Date.now();
  for(const o of live.games.values())if(o.p&&!PT.has(o.p)&&Math.abs(ms(o.t)-now)<108e6)PT.set(o.p,{at:0});
  const D=[...PT].filter(([p,S])=>!S.busy&&now-S.at>=due(p,now)*(S.bad?Math.min(8,2**S.bad):1)),own=p=>[...live.games.values()].some(o=>o.p===p&&o.s===live.home);
  D.sort((a,b)=>own(b[0])-own(a[0])||(due(a[0],now)-due(b[0],now)));for(const [p,S] of D.slice(0,2))readBoard(p,S,now);      // two leagues a second at most
  if(live.mode==='live')boxes(now);tick()}
const idle=f=>g.requestIdleCallback?g.requestIdleCallback(f,{timeout:1500}):setTimeout(f,350);
async function start(sport){if(live.started)return;live.started=1;if(!await allowed())return;live.home=sport||'';await new Promise(r=>requestAnimationFrame(()=>idle(r)));beat();setInterval(beat,1e3);document.addEventListener('visibilitychange',beat)}

/* ---------------------------------------------------------------- a logged pick against the running game: display only, never a grade */
const REG={nba:[4,720],wnba:[4,600],cbb:[2,1200],nfl:[4,900],cfb:[4,900],nhl:[3,1200]};
function share(o){if(o.st==='post')return 1;const n=o.pd||1,R=REG[o.s];
  if(o.s==='mlb'){const m=/^(top|mid|bot|end)/i.exec(o.d),h=m?{top:0,mid:.5,bot:.5,end:1}[m[1].toLowerCase()]:0;return Math.min(1,(n-1+h+(/^(top|bot)/i.test(o.d)?(o.outs||0)/6:0))/9)}
  if(o.s==='soccer'){const c=o.ck2?secs(o):/^HT|half/i.test(o.d)?2700:lead(o.d)*60;return c?Math.min(1,c/5400):null}
  if(!R)return null;if(n>R[0])return 1;const c=o.ck2?secs(o):/half|end/i.test(o.d)?0:null;return c==null?null:Math.min(1,((n-1)*R[1]+R[1]-c)/(R[0]*R[1]))}
const F1=x=>+x.toFixed(1);
function count(v,b,o,unit){const over=b.sd!=='under',L=b.ln,fin=o.st==='post',pct=Math.max(0,Math.min(1,v/(L||1))),txt=`${F1(v)} of ${F1(L)}${unit||''}`;
  if(over?v>L:v>L)return {k:over?'CASHED':'MISSED',pct,txt,ok:over};
  if(fin)return v===L?{k:'PUSH',pct,txt}:{k:over?'MISSED':'CASHED',pct,txt,ok:!over};
  const s=share(o);if(s==null||s<.05)return {k:'',pct,txt,ok:!over};
  const pace=s>=1?v:v/s,on=over?pace>L:pace<L;return {k:on?'ON PACE':'TRAILING',pct,txt:txt+` · pace ${F1(pace)}`,ok:on}}
/* {k: badge or '', txt, pct 0..1, ok}. null = nothing to say yet; k '?' = ESPN has no answer for this player */
function status(b,o){if(!o||o.st==='pre'||o.off)return null;const fin=o.st==='post';
  if(b.m==='td'||b.m==='prop'){const B=live.box.get(String(o.i)),x=B&&who(B,b);if(!B){if(b.saved!=null&&b.m==='prop'&&live.mode!=='live'&&!fin)return {...count(b.saved,b,o),k:''};return null}
    if(fin&&!B.final)return null;
    if(b.m==='td'){if(b.first){if(B.first==null)return fin?{k:'MISSED',txt:'No touchdown in the game'}:{k:'',txt:'No touchdown yet'};if(B.first==='?')return {k:'?',txt:'First scorer unclear'};
        const me=x?x.id===B.first:b.aid?String(b.aid)===B.first:null;return me==null?{k:'?',txt:'Not in the box score'}:me?{k:'CASHED',txt:'Scored first',ok:1,pct:1}:{k:'MISSED',txt:'Someone else scored first'}}
      const n=x?tds(x):0;return n?{k:'CASHED',txt:n>1?n+' touchdowns':'Touchdown',ok:1,pct:1}:fin?x?{k:'MISSED',txt:'No touchdown'}:{k:'?',txt:'Not in the box score'}:{k:'',txt:'No touchdown yet'}}
    if(!x)return {k:'?',txt:fin?'Not in the box score':'No stats yet'};if(x.dnp&&fin)return {k:'?',txt:'Did not play'};
    const f=(STATS[o.s]||{})[String(b.stat).toLowerCase()],v=f?f(x):null;return v==null?{k:'?',txt:f?'No stats yet':'Not in ESPN’s box score'}:count(v,b,o)}
  if(fin&&b.m==='ml'&&(o.a.w||o.h.w)&&(b.sd==='home'||b.sd==='away')){const w=!!(b.sd==='home'?o.h.w:o.a.w);return {k:w?'CASHED':'MISSED',txt:'Final',ok:w,pct:1}}
  const g_=o.s==='tennis'&&b.m!=='ml',a=num(g_?o.a.gm:o.a.sc),h=num(g_?o.h.gm:o.h.sc);if(a==null||h==null)return null;
  if(b.m==='total')return b.ln==null?null:count(a+h,b,o);
  if(b.m!=='spread'&&b.m!=='ml')return null;
  if(b.sd==='draw'){const lv=a===h;return fin?{k:lv?'CASHED':'MISSED',txt:'Final',ok:lv,pct:1}:{k:lv?'ON PACE':'TRAILING',txt:lv?'Level':Math.abs(a-h)+' apart',ok:lv,pct:lv?1:.3}}
  if(b.sd!=='home'&&b.sd!=='away')return null;
  const sp=b.m==='spread',m=b.sd==='home'?h-a:a-h,need=sp?m+(b.ln||0):m,by=F1(Math.abs(need)),pct=Math.max(.04,Math.min(1,.5+need/30));
  if(fin)return need===0&&(sp||o.s!=='soccer')?{k:'PUSH',txt:'Final',pct}:{k:need>0?'CASHED':'MISSED',txt:need>0?'by '+by:'by '+by,ok:need>0,pct};
  return {k:need>0?(sp?'COVERING':'LEADING'):need<0?'TRAILING':'LEVEL',txt:need===0?(sp?'On the number':'Tied'):'by '+by,ok:need>0,pct}}

/* write new HTML into what is on screen without redrawing it: only text, classes and rows that changed are touched, so nothing flickers,
   open cards stay open and the keyboard keeps its place */
function one(x,y){if(x.nodeType!==y.nodeType||x.nodeName!==y.nodeName||(x.id||'')!==(y.id||'')){x.replaceWith(y);return}
  if(x.nodeType!==1){if(x.data!==y.data)x.data=y.data;return}
  for(const a of [...y.attributes])if(!(a.name==='open'&&x.nodeName==='DETAILS')&&x.getAttribute(a.name)!==a.value)x.setAttribute(a.name,a.value);
  for(const a of [...x.attributes])if(!y.hasAttribute(a.name)&&a.name!=='data-nx'&&!(a.name==='open'&&x.nodeName==='DETAILS'))x.removeAttribute(a.name);
  kids(x,y)}
function kids(a,b){const A=[...a.childNodes],B=[...b.childNodes];for(let i=0;i<Math.max(A.length,B.length);i++)if(!A[i])a.appendChild(B[i]);else if(!B[i])A[i].remove();else one(A[i],B[i])}
const morph=(el,html)=>{const t=document.createElement('template');t.innerHTML=html;kids(el,t.content)};
const flash=t=>t&&t.fx&&Date.now()-t.fx<2600?t.fn%2?' fsh':' fsh fsb':'';
g.WRL={live,start,clock,secs,status,morph,one,flash,key,parseBox};
})(window);
