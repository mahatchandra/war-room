/* live.js · the Live Engine, shared by the 10 sport pages and the Hub. Display only: it reads ESPN's free public scoreboard and box score in
   the viewer's browser, keeps them in memory and shows them. It never computes, changes, saves or grades a pick.
   - Scoreboards, for every score on the page: a league with a game in progress about every 15 seconds (college basketball's file is seven
     times the size of the others: every 20 on its own page, 30 on other sports' pages), one with a game starting within half an hour every 45,
     within two hours every 60, any other every 10 minutes.
   - A live game that is on screen, in a card or in the ticker: its own small scoreboard file about every 12 seconds. It is ESPN's freshest.
   - Games nobody saved: each league in season is read when the page opens and every 10 minutes, and a game the saved files do not hold is added. A
     paused or off-season page therefore shows the same live games as every other. Minor ones are marked quiet (q) and stay off other pages' score bar.
   - Box scores, for player stats: a live game with a logged prop, touchdown pick or parlay leg, about every 14 seconds while on screen,
     every minute while not or while the game stands still. Three files at once at most. An error doubles the wait for that file; a "too many requests" answer stops everything
     for half a minute, then longer. Waits vary by a tenth so that they do not bunch up.
   - Clocks: one timer a second moves every running clock, and each read sets it to ESPN's. A clock stops at a timeout, halftime, end of a
     period, review, delay or shootout, and when ESPN's clock has not moved for ten seconds. It never passes 0:00 or runs more than 30 seconds alone.
   - Two sources can disagree. The one further along in the game wins; an older one cannot turn a clock or a score back. A step back by the
     source that is ahead, or one that lasts, is ESPN's own correction and is shown.
   - A live game that has not been read for 25 seconds shows SYNC and its age.
   - Hidden tab: no reads and no timers. On return everything live is read again at once.
   - A page that may not reach ESPN (a Claude artifact) keeps its saved scores and says so. */
(function(g){
'use strict';
const HOST='https://site.api.espn.com/apis/site/v2/sports/',LIVE=15e3,SOON=45e3,NEAR=6e4,IDLE=6e5,ONE=12e3,BOX=14e3,BOXOFF=6e4,MAXRUN=3,ALONE=30,STALE=25e3,HEAVY=600;
const num=x=>x===''||x==null||isNaN(+x)?null:+x,ms=v=>g.SuiteTime?SuiteTime.parse(v):Date.parse(v);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const {key,parseBox}=g.WRF,SRC=(document.currentScript||{}).src||'';
const live={mode:'saved',at:null,t0:0,want:[],box:new Map(),games:new Map(),subs:[],
  add(gs){for(const x of gs)if(!this.games.has(x.i))this.games.set(x.i,x);else{const o=this.games.get(x.i);for(const k in x)if(o[k]==null)o[k]=x[k]}},
  /* the newest saved list over what is on screen: marks, ranks, seeds and logos are taken over; a score the page has read itself stays */
  sync(gs){for(const x of gs){const o=this.games.get(x.i);if(!o){if(x.st==='in'&&Date.now()-ms(x.t)>216e5)continue;this.games.set(x.i,x);continue}if(o===x)continue;if(!x.q)delete o.q;
      for(const k of['pk','rs'])if(x[k])o[k]=x[k];else delete o[k];for(const k of['rd','k','nt','ln','ou','tv'])if(x[k]!=null)o[k]=x[k];for(const k in x)if(o[k]==null&&k!=='q'&&k!=='off')o[k]=x[k];
      for(const s of['a','h'])for(const k in x[s]||{})if(o[s]&&(o[s][k]==null||['ap','cp','sd','cf','lg'].includes(k)))o[s][k]=x[s][k];if(!o.seen){o.st=x.st;o.d=x.d}}},
  on(f){this.subs.push(f)},/* the screen is brought up to date at most every 0.7 seconds, however many files arrive */
  emit(){if(this._t)return;this._t=setTimeout(()=>{this._t=0;this._e=Date.now();for(const f of this.subs)try{f()}catch(e){console.warn(e)}},Math.max(60,700-(Date.now()-(this._e||0))))}};
const Q={'football/college-football':'groups=80&limit=200&','basketball/mens-college-basketball':'groups=50&limit=400&'};

/* may this page reach ESPN? A Claude page's own content rules are read first, so a blocked page logs no errors */
async function allowed(){
  if(g.WR_POLL===false)return false;
  if(/(^|\.)(claudeusercontent\.com|claude\.ai)$/.test(location.hostname)||!/^https?:$/.test(location.protocol)){
    try{const r=await fetch(location.href.split('#')[0],{method:'HEAD',cache:'no-store'}),c=r.headers.get('content-security-policy');if(!c)return false;
      const m=/(?:^|;)\s*connect-src([^;]*)/i.exec(c)||/(?:^|;)\s*default-src([^;]*)/i.exec(c);return !m||/\*(\s|$)|site\.api\.espn\.com|https:(\s|$)/.test(m[1])}catch(e){return false}}
  const mt=document.querySelector('meta[http-equiv="Content-Security-Policy" i]');if(mt&&/connect-src/i.test(mt.content)&&!/espn\.com|https:(\s|;|$)|\*/.test(mt.content))return false;
  return true}
/* one file: read and taken apart by feed.js in the background. Answers {ok:0} for any failure, never throws */
let WK=null,RN=0,GEN=0,RUNS=0,COOL=0,HOT=0;const WAIT=new Map(),HERE=new Set();
function worker(){if(WK!==null)return WK;WK=0;try{WK=new Worker(SRC.replace(/live\.js/,'feed.js'));WK.onmessage=e=>{const f=WAIT.get(e.data.n);WAIT.delete(e.data.n);f&&f(e.data)};
    WK.onerror=()=>{WK=0;for(const f of WAIT.values())f({ok:0,code:0});WAIT.clear()}}catch(e){WK=0}return WK}
function get(u,k,ids,fin,s,p){const n=++RN,q={n,u:HOST+u,k,ids,fin,s,p},w=worker();if(w)return new Promise(r=>{WAIT.set(n,r);w.postMessage(q);setTimeout(()=>{if(WAIT.delete(n))r({ok:0,code:0})},15e3)});
  const c=new AbortController(),t=setTimeout(()=>c.abort(),12e3);HERE.add(c);return g.WRF.read(q,c.signal).catch(()=>({ok:0,code:0})).finally(()=>{clearTimeout(t);HERE.delete(c)})}
function drop(){GEN++;RUNS=0;if(WK)WK.postMessage({stop:1});for(const c of HERE)c.abort();HERE.clear();for(const f of WAIT.values())f({ok:0,code:-1});WAIT.clear()}
const jit=x=>x*(.9+Math.random()*.2);
/* "too many requests": nothing is asked for a while, each time longer */
function said(r){if(r.code===429){if(Date.now()>=COOL){HOT=Math.min(4,HOT+1);COOL=Date.now()+jit(3e4*2**(HOT-1))}}else if(r.ok&&Date.now()>COOL)HOT=0;return r}

/* ---------------------------------------------------------------- the clock */
const RUN=/IN_PROGRESS|FIRST_HALF|SECOND_HALF|OVERTIME|EXTRA_TIME/,STOP=/time ?out|end ?(of )?(period|game|half|quarter)|stoppage|challenge|review|two.?minute|delay|suspen|shoot ?out|intermission/i;
const mmss=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
function setClock(o,st,last,now){const ty=st.type||{},sd=String(ty.shortDetail||''),v=num(st.clock),up=o.s==='soccer'?1:o.s==='ufc'?0:-1,p=o.ck2;
  if(o.st!=='in'||v==null||o.s==='mlb'||o.s==='tennis'){o.ck2=null;return}
  const m=/^\d+:\d\d(?:\.\d)? - (.+)$/.exec(sd)||/^\d+(?:\.\d+)? - (.+)$/.exec(sd),dc=String(st.displayClock||'');
  const sfx=up<0?m&&m[1]:up>0?'':'R'+(st.period||1);
  if(!RUN.test(ty.name||'')||STOP.test(ty.name||'')||(up<0&&!m)||(up>0&&/\+/.test(dc))||/^S\/?O$/i.test(sfx||'')){o.ck2=null;return}   // halftime, end of period, delay, shootout, added time: ESPN's own words
  const same=p&&Math.floor(p.v)===Math.floor(v)&&p.per===st.period,hold=STOP.test(last||''),dir=up||(p&&p.per===st.period&&!same?Math.sign(v-p.v):p?p.dir:0);
  if(same&&!hold&&now-p.at<1e4){p.sfx=sfx;return}                                                    // the same file again: the clock goes on from where it was
  o.ck2={v,at:same?p.at:now,per:st.period,dir,sfx,run:!!dir&&!same&&!hold}}
function secs(o,now){const c=o.ck2;if(!c)return null;const d=c.run?Math.min(ALONE,Math.max(0,((now||Date.now())-c.at)/1e3)):0;return c.dir<0?Math.max(0,Math.ceil(c.v-d)):Math.floor(c.v+d)}
const ckText=o=>{const s=secs(o);return s==null?'':mmss(s)};
/* how long ago a live game was last read, once that is too long */
const age=o=>{if(o.st!=='in'||live.mode!=='live')return'';const a=Date.now()-(o.seenAt||live.t0);return a<STALE?'':'SYNC '+(a<6e4?Math.floor(a/1e3)+'s':Math.floor(a/6e4)+'m')};
/* the state of a game as text; a running clock and the SYNC tag sit in their own elements so that the one-second timer rewrites that text and nothing else */
const clock=o=>{if(live.mode!=='live'||o.st!=='in')return esc(o.d);const a=age(o);return (o.ck2?`<span class="ck" data-ck="${esc(o.i)}">${ckText(o)}</span>${o.ck2.sfx?' '+esc(o.ck2.sfx):''}`:esc(o.d))+`<i class="sy" data-sy="${esc(o.i)}"${a?'':' hidden'} title="Waiting for ESPN">${a}</i>`};
function tick(){for(const e of document.querySelectorAll('[data-ck],[data-sy]')){const o=live.games.get(e.dataset.ck||e.dataset.sy);if(!o)continue;
    if(e.dataset.sy){const a=age(o);if(e.textContent!==a)e.textContent=a;if(e.hidden!==!a)e.hidden=!a;continue}
    const t=ckText(o),n=e.firstChild;if(t&&n&&n.data!==t)n.data=t}}

/* ---------------------------------------------------------------- scoreboards */
const etDay=t=>new Date(t).toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,'');
/* where a reading stands in the game, against what is shown: 1 further, 0 level, -1 behind */
const RK={pre:0,in:1,post:2},tot=c=>c.competitors.reduce((q,x)=>q+(num(x.score)||0),0);
function cmp(o,r,c){const a=RK[r.st]-RK[c.st]||r.per-c.per;if(a)return Math.sign(a);if(r.v!=null&&c.v!=null&&Math.floor(r.v)!==Math.floor(c.v))return (r.v>c.v?1:-1)*(o.s==='soccer'?1:-1);return Math.sign(r.sum-c.sum)}
/* may this reading be shown? src: 'one' and 'all' are the scoreboard, 'sum' the box score, which runs some seconds behind */
function newer(o,r,src,now){const c=o.cur,b=o.bk||(o.bk={});o.seenAt=now;if(!c||o.s==='ufc'||o.s==='tennis')return true;const d=cmp(o,r,c);
  if(d<0){if(c.src===src)return true;                                                   // the source on screen took it back itself: a correction
    if(!b[src]||b[src]<c.at){b[src]=now;return now-c.at>45e3}                           // the first time this source is behind: it is probably just later
    return now-b[src]>8e3&&(src!=='sum'||now-c.at>3e4)}                                 // still behind, and nothing has moved since: a correction too
  b[src]=0;
  if(src==='sum'&&d>0&&r.st===c.st&&r.per===c.per&&o.ck2&&o.ck2.run&&now-c.at<3e4){const s=secs(o,now);if(o.ck2.dir<0?r.v>s+1:r.v<s-1)return false}   // older than the clock on screen
  return true}
function patch(L,src,now){now=now||Date.now();let any=0;for(const c of L){const o=live.games.get(String(c.id));if(!o)continue;any++;
    const st=c.status||{},ty=st.type||{},sit=c.situation||null,was=o.st,known=o.seen,r={st:ty.state||o.st,per:st.period||0,v:o.s==='mlb'?null:num(st.clock),sum:tot(c),src,at:now};
    if(o.s==='mlb')r.per=r.per*2+(/^(bot|end)/i.test(ty.shortDetail||'')?1:0);
    if(!newer(o,r,src,now))continue;if(!o.cur||cmp(o,r,o.cur))o.mv=now;o.cur=r;o.seen=1;
    o.st=r.st;if(/POSTPONED|CANCELED|FORFEIT/.test(ty.name||'')){o.st='post';o.off=ty.description||'Postponed'}
    o.pd=st.period||0;o.sn=ty.name||'';o.d=o.st==='pre'?'':String(ty.shortDetail||'').replace(/^0?(\d+:\d+) - /,'$1 ');if(c.date)o.t=c.date;
    if(o.s==='mlb'&&o.st==='in'){if(src!=='sum'&&sit&&num(sit.outs)!=null)o.outs=+sit.outs;if(o.outs!=null)o.d+=` · ${o.outs} ${o.outs===1?'out':'outs'}`}
    for(const x of c.competitors||[]){const id=String(x.id),t=x.homeAway==='home'?o.h:x.homeAway==='away'?o.a:[o.h,o.a].find(z=>z.id===id);if(!t)continue;
      let sc=x.score;const P=(x.linescores||[]).map(z=>num(z.value)).filter(z=>z!=null);
      if(o.s==='tennis'){sc=String((x.linescores||[]).filter(z=>z.winner).length);t.gm=P.reduce((a,b)=>a+b,0);t.set=P[P.length-1]??0;t.sv=x.possession===true?1:0}
      if(o.s==='ufc')sc=null;
      if(o.st!=='pre'&&sc!=null){if(known&&was==='in'&&t.sc!=null&&t.sc!==''&&t.sc!==sc)t.fx=now,t.fn=(t.fn||0)+1;t.sc=sc}t.w=x.winner?1:0}
    if(o.s==='tennis'&&o.st==='in')o.d=`Set ${o.pd||1} · ${o.a.set??0}-${o.h.set??0}`;
    if(src!=='sum'||o.st!=='in')o.fb=o.st==='in'&&(o.s==='nfl'||o.s==='cfb')&&sit&&(sit.possession||sit.downDistanceText)?{pos:String(sit.possession||''),dn:sit.shortDownDistanceText||'',at:sit.possessionText||'',rz:sit.isRedZone===true}:null;
    setClock(o,st,src==='sum'?c.last:(sit||{}).last,now)}
  if(any){live.mode='live';live.at=now}return any}
const PT=new Map();                                                     // league path -> when it was read, and how it went
function due(p,now){let d=IDLE;const S=PT.get(p);for(const o of live.games.values()){if(o.p!==p||o.off)continue;const t=ms(o.t);if(o.q&&o.s!==live.home){if(o.st==='in')d=Math.min(d,NEAR);continue}if(o.st==='in')return S&&S.kb>HEAVY&&live.home?(o.s===live.home?2e4:3e4):LIVE;
    if(o.st==='pre'&&now-t<216e5){if(t-now<18e5)d=Math.min(d,SOON);else if(t-now<72e5)d=Math.min(d,NEAR)}}return d}
/* the game days still open for a league, one request each (ESPN takes one day at a time) */
function days(p,now,wide,base){if(/^(mma|tennis)\//.test(p))return[''];const D=[...new Set([...live.games.values()].filter(o=>o.p===p&&!o.off&&(o.st==='in'||(o.st==='pre'&&(wide?Math.abs(ms(o.t)-now)<216e5:ms(o.t)-now<18e5&&now-ms(o.t)<216e5)))).map(o=>etDay(ms(o.t))))];
  if(wide&&base){const h=+new Date(now).toLocaleString('en-US',{timeZone:'America/New_York',hour:'2-digit',hourCycle:'h23'});for(const t of[now,h<4?now-864e5:0,h>=18?now+864e5:0])if(t&&!D.includes(etDay(t)))D.push(etDay(t))}
  D.sort();return D.slice(0,3).map(d=>'dates='+d)}
async function readBoard(p,S,now){S.busy=1;const wide=!S.ok||now-(S.wide||0)>IDLE*.85,G=GEN,ids=[...live.games.values()].filter(o=>o.p===p).map(o=>String(o.i));
  const R=await Promise.all(days(p,now,wide,S.s).map(d=>get(p+'/scoreboard?'+(Q[p]||'')+d,'all',ids,0,S.s,p).then(said)));if(G!==GEN)return;
  if(R.every(r=>r.ok)){S.ok=1;S.bad=0;if(wide)S.wide=now;if(R.length)S.kb=Math.max(...R.map(r=>r.kb||0))}else S.bad=Math.min(4,(S.bad||0)+1);
  for(const r of R)if(r.ok){for(const x of r.nw||[])if(!live.games.has(x.i))live.games.set(x.i,x);patch(r.c,'all')}
  if(live.mode!=='live'&&S.ok&&[...PT.values()].every(x=>x.ok)){live.mode='live';live.at=Date.now()}      // nothing on anywhere is an answer too
  S.busy=0;S.next=Date.now()+jit(due(p,Date.now())*(S.bad?2**S.bad:1));live.emit()}

/* ---------------------------------------------------------------- box scores */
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
/* the games on screen: cards and picks carry data-eye="game id"; the ticker says which of its tiles are in view */
const EYE=new Set();let IO=null,TV=[],TVA=0;
function look(){if(!g.IntersectionObserver)return;IO=IO||new IntersectionObserver(L=>{for(const e of L)e.isIntersecting?EYE.add(e.target):EYE.delete(e.target)},{rootMargin:'100px 0px'});
  for(const e of document.querySelectorAll('[data-eye]:not([data-ey])')){e.setAttribute('data-ey','');IO.observe(e)}}
function seen(){const s=new Set();for(const e of EYE)if(e.isConnected)s.add(e.dataset.eye);else{EYE.delete(e);IO.unobserve(e)}return s}
async function readOne(o,k){const G=GEN,sum=k==='sum',fin=o.st==='post';o[sum?'bx':'ox']=Date.now()+jit(2e3)-2e3;RUNS++;
  const r=said(await get(o.p+(sum?'/summary?event=':'/scoreboard/')+o.i,k,sum?null:[String(o.i)],fin));if(G!==GEN)return;RUNS--;
  if(!r.ok){const b=sum?'bb':'ob';o[b]=Math.min(4,(o[b]||0)+1);if(sum&&fin)o.bxn=(o.bxn||0)+1;return}
  if(sum){o.bb=0;const was=live.box.get(o.i);if(was&&was.sig===r.box.sig&&was.final===r.box.final)r.box.at=was.at;live.box.set(o.i,r.box);for(const c of r.c)c.id=o.i}else o.ob=0;
  patch(r.c,k);live.emit()}
function games(now){const W=new Map(),S=seen(),L=[];for(const w of live.want){const i=String(w.i);W.set(i,Math.max(W.get(i)||0,w.pri||0))}
  if(now-TVA>2500){TVA=now;TV=live.peek?live.peek():[]}
  const old=(at,x,bad)=>now-(at||0)>=x*(bad?2**bad:1);
  for(const i of new Set([...S,...TV,...W.keys()])){const o=live.games.get(i);if(!o||!o.p||o.off||!o.seen)continue;const v=S.has(i),on=o.st==='in',B=live.box.get(i);
    if(on&&(v||TV.includes(i)&&now-(o.seenAt||0)>9e3)&&o.s!=='ufc'&&o.s!=='tennis'&&old(o.ox,ONE,o.ob))L.push({o,k:'one',r:v?3:2,at:o.ox||0});
    if(W.has(i)&&STATS[o.s]&&(on?old(o.bx,v&&!(now-o.mv>3e4&&o.bx-o.mv>25e3)?BOX:BOXOFF,o.bb):o.st==='post'&&!(B&&B.final)&&(o.bxn||0)<3&&old(o.bx,BOX,o.bb)))L.push({o,k:'sum',r:(v?2.5:0)+W.get(i)/10,at:o.bx||0})}
  L.sort((a,b)=>b.r-a.r||a.at-b.at);for(const x of L.slice(0,Math.min(2,MAXRUN-RUNS)))readOne(x.o,x.k)}

/* ---------------------------------------------------------------- one beat a second, none while the tab is hidden */
let BT=0;
function beat(){if(document.hidden)return;const now=Date.now();look();
  for(const o of live.games.values())if(o.p&&!PT.has(o.p)&&Math.abs(ms(o.t)-now)<108e6)PT.set(o.p,{next:0});
  if(now>=COOL){const D=[...PT].filter(([p,S])=>!S.busy&&now>=S.next),own=p=>[...live.games.values()].some(o=>o.p===p&&o.s===live.home);
    D.sort((a,b)=>own(b[0])-own(a[0])||(due(a[0],now)-due(b[0],now)));for(const [p,S] of D.slice(0,2))readBoard(p,S,now);      // two leagues a second at most
    if(live.mode==='live'&&RUNS<MAXRUN)games(now)}
  tick()}
function wake(){clearInterval(BT);if(document.hidden){drop();for(const S of PT.values())S.busy=0;return}
  const now=Date.now();for(const [p,S] of PT)if(due(p,now)<=NEAR)S.next=0;for(const o of live.games.values())if(o.st==='in')o.ox=o.bx=0;        // back again: what is live is read now
  beat();BT=setInterval(beat,1e3)}
const idle=f=>g.requestIdleCallback?g.requestIdleCallback(f,{timeout:1500}):setTimeout(f,350);
async function start(sport){if(live.started)return;live.started=1;if(!await allowed())return;live.home=sport||'';if(g.WRS)for(const b of WRS.boards(live.home))if(!PT.has(b.p))PT.set(b.p,{next:0,s:b.s});await new Promise(r=>requestAnimationFrame(()=>idle(r)));live.t0=Date.now();document.addEventListener('visibilitychange',wake);wake()}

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
  for(const a of [...x.attributes])if(!y.hasAttribute(a.name)&&a.name!=='data-nx'&&a.name!=='data-ey'&&!(a.name==='open'&&x.nodeName==='DETAILS'))x.removeAttribute(a.name);
  kids(x,y)}
function kids(a,b){const A=[...a.childNodes],B=[...b.childNodes];for(let i=0;i<Math.max(A.length,B.length);i++)if(!A[i])a.appendChild(B[i]);else if(!B[i])A[i].remove();else one(A[i],B[i])}
const morph=(el,html)=>{const t=document.createElement('template');t.innerHTML=html;kids(el,t.content)};
const flash=t=>t&&t.fx&&Date.now()-t.fx<2600?t.fn%2?' fsh':' fsh fsb':'';
g.WRL={live,start,clock,secs,status,morph,one,flash,key,parseBox,patch,age,tick};
})(window);
