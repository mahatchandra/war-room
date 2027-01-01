/* picks.js · war room UI (identical copy in every sport page). Reads dash.json (written by suite_core.dash, unchanged) and war.json (suite_war.py).
   Layer 1: Top Board, every LOCK / PLAY of the sport, game lines and props together, best EV first, at most two a game (three on a slate of
   three games or fewer). Layer 2: every game in start order with its lines, the model's own number and its props. Then parlays, then
   Engine Details. Picks, EV, tiers and stakes are read, never computed: the helpers below are the live page's own. No writes. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const CONF=(()=>{try{return JSON.parse(($('conf')||{}).textContent||'{}')}catch(e){return{}}})();
const T=Object.assign({top:'Top Plays',props:'Player Props',parlays:'Recommended Parlays',slate:'Full Slate',matchup:'@',
  winner:'Winner',spread:'Spread',total:'Total',none:'No games on today’s slate.'},CONF.text||{});
const EV_GATE=0.02,PARLAY_MAX=0.5,PARLAY_DAY=1.0,PROP_SPORTS=['nba','wnba','nfl','nhl','mlb'];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=x=>x===''||x==null||isNaN(+x)?null:+x;
const pct0=x=>x==null?'–':Math.round(x*100)+'%';
const amS=a=>a==null||a===''||isNaN(+a)?'–':(+a>0?'+'+Math.round(+a):'−'+Math.abs(Math.round(+a)));
const d2a=d=>{d=num(d);if(!d||d<=1)return null;return d>=2?Math.round((d-1)*100):Math.round(-100/(d-1))};
const a2d=a=>{a=num(a);if(a==null||Math.abs(a)<100)return null;return a>0?1+a/100:1+100/-a};
const priceOf=r=>{const p=num(r.price);return p!=null&&Math.abs(p)>=100?p:d2a(r.dec)};
const decOf=r=>{const d=num(r.dec);if(d&&d>1)return d;return a2d(priceOf(r))};
const u2=u=>(+u).toFixed(2)+'u';
/* Times show in the viewer's own time zone with its short name (suite-motion.js SuiteTime); *_utc values without a zone are UTC. */
const utcS=s=>{s=String(s||'');return s&&!/(Z|[+-]\d\d:?\d\d)$/.test(s)&&/^\d{4}-\d\d-\d\dT/.test(s)?s+'Z':s};
const ptT=s=>{if(!s)return'';try{return window.SuiteTime?SuiteTime.time(utcS(s)):new Date(utcS(s)).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZoneName:'short'})}catch(e){return String(s)}};
const ptD=s=>{if(!s)return'';try{return window.SuiteTime?SuiteTime.dateTime(utcS(s)):new Date(utcS(s)).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'})}catch(e){return String(s)}};
const dayL=d=>{try{const [y,m,dd]=String(d).split('-').map(Number);return new Date(Date.UTC(y,m-1,dd,12)).toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric',timeZone:'UTC'})}catch(e){return d}};
const todayPT=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Los_Angeles'});
// Quarter Kelly, the same rule as suite_core.stake_units: EV >= +2.0% only, 0.25 x Kelly, 1u = 1% bankroll, 0.25u steps, 0.25u to 2.0u
const kellyU=(p,d,ev)=>{p=num(p);d=num(d);if(p==null||!d||d<=1||p<=0||p>=1)return null;ev=num(ev)??(p*d-1);if(ev<EV_GATE)return null;
  const f=Math.max(0,(p*d-1)/(d-1));return Math.min(2,Math.max(0.25,Math.round(0.25*f/0.01/0.25)*0.25))};
const stakeOf=r=>num(r.stake_u)!=null?num(r.stake_u):kellyU(r.blend_p,decOf(r),r.ev);
const teams=r=>{const g=String(r.game||'');if(r.away&&r.home)return[r.away,r.home];if(g.includes('@'))return g.split('@');if(g.includes(' vs '))return g.split(' vs ');return['',g]};
const vs=String(CONF.matchup||T.matchup||'@');
const matchup=r=>{const [a,h]=teams(r);if(!a)return h;return String(r.game||'').includes(' vs ')||vs!=='@'?`${a} vs ${h}`:`${a} @ ${h}`};
const MK={ml:'ML',spread:'',total:'',moneyline:'ML'};
// display only: older ledger rows carry lines like "47.5000" / "0.0000"; show 47.5 / 0 (the CSV itself is untouched)
const trimZ=s=>String(s??'').replace(/(\d)\.(\d*?)0{3,}(?!\d)/g,(m,a,b)=>a+(b?'.'+b:''));
const lnS=x=>{const v=num(x);return v==null?trimZ(x):String(+v.toFixed(2))};
const isML=m=>m==='ml'||m==='moneyline';
const label=r=>{if(r.label)return trimZ(r.label);if(r.player)return `${r.player} ${r.side==='under'?'Under':'Over'} ${lnS(r.line)} ${statS(r.stat)}`.trim();
  const [a,h]=teams(r),s=r.side,who=s==='home'?h:s==='away'?a:s==='over'?'Over':s==='under'?'Under':s==='draw'?'Draw':s;
  const ln=r.line!==''&&r.line!=null&&!isML(r.market)?' '+(r.market==='spread'&&+r.line>0?'+':'')+lnS(r.line):'';
  return `${who||''}${isML(r.market)?' ML':''}${ln}`.trim()};
const STAT={pts:'Pts',reb:'Reb',ast:'Ast','3pm':'3PM',tpm:'3PM',pra:'PRA',stl:'Stl',blk:'Blk',sog:'SOG',shots:'SOG',goals:'Goals',
  points:'Points',saves:'Saves',hits:'Hits',tb:'Total Bases',k:'Ks',so:'Ks',hr:'HR',rbi:'RBI',runs:'Runs',pass_yds:'Pass Yds',
  rush_yds:'Rush Yds',rec_yds:'Rec Yds',rec:'Receptions',pass_td:'Pass TD',anytime_td:'Anytime TD',pass_att:'Pass Att',comp:'Completions'};
const statS=s=>STAT[String(s||'').toLowerCase()]||String(s||'').replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
const tierOf=r=>['LOCK','PLAY','HOLD'].includes(r.tier)?r.tier:num(r.ev)>0?'LEAN':'PASS';
const TN={LEAN:'Small edge',PASS:'No bet',HOLD:'Held',TARGET:'Model line'};
const isBet=r=>num(r.ev)!=null&&num(r.ev)>=EV_GATE&&(r.tier==='LOCK'||r.tier==='PLAY');
const badge=(t,txt)=>`<span class="tier ${esc(t)}">${esc(txt||TN[t]||t)}</span>`;
const gkey=r=>r.game_id||r.game;
// Parlay legs: every leg names its game ("NYR @ PHI"; "vs" where the page uses it). Props use the board's game key.
const legGame=l=>{let m='';const g=String(l.game||'');
  if(l.player||l.market==='prop')m=g.includes('@')?g.split('@').map(x=>x.trim()).join(' @ '):String(l.matchup||'');
  else if(l.away&&l.home)m=`${l.away} @ ${l.home}`;else m=String(l.matchup||(g.includes('@')?g.split('@').map(x=>x.trim()).join(' @ '):''));
  return vs!=='@'?m.replace(' @ ',' vs '):m};
// The correlated game-script ticket keeps one game and one total: legs from another game, or a second total line, are
// dropped and the ticket is re-priced (older dash.json files carried a third leg from the next game).
function oneGame(t){if(!t||t.kind!=='corr'||!Array.isArray(t.legs)||!t.legs.length)return t;
  const g0=gkey(t.legs[0]);let tot=0;const legs=t.legs.filter(l=>gkey(l)===g0&&(l.market!=='total'||!tot++));
  if(legs.length===t.legs.length)return t;if(legs.length<2)return null;
  const dp=t.legs.filter(l=>!legs.includes(l)).reduce((s,l)=>s*(num(l.p)||1),1),d=legs.reduce((s,l)=>s*num(l.dec),1);
  const hit=Math.min(0.99,(num(t.hit)??legs.reduce((s,l)=>s*num(l.p),dp))/dp),ev=hit*d-1;
  const sharp=t.priced!==false&&legs.every(l=>l.tier==='LOCK'||l.tier==='PLAY')&&ev>=EV_GATE,k=sharp?kellyU(hit,d,ev):null;
  return {...t,legs,n:legs.length,hit,pay_dec:d,pay_am:d2a(d),ev,badge:sharp?'SHARP +EV':'FUN / -EV',stake_u:k?Math.min(num(t.stake_u)||0,k,PARLAY_MAX):0}}
const art=n=>CONF.art&&CONF.art[n]?CONF.art[n]:'';
/* ---- suite UI 1.17: team logos, abbreviation pills, player headshots (art/assets.json, the artifact's own files) ---- */
const SPORT=String(CONF.sport||'').toLowerCase(),TEAM_SPORTS=['nba','nfl','nhl','mlb','wnba','cbb','cfb','soccer'],hasTL=TEAM_SPORTS.includes(SPORT),
  isInd=['ufc','tennis'].includes(SPORT),hasArt=hasTL||isInd; // UFC / tennis: fighters and players get headshots (or a country flag)
let AS={teams:{},players:{},flags:{}},NX={t:{},p:{}};
/* images 1.17.1: names are matched exactly first, then loosely (accents, punctuation, Jr./Sr./II dropped), so "Anthony
   Richardson Sr." finds "Anthony Richardson" and "Jonathan Lekkerimaki" finds "Lekkerimäki". Manifest: art/assets.json,
   kept current by the shared image step (suite_assets.py) that runs after each scheduled model run. */
const nk=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g,' ').replace(/[^a-z0-9]/g,'');
const indexAS=()=>{NX={t:{},p:{}};for(const k in AS.teams||{})NX.t[nk(k)]??=k;for(const k of [...Object.keys(AS.players||{}),...Object.keys(AS.flags||{})])NX.p[nk(k)]??=k};
const tK=n=>(AS.teams||{})[n]?n:NX.t[nk(n)]||n,pK=n=>(AS.players||{})[n]||(AS.flags||{})[n]?n:NX.p[nk(n)]||n;
const abbrOf=n=>{const a=(AS.teams[tK(n)]||{}).a;if(a)return a;n=String(n||'').trim();if(/^[A-Z0-9]{2,5}$/.test(n))return n;
  const w=n.replace(/[^A-Za-z ]/g,' ').split(/\s+/).filter(Boolean);return (w.length>1?w.map(x=>x[0]).join(''):n.slice(0,3)).slice(0,4).toUpperCase()};
const TL=(n,sz)=>{if(isInd&&n)return HS(n,'',sz?Math.round(sz*1.15):0);if(!hasTL||!n)return'';const t=AS.teams[tK(n)]||{},ab=t.a||(/^[A-Z]{2,4}$/.test(n)?n:'');
  return WRM.img({s:SPORT,kind:'team',id:idIn(t.f)||WRM.idOf(SPORT,'team',n),abbr:ab,name:n,src:t.f?'art/'+t.f:'',cls:'tl',w:sz||22,st:sz?`--ts:${sz}px`:''})};
const idIn=f=>(/(\d+)\.(?:png|webp)$/.exec(String(f||''))||[])[1]||'';   // the ESPN id is the name of the picture file
const HS=(pl,team,sz,id)=>{const k=pK(pl),f=(AS.players||{})[k],fl=(AS.flags||{})[k],x=((window.WR_HS||{})[pl])||'';
  if(/ Team$|^Team$/.test(pl)&&team)return TL(team,sz);
  return WRM.img({s:SPORT,kind:'player',id:id||idIn(f)||idIn(x)||WRM.idOf(SPORT,'player',pl),name:pl,src:f?'art/'+f:x,flag:fl?'art/'+fl:'',cls:'hs'+(!f&&!x&&fl?' hs-fl':''),w:sz||40,st:sz===0?'':`--hs:${sz||40}px`})};
const MU=(a,h,sep,sz)=>`<span class="mu">${TL(a,sz)}<span>${esc(a)}</span><span class="vs">${esc(sep)}</span>${TL(h,sz)}<span>${esc(h)}</span></span>`;
// search words for one card: names as shown plus the ESPN abbreviation where the art manifest has one
const DQ=(...xs)=>{const s=new Set();for(const x of xs)if(x){s.add(String(x));if(hasTL){const a=(AS.teams[tK(x)]||{}).a;if(a)s.add(a)}}return ` data-q="${esc([...s].join('|'))}"`};
const QG=g=>{const s=splitGame(g);return s?[s[0],s[1],s[0]+' @ '+s[1]]:g?[g]:[]};
const splitGame=g=>{g=String(g||'');const m=g.split(/\s+@\s+|@|\s+vs\.?\s+/);return m.length===2?[m[0].trim(),m[1].trim(),g.includes('vs')?'vs':'@']:null};


function propPick(r){
  const live=r.mode==='LIVE',side=r.side==='under'?'Under':'Over',ln=live?r.line:r.target_line;
  const p=num(live?r.blend_p:r.target_p),price=live?num(r.price):null,d=a2d(price),ev=live?num(r.ev):null;   // no price: no EV
  const t=live?tierOf(r):'TARGET';
  return {player:r.player,side,line:ln,stat:statS(r.stat),label:`${r.player} ${side} ${ln} ${statS(r.stat)}`,price,dec:d,p,ev,tier:t,live,
    stake:live&&isBet(r)?(num(r.stake_u)??kellyU(p,d,ev)):null,team:r.team||'',opp:r.opp||'',game:r.game||'',start_utc:r.start_utc||'',spot:r.spot||'',flag:r.flag||''};
}
function propBoard(D,today){
  const B=(D.extra||{}).dvp_props;return B&&isCur(D.slate_date)&&Array.isArray(B.rows)?B.rows.filter(r=>r&&r.player&&(r.mode!=='LIVE'||num(r.ev)>0)&&(r.mode==='LIVE'?r.line!=null:r.target_line!=null)).map(propPick):[];
}
function flipRow(r){
  const op=num(r.opp_price),p=num(r.blend_p);if(p==null)return null;
  const side={home:'away',away:'home',over:'under',under:'over'}[r.side];if(!side)return null;
  const q={...r,side,blend_p:1-p,ev:null,tier:'LEAN',label:'',price:op!=null&&Math.abs(op)>=100?op:'',dec:op!=null&&Math.abs(op)>=100?a2d(op):''};
  if(r.market==='spread'&&num(r.line)!=null)q.line=-num(r.line);
  return q;
}
function leanOf(rs,market){
  let xs=rs.filter(r=>r.market===market);if(!xs.length)return null;
  if(xs.length===1&&num(xs[0].blend_p)!=null&&num(xs[0].blend_p)<0.5){const f=flipRow(xs[0]);if(f)xs=[xs[0],f]}
  const bet=xs.filter(isBet).sort((a,b)=>num(b.ev)-num(a.ev))[0];
  return bet||xs.slice().sort((a,b)=>(num(b.blend_p)??0)-(num(a.blend_p)??0))[0];
}
const best=(rs,m)=>rs.filter(r=>r.market===m&&num(r.ev)!=null).sort((a,b)=>num(b.ev)-num(a.ev))[0];
function winnerOf(rs){
  const ml=rs.filter(r=>r.market==='ml'&&num(r.blend_p)!=null);
  if(ml.length){const b=ml.reduce((x,y)=>num(y.blend_p)>num(x.blend_p)?y:x);const [a,h]=teams(b);
    return {who:b.side==='home'?h:b.side==='away'?a:b.side==='draw'?'Draw':b.side,p:num(b.blend_p),r:b}}
  const sp=leanOf(rs,'spread');if(sp&&num(sp.line)!=null){const [a,h]=teams(sp);const mine=sp.side==='home'?h:a,oth=sp.side==='home'?a:h;
    return {who:num(sp.line)<0?mine:num(sp.line)>0?oth:mine,p:null,r:null,by:Math.abs(num(sp.line))}}
  return null;
}

/* what the run held back, and why (edge above the 10% sanity cap, Questionable players, unconfirmed goalies or injuries) */
function renderHeld(D,S,isToday){
  let el=$('held');if(!el){el=document.createElement('div');el.id='held';$('sec-top').append(el)}
  const WHY={ev_cap:'edge above 10%, more likely a mistake than value',unconfirmed:'not confirmed yet',questionable:'Questionable, held until confirmed active'};
  const H=!isToday?[]:S.filter(r=>r.tier==='HOLD').map(r=>[`${label(r)} · ${matchup(r)}`,r.unconfirmed&&r.unconfirmed.length?'Not confirmed: '+[].concat(r.unconfirmed).join(', '):WHY[r.hold_why]||r.hold_why||WHY.ev_cap])
    .concat(Object.values([...(Array.isArray(((D.extra||{}).dvp_props||{}).held)?D.extra.dvp_props.held:[]),...(((D.extra||{}).td_board||{}).held||[])].reduce((m,h)=>{   // one line per player and reason
      const k=h.player+'|'+h.why,x=m[k]=m[k]||[h.player+': ',h.why||'',0];x[0]+=(x[2]++?', ':'')+[h.side?(h.side==='under'?'Under':'Over'):'',h.line??'',statS(h.stat)].filter(y=>y!=='').join(' ');return m},{})));
  el.innerHTML=H.length?`<details class="hb"><summary>Held back for a check<span class="n"> · ${H.length}</span></summary><ul>${H.map(([a,b])=>`<li>${esc(a)}<small>${esc(b)}</small></li>`).join('')}</ul></details>`:'';
}
const pct1=x=>{x=num(x);return x==null?'–':x<0.1?(x*100).toFixed(1)+'%':Math.round(x*100)+'%'};
/* ---------------------------------------------------------------- the board: Top Board + every game */
const PROPF={nfl:[['all','All'],['td','TDs'],['yd','Yards / Stats']],cfb:[['all','All'],['td','TDs'],['yd','Yards / Stats']],
  nba:[['all','All'],['Pts','PTS'],['Reb','REB'],['Ast','AST'],['3PM','3PM'],['PRA','PRA']],nhl:[['all','All'],['SOG','SOG'],['Points','Points'],['Goals','Goals'],['Assists','Assists'],['Saves','Saves']],
  mlb:[['all','All'],['Ks','Ks'],['Hits','Hits'],['Total Bases','Bases'],['HR','HR'],['RBI','RBI'],['Runs','Runs']]};
PROPF.wnba=PROPF.nba;
const TR={LOCK:0,PLAY:1,LEAN:2,TARGET:3,PASS:4,HOLD:5},SHOW=5;
const NOUN={ufc:'bout',tennis:'match',soccer:'match'}[SPORT]||'game';
let XP=null,W=null,ST={time:'all',conf:'All'},GM=[],BETS=[],OPEN=new Map(),PF=new Map(),ALLP=new Set(),CUR=null,TODAY=false,ND=0;
const liveG=id=>id&&window.WR?WR.live.games.get(String(id)):null;
const dayPT=t=>new Date(WR.ms(t)).toLocaleDateString('en-CA',{timeZone:'America/Los_Angeles'});
const evB=(x,t)=>{x=num(x);return x==null?'':`<span class="evb${t==='LOCK'||t==='PLAY'?' on':x>0?' lo':''}">${x>0?'+':'−'}${Math.abs(x*100).toFixed(1)}%<small>EV</small></span>`};
const stk=u=>u?`<span class="stk">${esc(u2(u))}</span>`:'';
const resB=r=>r==='WIN'||r==='LOSS'||r==='PUSH'?`<span class="rs ${r}">${r==='WIN'?'Won':r==='LOSS'?'Lost':'Push'}</span>`:'';
const confC=n=>((W&&W.confs)||{})[n];
const confL=n=>{const c=confC(n);return c&&c.l?WRM.img({s:SPORT,kind:'badge',id:c.l,name:n,alt:n,src:WR.base+'art/conf/'+c.l+'.png',cls:'cfl',w:18}):''};

function tdPicks(D){  // touchdown cards: the priced ones in war.json first, then the public board's own prices, then the model's chance alone
  const out=[],seen=new Set(),K={anytime:'Anytime TD',first:'First TD'};
  const mk=(q,kind,x)=>({aid:q.athlete_id||'',player:q.player,team:q.team,opp:q.opp||'',game:q.game,start_utc:q.start_utc,kind:'td',stat:K[kind],label:`${q.player} ${K[kind]}`,side:'yes',flag:'',...x});
  for(const x of (W&&W.td)||[]){seen.add(x.player+x.kind);out.push(mk(x,x.kind,{price:x.price,dec:a2d(x.price),p:x.p,ev:x.ev,tier:tierOf(x),live:true,stake:num(x.stake_u),fair:x.fair_am}))}
  for(const g of ((D.extra||{}).td_board||{}).games||[])for(const q of g.rows){const b={...q,game:g.game,start_utc:g.start_utc};
    for(const [kind,pk,p,f] of [['anytime','px_any','p_any','fair_any'],['first','px_first','p_first','fair_first']]){if(seen.has(q.player+kind))continue;const x=q[pk];
      if(x&&x.price)out.push(mk(b,kind,{price:x.price,dec:a2d(x.price),p:num(x.p)??num(q[p]),ev:num(x.ev),tier:tierOf(x),live:true,stake:num(x.stake_u),fair:q[f]}));
      else if(num(q[p]))out.push(mk(b,kind,{price:null,p:num(q[p]),ev:null,tier:'TARGET',live:false,stake:null,fair:q[f]}))}}
  return out}

/* today's games of this sport that carry no logged line: the saved list and whatever the live scoreboard added. Also while the model is paused, off season
   or has not run yet today */
const DC=new Map(),dayOf=t=>{let d=DC.get(t);if(!d)DC.set(t,d=dayPT(t));return d};
const others=D=>{const day=TODAY?D.slate_date:todayPT();return [...WR.live.games.values()].filter(o=>o.s===SPORT&&!o.off&&(dayOf(o.t)===day||(!TODAY&&o.st==='in')))};
const MST=()=>window.WRS?WRS.state(SPORT):{k:'on'};
function build(D){
  const S=TODAY?(D.slate||[]).filter(r=>r.kind!=='prop'):[],P=TODAY&&PROP_SPORTS.includes(SPORT)?propBoard(D):[],TD=TODAY?tdPicks(D):[],by=new Map();
  for(const r of S){const k=gkey(r);if(!by.has(k))by.set(k,[]);by.get(k).push(r)}
  GM=[];const used=new Set();
  for(const [k,rs] of by){const r=rs[0],[a,h]=teams(r),id=((W&&W.map)||{})[k]||String(k),o=liveG(id);used.add(id);GM.push({id,key:r.game,a,h,t:r.start_utc,o,rs,props:[],r0:r})}
  for(const o of others(D))if(!used.has(o.i))GM.push({id:o.i,key:o.a.a+'@'+o.h.a,a:o.a.n,h:o.h.n,t:o.t,o,rs:[],props:[],r0:null});
  const nm=new Map(GM.map(g=>[nk(g.key),g]));const find=q=>nm.get(nk(q.game));
  // one side per player and stat: the priced one, then the higher EV
  const best=new Map();for(const q of P.concat(TD)){const k=q.game+'|'+q.player+'|'+q.stat,x=best.get(k);if(!x||(q.live-x.live||(num(q.ev)??-9)-(num(x.ev)??-9)||(q.p||0)-(x.p||0))>0)best.set(k,q)}
  for(const q of best.values()){let g=find(q);if(!g){const s=splitGame(q.game);g={id:'x'+nk(q.game),key:q.game,a:s?s[0]:'',h:s?s[1]:q.game,t:q.start_utc,o:null,rs:[],props:[],r0:null};GM.push(g);nm.set(nk(q.game),g)}g.props.push(q);q.g=g}
  GM.sort((x,y)=>(WR.ms(x.t)||0)-(WR.ms(y.t)||0)||String(x.key).localeCompare(String(y.key)));
  BETS=[];POST=new Map((D.posted||[]).map(p=>[pkey(((W&&W.map)||{})[p.game_id]||p.game_id,{player:p.player,stat:statS(p.stat),m:p.market,sd:p.side}),p]));
  for(const g of GM){const add=x=>{g.bets.push(x);BETS.push(x)};g.bets=[];
    for(const r of g.rs)if(isBet(r))add({kind:'game',label:label(r),price:priceOf(r),p:num(r.blend_p),ev:num(r.ev),tier:tierOf(r),stake:stakeOf(r),g,r,res:r.result,m:r.market,sd:r.side,ln:num(r.line)});
    for(const q of g.props)if(q.live&&num(q.ev)>=EV_GATE&&(q.tier==='LOCK'||q.tier==='PLAY'))add({kind:q.kind||'prop',label:q.label,price:q.price,p:q.p,ev:q.ev,tier:q.tier,stake:q.stake,g,q,player:q.player,team:q.team,flag:q.flag,...track(q)});
    g.held=g.rs.some(r=>r.tier==='HOLD');
    g.lean=g.rs.filter(r=>tierOf(r)==='LEAN');
    const c=[g.a,g.h].map((n,i)=>((g.o||{})[i?'h':'a']||{}).cf||''),e=TODAY?0:0;g.cf=c;
    const cc=c.map(n=>(confC(n)||{}).c||'');g.c1=cc[0]||cc[1]||'';g.c2=cc[1]||cc[0]||'';
    const rk=s=>{const t=(g.o||{})[s]||{};return Math.min(t.ap||99,t.cp||99)};g.t25=rk('a')<=25&&rk('h')<=25;g.any25=rk('a')<=25||rk('h')<=25||!!((g.o||{}).a||{}).sd;
  }
  // whose box scores the page follows: games with a bet or a parlay leg first, then any other logged price
  const LEG=new Set([...((TODAY&&W&&W.parlays&&W.parlays.cross)||[]),...((TODAY&&W&&W.parlays&&W.parlays.sgp)||[])].flatMap(t=>t.legs).filter(l=>l.player).map(l=>nk(l.game)));
  WR.live.want=GM.filter(g=>g.props.some(q=>q.live)||LEG.has(nk(g.key))).map(g=>({i:g.id,pri:g.bets.some(b=>b.m==='prop'||b.m==='td')||LEG.has(nk(g.key))?2:g.props.some(q=>q.live&&num(q.ev)>0)?1:0}));
  for(const l of XL())if(l.player){const o=legGameO(l);if(o)WR.live.want.push({i:o.i,pri:2})}
  BETS.sort((a,b)=>(b.ev||0)-(a.ev||0)||TR[a.tier]-TR[b.tier]||(b.stake||0)-(a.stake||0))}
const saved=(p,st)=>{const L=(W&&W.live)||{};for(const k in L)if(k.split('|')[0]===p&&statS(k.split('|')[1])===st)return L[k];return null};
/* a player's ESPN id: the row's own, else the number in the name of the headshot file */
const aidOf=n=>{const m=/(\d+)\.(?:png|webp)$/.exec(String(((AS.players||{})[pK(n)])||((W&&W.hs)||{})[n]||''));return m?m[1]:''};
/* what the Live Engine follows for a prop or a touchdown pick */
function track(q){return q.kind==='td'?{m:'td',first:q.stat==='First TD',aid:q.aid||aidOf(q.player)}:{m:'prop',sd:q.side==='Under'?'under':'over',ln:num(q.line),stat:q.stat,aid:aidOf(q.player),saved:saved(q.player,q.stat)}}
const XL=()=>TODAY&&XP?(XP.cross||[]).filter(t=>t.sports.includes(SPORT)).flatMap(t=>t.legs).filter(l=>l.sport!==SPORT):[];
/* the game of another sport's parlay leg, found among the ticker's games */
const legGameO=l=>{const [a,h]=String(l.game||'').split('@').map(nk);for(const o of WR.live.games.values())if(o.s===l.sport&&h&&[o.a.a,o.a.n].map(nk).includes(a)&&[o.h.a,o.h.n].map(nk).includes(h)&&Math.abs(WR.ms(o.t)-WR.ms(l.start_utc))<216e5)return o;return null};

/* badges next to a team: one #N when both polls agree, else both; a playoff or tournament seed replaces them */
function ranks(t){if(!t)return'';if(t.sd)return `<span class="rk sd" title="Seed">${t.sd}</span>`;if(t.ap&&t.cp)return t.ap===t.cp?`<span class="rk">#${t.ap}</span>`:`<span class="rk du"><i>AP</i> #${t.ap} · <i>CP</i> #${t.cp}</span>`;
  return t.ap?`<span class="rk"><i>AP</i> #${t.ap}</span>`:t.cp?`<span class="rk"><i>CP</i> #${t.cp}</span>`:''}
const isPO=g=>!!(g.o&&g.o.rd&&(g.o.k==='cfp'||g.o.k==='mm'));   // a playoff or tournament game wears the event's colour, everything else its conferences'
const stripe=g=>g.c1?`style="--c1:${g.c1};--c2:${g.c2}"`:'';
function when(g){const o=g.o;if(o&&o.st==='in')return `<span class="gt lv${WR.live.mode==='live'?'':' sv'}">${WR.clock(o)}</span>`;if(o&&o.st==='post')return `<span class="gt fn">${esc(o.off||o.d||'Final')}</span>`;
  if(g.rs[0]&&g.rs[0].result&&g.rs[0].actual)return '<span class="gt fn">Final</span>';return `<span class="gt">${esc(WR.T.at(g.t))}</span>`}
const scoreT=(g,s)=>{const o=g.o;return o&&o.st!=='pre'&&o[s].sc!=null&&o[s].sc!==''?`<b class="sc${o[s].w?' w':''}${WR.flash(o[s])}">${esc(o[s].sc)}</b>`:''};
const LV={COVERING:'g',LEADING:'g','ON PACE':'g',CASHED:'c',TRAILING:'t',LEVEL:'n',PUSH:'n',MISSED:'m','?':'n'};
/* live state of a pick: a badge, and a bar toward the number. ESPN's running score only; the official result is written by the evening run */
const liveB=(b,o)=>{const s=WR.status(b,o);if(!s||(!s.k&&s.pct==null&&!s.txt))return'';
  return `<div class="lvr"${WR.live.mode==='live'?' title="Live, from ESPN. Not the graded result."':''}>${s.k&&s.k!=='?'?`<span class="lvb ${LV[s.k]}">${s.k==='CASHED'?'<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>':''}${s.k}</span>`:''}${s.pct!=null&&s.k!=='?'?`<div class="sw${s.ok?' ok':s.k==='MISSED'?' no':''}"><i style="--w:${(s.pct*100).toFixed(0)}%"></i><span>${esc(s.txt)}</span></div>`:`<span class="lvt">${esc(s.txt)}</span>`}</div>`};
/* a backtest note: a small flag that opens its text, and stays as it was left when the card is drawn again */
const FG=new Set(),flagB=(t,k)=>{if(!t)return'';k=k+'|'+t;const on=FG.has(k);return `<span class="fgw"><button type="button" class="fg" data-fg="${esc(k)}" aria-expanded="${on}">⚑ Backtest note</button><small class="cal"${on?'':' hidden'}>${esc(t)}</small></span>`};
/* the bet as it was first posted: its stake and price are the ones the record counts */
let POST=new Map();const pkey=(g,b)=>[g,b.player||'game',b.player?(b.stat||''):b.m,b.sd].join('|').toLowerCase();
const postOf=b=>POST.get(pkey(b.g.id,{player:b.player,stat:b.q&&b.q.stat,m:b.m,sd:b.sd}));
/* units won or lost at the posted stake, once the evening run has graded it */
const resOf=b=>b.res||(postOf(b)||{}).result||'';
const unitsOf=b=>{const p=postOf(b)||{},res=p.result||b.res,s=num(p.stake_u)??b.stake,d=num(p.dec)||a2d(b.price);return !res||s==null||!d?null:res==='WIN'?s*(d-1):res==='LOSS'?-s:0};
const uS=x=>(x>0?'+':x<0?'−':'')+Math.abs(x).toFixed(2)+'u';
const sweatB=b=>resOf(b)?'':liveB(b,b.g.o);

/* a school the art file does not list yet still gets its logo from the ticker set */
const teamO=(g,s)=>(g.o||{})[s],LG=(g,s,sz)=>{const n=s==='a'?g.a:g.h,t=teamO(g,s);return !(AS.teams[tK(n)]||{}).f&&t&&hasTL?WRM.img({s:SPORT,kind:'team',id:t.id,abbr:t.a,name:t.n||n,src:t.lg?WR.base+t.lg:'',gone:t.nl,cls:'tl',w:sz,st:`--ts:${sz}px`}):TL(n,sz)},
  AB=(g,s)=>{const n=s==='a'?g.a:g.h,t=teamO(g,s);if(isInd)return String(n||'').trim().split(/\s+/).pop();if(/^[A-Z]{2,4}$/.test(n))return n;return (AS.teams[tK(n)]||{}).a||(t&&t.a)||abbrOf(n)};

/* ---- Layer 1: Top Board */
function inWin(t){if(ST.time==='all')return true;const m=WR.ms(t),n=Date.now();return ST.time==='2h'?m>=n&&m-n<=72e5:WR.evening(t)}
const inConf=g=>ST.conf==='All'||(ST.conf==='Top 25'?g.any25:g.cf.includes(ST.conf));
function topCard(b){const g=b.g,vs=g.o&&g.o.st!=='pre'?`${esc(AB(g,'a'))} <b class="ts${WR.flash(g.o.a)}">${esc(g.o.a.sc??'')}</b> · ${esc(AB(g,'h'))} <b class="ts${WR.flash(g.o.h)}">${esc(g.o.h.sc??'')}</b>`:esc(matchup({game:g.key,away:g.a,home:g.h}));
  const lead=b.player?`<div class="pp-hs">${face(b.player,b.team,44)}</div>`:`<div class="pk-lg">${LG(g,'a',30)}${LG(g,'h',30)}</div>`;
  return `<article class="pk bk t-${esc(b.tier)}${g.c1?' cs':''}${isPO(g)?' po':''}" ${stripe(g)}${DQ(b.player,b.team,g.a,g.h,...QG(matchup({game:g.key,away:g.a,home:g.h})))} data-jump="${esc(g.id)}" data-eye="${esc(g.id)}">${lead}
  <div class="pk-main"><div class="pk-match"><span>${vs}</span>${when(g)}</div><button class="pk-pick" type="button">${esc(b.label)} <span class="px">${esc(amS(b.price))}</span></button>
  <div class="pk-sub"><span>Model ${pct0(b.p)}</span>${flagB(b.flag,b.label)}</div>${sweatB(b)}</div>
  <div class="pk-side">${stB(b)===2?doneB(b):evB(b.ev,b.tier)}<div class="pk-t2">${resOf(b)?resB(resOf(b)):badge(b.tier)}${stk(b.stake)}</div></div></article>`}
/* 0 being played, 1 still to come, 2 over */
const stB=b=>resOf(b)?2:b.g.o&&b.g.o.st==='post'?2:b.g.o&&b.g.o.st==='in'?0:1;
/* a finished bet shows what it paid. Its value before the game no longer says anything */
const doneB=b=>{const u=unitsOf(b);return b.tier==='LEAN'?'':u==null?'<span class="tg">Not graded yet</span>':`<span class="pu ${u>0?'up':u<0?'dn':''}">${uS(u)}</span>`};
const GRPS=[['Live',(a,b)=>(b.ev||0)-(a.ev||0)],['Upcoming',(a,b)=>(WR.ms(a.g.t)||0)-(WR.ms(b.g.t)||0)||(b.ev||0)-(a.ev||0)],['Settled',(a,b)=>(WR.ms(b.g.t)||0)-(WR.ms(a.g.t)||0)||(b.ev||0)-(a.ev||0)]];
function groups(L){const G=GRPS.map(([n,f],i)=>[n,L.filter(b=>stB(b)===i).sort(f),i]).filter(x=>x[1].length);
  return G.map(([n,X,i])=>{let t='';if(i===2){const U=X.map(unitsOf).filter(u=>u!=null),w=X.filter(b=>resOf(b)==='WIN').length,l=X.filter(b=>resOf(b)==='LOSS').length;if(U.length)t=`${w}-${l} · ${uS(U.reduce((a,b)=>a+b,0))}`}
    return (G.length>1||i!==1?`<h3 class="tg-h g${i}">${n}<span>${t||X.length}</span></h3>`:'')+X.map(topCard).join('')}).join('')}
function renderTop(){
  const cap=GM.filter(g=>g.rs.length).length<=3?3:2,n={},shown=[],more={};
  for(const b of BETS){if(!inWin(b.g.t)||!inConf(b.g))continue;if(stB(b)!==1){shown.push(b);continue}const k=b.g.id;n[k]=(n[k]||0)+1;if(n[k]>cap)more[k]=(more[k]||0)+1;else shown.push(b)}
  const tot=BETS.reduce((s,b)=>s+(b.stake||0),0);
  $('top-n').textContent=BETS.length?`${BETS.length} ${BETS.length===1?'bet':'bets'} · ${u2(tot)}`:'';
  let h='';
  const z=MST(),nxt=z.next?SuiteTime.smart(z.next):'';
  if(shown.length)h=groups(shown);
  else if(z.k==='paused')h=`<div class="empty slim"><b>Picks are paused</b><span>${z.back?'They come back '+esc(SuiteTime.date(z.back))+'.':'No return date is set.'}${GM.length?' Scores below are live.':''}</span></div>`;
  else if(!GM.length)h=z.k==='off'?`<div class="empty slim"><b>Off-season</b><span>${z.back?'Picks come back '+esc(SuiteTime.date(z.back))+'.':''}</span></div>`:`<div class="empty slim"><b>${esc(T.off||'No games today')}</b><span>${esc(SPORT==='tennis'?'No priced matches right now.':T.none)}</span></div>`;
  else if(!TODAY)h=`<div class="empty slim"><b>Today’s picks aren’t in yet</b><span>${nxt?'The next ones reach this page around '+esc(nxt)+'.':''}</span></div>`;
  else if(BETS.length)h='<div class="empty slim"><b>Nothing in this view</b><span>Clear the filters to see every bet.</span></div>';
  else{const L=GM.flatMap(g=>g.lean.map(r=>({r,g}))).filter(x=>inConf(x.g)&&inWin(x.g.t)).sort((a,b)=>num(b.r.ev)-num(a.r.ev)).slice(0,3);
    h=`<div class="empty slim"><b>No bets today</b><span>${L.length?'Nothing clears the +2% edge gate. The small edges below are not bets:':'No posted price beats the model’s number.'}</span></div>`+
      L.map(({r,g})=>topCard({g,label:label(r),price:priceOf(r),p:num(r.blend_p),ev:num(r.ev),tier:'LEAN',stake:null,res:r.result,m:r.market,sd:r.side,ln:num(r.line)})).join('')}
  put($('top'),h);
  const mk=Object.keys(more);$('top-more').innerHTML=mk.length?mk.map(k=>{const g=GM.find(x=>x.id===k);return `<button type="button" class="lk" data-jump="${esc(k)}">+${more[k]} more on ${esc(matchup({game:g.key,away:g.a,home:g.h}))}</button>`}).join(''):'';
  return {n:BETS.length,u:tot}}

/* ---- Layer 2: every game */
function lineCells(g){const fr=((W&&W.fair)||{})[gkey(g.r0||{})]||{},out=[];
  const cell=(nm,book,px,fair,r)=>{const t=tierOf(r),on=isBet(r);out.push(`<div class="lc-c${on?' on':''}"><span class="lc-k">${esc(nm)}</span><b>${esc(book)}${px!=null?` <small>${esc(amS(px))}</small>`:''}</b><span class="lc-m">Model <em>${esc(fair)}</em></span>${px!=null?evB(r.ev,t):''}</div>`)};
  const ab=s=>s==='home'||s==='away'?AB(g,s==='home'?'h':'a'):s==='draw'?'Draw':String(s).split(/\s+/).pop(),top=m=>best(g.rs,m);
  const s=top('spread');if(s&&num(s.line)!=null){const v=num(s.line),pick=num(s.ev)>0,fh=num(fr.spread);   // a side is named only when it beats its price; otherwise the favourite's line shows
    const side=pick?s.side:v<=0?s.side:s.side==='home'?'away':'home',bl=side===s.side?v:-v,fl=fh==null?null:side==='home'?fh:-fh;
    cell(T.spread==='Spread'?'Spread':T.spread,ab(side)+' '+WR.ln(bl),side===s.side?priceOf(s):num(s.opp_price),fl==null?'–':WR.ln(fl),s)}
  const o=top('total');if(o&&num(o.line)!=null){const pick=num(o.ev)>0;cell(T.total,(pick?(o.side==='over'?'Over ':'Under '):'')+lnS(o.line),pick?priceOf(o):null,fr.total!=null?String(fr.total):'–',o)}
  const m=top('ml');if(m){const ms_=g.rs.filter(r=>r.market==='ml'),fav=num(m.ev)>0?m:ms_.reduce((x,y)=>num(y.blend_p)>num(x.blend_p)?y:x);const f=(fr.ml||{})[fav.side];
    cell(T.winner==='Winner'?'Moneyline':T.winner,ab(fav.side),priceOf(fav),f!=null?amS(f):pct0(num(fav.blend_p)),{...m})}
  for(const r of g.rs.filter(r=>!['ml','spread','total'].includes(r.market)&&(isBet(r)||num(r.ev)>0)))cell(String(r.market).toUpperCase(),label(r),priceOf(r),r.fair_am!=null?amS(r.fair_am):pct0(num(r.blend_p)),r);
  return out}
const inPF=(q,f)=>f==='all'?true:f==='td'?q.kind==='td':f==='yd'?q.kind!=='td':q.stat===f;
const pRank=(a,b)=>(b.live-a.live)||TR[a.tier]-TR[b.tier]||((b.ev??-9)-(a.ev??-9))||((b.p??0)-(a.p??0));
function propRow(q,i,cap){const bet=q.live&&(q.tier==='LOCK'||q.tier==='PLAY'),td=q.kind==='td';
  const what=td?q.stat:`${q.side} ${q.line} ${q.stat}`;const lv=liveB({player:q.player,...track(q)},q.g&&q.g.o);
  return `<li class="pr${/lvb c/.test(lv)?' hit':''} t-${esc(q.tier)}${q.live?'':' un'}${i>=cap?' more':''}">${face(q.player,q.team,34,q.aid)}<div class="pr-m"><b>${esc(q.player)}</b><span>${esc(what)}${q.live?` <em class="px">${esc(amS(q.price))}</em>`:''}</span>${flagB(q.flag,q.label)}${lv}</div>
  <div class="pr-f"><span>${td&&q.p<.1?(q.p*100).toFixed(1)+'%':pct0(q.p)}</span><small>${td&&q.p>0&&q.p<1?'fair '+esc(amS(q.p>=.5?-100*q.p/(1-q.p):100*(1-q.p)/q.p)):'model'}</small></div>
  <div class="pr-e">${q.live?(num(q.ev)>0?evB(q.ev,q.tier):(num(q.ev)!=null?evB(q.ev,'PASS'):'')+'<span class="tg">no edge</span>')+(bet?stk(q.stake):''):`<span class="tg">no price</span>`}</div></li>`}
function propsBox(g){if(!g.props.length)return'';const f=PF.get(g.id)||'all',F=(PROPF[SPORT]||[['all','All']]).filter(([k])=>k==='all'||g.props.some(q=>inPF(q,k)));
  // "All" lists what qualifies: priced lines with an edge, then model targets. The TDs view also lists priced touchdowns without an edge, marked "no edge"
  let L=g.props.filter(q=>inPF(q,f)&&(f==='td'||!q.live||num(q.ev)>0)&&!(f!=='td'&&q.kind==='td'&&!q.live&&q.stat==='First TD')).sort(pRank);
  if(g.o&&g.o.st==='post')L=L.filter(q=>q.live);const pr=L.filter(q=>q.live),un=L.filter(q=>!q.live),all=ALLP.has(g.id),cap=all?999:SHOW;
  const capU=Math.max(0,cap-pr.length);
  if(!L.length)return'';
  return `<div class="ps"><div class="ps-h"><h4>Props</h4>${F.length>2||f!=='all'||F.some(x=>x[0]==='td')&&F.length>1?`<div class="pls sm" role="group" aria-label="Prop markets">${F.map(([k,n])=>`<button type="button" class="pil" data-pf="${esc(k)}" aria-pressed="${k===f}">${esc(n)}</button>`).join('')}</div>`:''}</div>
  ${pr.length?`<ul class="prs">${pr.map((q,i)=>propRow(q,i,cap)).join('')}</ul>`:''}
  ${un.length?`<div class="un-h${capU?'':' more'}">Model numbers, no price</div><ul class="prs">${un.map((q,i)=>propRow(q,i,capU)).join('')}</ul>`:''}
  ${L.length>SHOW&&!all?`<button type="button" class="lk sa" data-all="1">Show all (${L.length})</button>`:''}</div>`}
function gameCard(g){const o=g.o,cells=lineCells(g),nb=g.bets.length,q=g.props.filter(q=>q.live?num(q.ev)>0:!(o&&o.st==='post')),empty=!nb&&!q.length&&!g.lean.length;
  const top=g.bets.some(b=>b.tier==='LOCK')?'LOCK':nb?'PLAY':'';
  const tag=(o&&o.rd?`<span class="bd rd">${esc(o.rd)}</span>`:'')+(g.t25&&!(o&&o.a.sd)?'<span class="bd t25">Top 25</span>':'')+(o&&o.k==='bowl'&&o.nt?`<span class="bd bw">${esc(o.nt)}</span>`:'');
  const cl=[...new Set(g.cf.filter(Boolean))].map(confL).join('');
  const verdict=nb?`<span class="vd ${top}">${nb} ${nb===1?'bet':'bets'}</span>`:g.held?'<span class="vd held">Held · Injury/News Check</span>':empty?`<span class="vd no">${g.rs.length?'No qualifying plays':!TODAY?(MST().k!=='on'||(o&&o.st!=='pre')?'Scores only':'Picks to come'):'No line logged'}</span>`:`<span class="vd lo">${g.lean.length?'Small edge':'Model numbers'}</span>`;
  const ball=o&&o.fb&&WR.live.mode==='live'?o.fb:null,has=s=>ball&&ball.pos&&ball.pos===o[s].id?'<svg class="bl" viewBox="0 0 24 24" width="15" height="15" role="img" aria-label="Has the ball"><path d="M3 12c3-6 15-6 18 0-3 6-15 6-18 0z" fill="#C77B3B"/><path d="M8.5 12h7M10.5 10.6v2.8M13.5 10.6v2.8" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg>':o&&o.st==='in'&&o[s].sv?'<i class="sv-d" title="Serving"></i>':'';
  const tm=(n,s)=>`<span class="gt-t">${LG(g,s,empty?20:26)}<span class="gt-n"><span class="fl">${esc(n)}</span><span class="ab">${esc(AB(g,s))}</span></span>${ranks((o||{})[s])}${has(s)}${scoreT(g,s)}${o&&o.st==='post'&&o[s].w&&!scoreT(g,s)?'<span class="rs WIN">Won</span>':''}</span>`;
  const short=empty&&cells.length?`<span class="ls">${esc(lineText(g))}</span>`:'';
  const dq=DQ(g.a,g.h,...QG(matchup({game:g.key,away:g.a,home:g.h})),...((o&&[o.a.a,o.h.a,o.a.n,o.h.n])||[]),...g.props.map(q=>q.player));
  const isO=OPEN.has(g.id)?OPEN.get(g.id):nb>0&&!(o&&o.st==='post');
  return `<details class="gm${empty?' mt':''}${nb?' has-play':''}${g.t25&&!isPO(g)?' au':''}${g.c1?' cs':''}${isPO(g)?' po':''}" id="g-${esc(g.id)}" data-id="${esc(g.id)}" data-eye="${esc(g.id)}" ${stripe(g)}${dq}${isO?' open':''}>
  <summary><div class="gh">${when(g)}${ball?`${ball.rz?'<span class="bd rz">Red zone</span>':''}${ball.dn||ball.at?`<span class="dn">${esc([ball.dn,ball.at].filter(Boolean).join(' · '))}</span>`:''}`:''}${cl}${tag}${o&&o.tv&&o.st!=='post'?`<span class="tv">${esc(o.tv)}</span>`:''}<span class="ve">${verdict}<svg class="chv" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></span></div>
  <div class="gt-r">${tm(g.a,'a')}<span class="gt-at">${o&&o.neu||vs!=='@'?'vs':'@'}</span>${tm(g.h,'h')}${short}</div>${empty?'':`<div class="lcs">${cells.join('')}</div>`}</summary>
  <div class="gb">${empty?(cells.length?`<div class="lcs">${cells.join('')}</div>`:`<p class="fine">${MST().k==='paused'?'Scores only while picks are paused.':!TODAY?(o&&o.st!=='pre'?'This game started before today’s first run.':'The next run logs this game’s lines.'):'The model logged no line for this game.'}</p>`):''}
  ${nb||g.lean.length?`<ul class="bts">${g.bets.filter(b=>b.kind==='game').map(b=>`<li class="bt t-${b.tier}"><b>${esc(b.label)} <em class="px">${esc(amS(b.price))}</em></b><span class="bt-r">${evB(b.ev,b.tier)}${b.res?resB(b.res):badge(b.tier)}${stk(b.stake)}</span>${sweatB(b)}</li>`).join('')}${g.lean.map(r=>`<li class="bt t-LEAN"><b>${esc(label(r))} <em class="px">${esc(amS(priceOf(r)))}</em></b><span class="bt-r">${evB(r.ev,'LEAN')}${r.result?resB(r.result):''}<span class="tier LEAN">Small edge, no bet</span></span>${r.result?'':liveB({m:r.market,sd:r.side,ln:num(r.line)},o)}</li>`).join('')}</ul>`:''}
  ${propsBox(g)}${g.r0&&g.r0.actual?`<p class="fine">Final: ${esc(trimZ(g.r0.actual))}</p>`:''}</div></details>`}
function lineText(g){const s=best(g.rs,'spread'),o=best(g.rs,'total'),x=[];if(s&&num(s.line)!=null){const v=num(s.line),sd=v<=0?s.side:s.side==='home'?'away':'home';x.push(AB(g,sd==='home'?'h':'a')+' '+WR.ln(-Math.abs(v)))}
  else{const m=g.rs.filter(r=>r.market==='ml');if(m.length){const f=m.reduce((a,b)=>num(b.blend_p)>num(a.blend_p)?b:a);x.push((f.side==='draw'?'Draw':f.side==='home'||f.side==='away'?AB(g,f.side==='home'?'h':'a'):String(f.side).split(/\s+/).pop())+' '+amS(priceOf(f)))}}
  if(o)x.push('O/U '+lnS(o.line));return x.join(' · ')}
let HP=[];                                                             // each card's HTML as last written
function renderGames(){const L=GM.filter(inConf),el=$('slate');$('slate-n').textContent=GM.length?GM.length+' '+(GM.length>1?NOUN+(NOUN==='match'?'es':'s'):NOUN):'';
  if(!GM.length){const off=MST().k==='off';$('sec-slate').hidden=off;HP=[];el.innerHTML=off?'':`<div class="empty slim"><b>No games today</b><span>${esc(SPORT==='tennis'?'No priced matches right now.':T.none)}</span></div>`;return}$('sec-slate').hidden=false;
  let day='';if(SOFT&&L.length===HP.length&&L.every((g,i)=>HP[i].id===g.id)){L.forEach((g,i)=>{if(!DIRTY.has(g.id))return;const h=gameCard(g);if(HP[i].h===h)return;const x=document.getElementById('g-'+g.id);if(x){const t=document.createElement('template');t.innerHTML=h;WR.one(x,t.content.firstElementChild)}HP[i].h=h});return}
  const P=L.map(g=>{const d=WR.T.day(g.t);let h='';if(d!==day){if(day||d!==WR.T.day(Date.now()))h=`<h3 class="dy">${esc(new Date(WR.ms(g.t)).toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'}))}</h3>`;day=d}return [h,gameCard(g)]});
  HP=L.map((g,i)=>({id:g.id,h:P[i][1]}));el.innerHTML=P.length?P.map(x=>x.join('')).join(''):'<div class="empty slim"><b>No games in this view</b><span>Pick another conference to see more.</span></div>'}
function jump(id){let g=GM.find(x=>x.id===String(id));if(!g)return;if(!inConf(g)){ST.conf='All';bars();renderTop();renderGames()}
  const e=document.getElementById('g-'+g.id);if(!e)return;e.open=true;OPEN.set(g.id,true);const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
  e.scrollIntoView({block:'start',behavior:still?'auto':'smooth'});e.classList.remove('hit');void e.offsetWidth;e.classList.add('hit');e.querySelector('summary').focus({preventScroll:true})}

/* ---- parlays (suite_parlays.py): cross-game tickets with a price, same-game groups without one */
const face=(p,t,z,id)=>HS(p,t,z,id);
const LEGS={CASHED:['Hit','c'],MISSED:['Missed','m'],PUSH:['Push','n']};
const legLine=l=>{const other=l.sport&&l.sport!==SPORT,g=other?null:GM.find(x=>nk(x.key)===nk(l.game)),o=other?legGameO(l):g&&g.o,b=g&&BETS.find(b=>b.g===g&&nk(b.label)===nk(l.label)),res=(b&&b.res)||'';
  const q=l.player?{player:l.player,m:'prop',sd:l.side,ln:num(l.line),stat:statS(l.stat),aid:other?'':aidOf(l.player),saved:other?null:saved(l.player,statS(l.stat))}:{m:l.market,sd:l.side,ln:num(l.line)};
  const s=res?null:WR.status(q,o),k=s&&LEGS[s.k],on=o&&o.st==='in'&&WR.live.mode==='live',st=res?resB(res):k?`<span class="lvb ${k[1]}">${k[0]}</span>`:on?'<span class="lvb v">Live</span>':'';
  return `<li${o?` data-eye="${esc(o.i)}"`:''}>${other?`<span class="tks">${esc((WR.SP[l.sport]||[l.sport])[0])}</span>`:l.player?face(l.player,l.team,28):`<span class="pk-lg">${g?LG(g,'a',22)+LG(g,'h',22):''}</span>`}<span class="pl-leg">${esc(l.label)}<small>${esc(legGame({game:l.game,player:l.player||'x'})||l.game)} · ${g?when(g):o&&o.st!=='pre'?`<span class="gt${o.st==='in'?' lv':''}">${WR.clock(o)}</span>`:esc(WR.T.at(l.start_utc))}</small>${st||s?`<span class="lvr">${st}${s&&s.pct!=null&&!res?`<span class="sw${s.ok?' ok':s.k==='MISSED'?' no':''}"><i style="--w:${(s.pct*100).toFixed(0)}%"></i><span>${esc(s.txt)}</span></span>`:s&&s.txt?`<span class="lvt">${esc(s.txt)}</span>`:''}</span>`:''}</span><span class="pl-lx">${esc(amS(d2a(l.dec)))}</span></li>`};
function renderParlays(){const X=(TODAY&&W&&W.parlays)||{},XS=TODAY&&XP?(XP.cross||[]).filter(t=>t.sports.includes(SPORT)):[],C=(X.cross||[]).concat(XS),G=X.sgp||[],sec=$('sec-parlays');sec.hidden=!GM.length&&!C.length;
  const q=t=>DQ(...t.legs.flatMap(l=>[l.player,l.team,...QG(l.game)]));
  let h='';
  if(C.length)h+=`<h3 class="pl-gh">Cross-game</h3><div class="pl-row">${C.map(t=>`<article class="pl sharp"${q(t)}><div class="pl-hd"><span class="pl-nm">${t.n}-leg${(t.sports||[]).length>1?' cross-sport':''}</span><span class="pl-odds">${esc(amS(t.pay_am))}</span></div><ol class="pl-legs">${t.legs.map(legLine).join('')}</ol><div class="pl-ft"><span class="pl-pay">Hits ${pct0(t.hit)}</span>${evB(t.ev,'PLAY')}${stk(t.stake_u)}</div></article>`).join('')}</div>`;
  if(G.length)h+=`<h3 class="pl-gh">Same game · correlation only</h3><div class="pl-row">${G.map(t=>`<article class="pl gated"${q(t)}><div class="pl-hd"><span class="pl-nm">${t.n}-leg same game</span><span class="tg">No EV shown</span></div><ol class="pl-legs">${t.legs.map(legLine).join('')}</ol><div class="pl-ft"><span class="pl-pay">Hit together ${(+t.link||1).toFixed(2)}× as often as chance</span></div></article>`).join('')}</div><p class="fine">A book pays less than the legs multiplied together when they go together. No EV or stake shows until a real same-game price is available.</p>`;
  if(!h)h='<div class="empty slim"><b>No parlays right now</b><span>A ticket needs two or three bets from different games, each +2% EV or better at a posted price.</span></div>';
  else h+='<p class="fine">Every leg is its own LOCK or PLAY. Tickets under +3% EV are dropped, stakes are ⅛ Kelly from 0.25u to 0.50u, and no player or game is on more than two. Parlays stay out of the single-bet record.</p>';
  put($('parlays'),h)}

/* ---- filter bars */
function bars(){const pil=(k,v,n,x)=>`<button type="button" class="pil${x?' cf':''}" data-k="${k}" data-v="${esc(v)}" aria-pressed="${ST[k]===v}"${x||''}>${n}</button>`;
  $('top-f').hidden=!BETS.length;$('top-f').innerHTML=[['all','All Day'],['2h','Next 2h'],['eve','Evening']].map(([v,n])=>pil('time',v,n)).join('');
  const cf=$('conf-f');if(!cf)return;const have=new Set(GM.flatMap(g=>g.cf));if(!W||!W.bar||!GM.length){cf.hidden=true;return}cf.hidden=false;
  cf.innerHTML=pil('conf','All','All')+pil('conf','Top 25','Top 25')+W.bar.map(b=>{const c=confC(b)||{};return pil('conf',b,confL(b)+esc(b),` style="--c:${esc(c.c||'#8FA3C8')}"${have.has(b)?'':' data-none="1"'}`)}).join('')}
document.addEventListener('click',e=>{const fg=e.target.closest('.fg');if(fg){const k=fg.dataset.fg,on=!FG.has(k);on?FG.add(k):FG.delete(k);for(const x of document.querySelectorAll('.fg'))if(x.dataset.fg===k){x.setAttribute('aria-expanded',String(on));x.nextElementSibling.hidden=!on}return}
  const p=e.target.closest('.pil[data-k]');if(p){ST[p.dataset.k]=p.dataset.v;for(const x of document.querySelectorAll(`.pil[data-k="${p.dataset.k}"]`))x.setAttribute('aria-pressed',String(x===p));renderTop();if(p.dataset.k==='conf')renderGames();window.SuiteSearch&&SuiteSearch.refresh();return}
  const j=e.target.closest('[data-jump]');if(j)return jump(j.dataset.jump);
  const d=e.target.closest('details.gm');if(!d)return;const g=GM.find(x=>x.id===d.dataset.id),f=e.target.closest('[data-pf]'),a=e.target.closest('[data-all]');
  if(g&&(f||a)){e.preventDefault();if(f){PF.set(g.id,f.dataset.pf);ALLP.delete(g.id)}else ALLP.add(g.id);d.querySelector('.ps').outerHTML=propsBox(g);const n=f&&d.querySelector(`[data-pf="${f.dataset.pf}"]`);n&&n.focus()}});
document.addEventListener('toggle',e=>{const d=e.target;if(d&&d.classList&&d.classList.contains('gm'))OPEN.set(d.dataset.id,d.open)},true);

/* ---- one draw */
function mode(){const m=TODAY&&W?W.mode:null,R=document.documentElement;R.classList.toggle('m-cfp',m==='cfp');R.classList.toggle('m-mm',m==='mm');
  const k=$('mh-mode');if(k){k.hidden=!m;k.innerHTML=m==='cfp'?'<b>CFP</b> College Football Playoff':m==='mm'?'<b>MM</b> March Madness':''}}
/* Engine Details (record, post-mortem, settings, ledger) are built when they are first opened */
let EG=null;const engine=D=>{EG=D;const e=$('engine');if(!e||e.open){EG=null;renderEngine(D)}};
document.addEventListener('toggle',e=>{if(e.target.id==='engine'&&e.target.open&&EG){const D=EG;EG=null;renderEngine(D)}},true);
function render(D){CUR=D;const day=D.slate_date;TODAY=isCur(day);build(D);mode();
  document.documentElement.dataset.state=GM.length?'live':'off';
  if($('nc')){const now=Date.now(),seen={};window.__ncExtra=(D.slate||[]).filter(r=>r.start_utc&&r.event).map(r=>({name:String(r.event),prelims:utcS(r.start_utc)})).filter(e=>{const t=Date.parse(e.prelims);if(!(t>now)||seen[e.name])return false;seen[e.name]=1;return true})}
  if(CONF.sched&&Array.isArray(CONF.sched.t)&&Array.isArray(D.next_checks))for(const c of D.next_checks){const m=Date.parse(c),n=Date.now();if(!(m>n&&m-n<864e5))continue;const h=new Date(m).toLocaleTimeString('en-GB',{timeZone:'America/Los_Angeles',hour:'2-digit',minute:'2-digit'});if(!CONF.sched.t.includes(h))CONF.sched.t.push(h)}
  bars();const top=renderTop();renderHeld(D,TODAY?(D.slate||[]).filter(r=>r.kind!=='prop'):[],TODAY);renderParlays();renderGames();engine(D);
  window.SuiteSearch&&SuiteSearch.refresh();
  $('tp-date').textContent=dayL(TODAY?day:todayPT());
  const sea=(((D.record||{}).posted||{}).all)||null,seaS=sea&&sea.staked_u?`<span class="sea">Season <b class="n ${sea.staked_ret_u>0?'up':sea.staked_ret_u<0?'dn':''}">${uS(num(sea.staked_ret_u)||0)}</b></span>`:'';
  $('tp-sum').innerHTML=(GM.length&&TODAY?`<span><b class="n">${top.n}</b> ${top.n===1?'bet':'bets'}</span><span><b class="n">${top.u?u2(top.u):'0u'}</b> staked</span><span><b class="n">${GM.length}</b> ${GM.length===1?NOUN:NOUN+(NOUN==='match'?'es':'s')}</span>`:(GM.length?`<span><b class="n">${GM.length}</b> ${GM.length===1?NOUN:NOUN+(NOUN==='match'?'es':'s')} today</span>`:'')+`<span>${day&&!TODAY?'Last picks '+esc(dayL(day)):'No picks today'}</span>`)+seaS;
  $('tp-upd').textContent=D.last_logged_utc?`Updated ${ptD(D.last_logged_utc)}${(D.stages||[]).includes('pre_lock')?' · pre-lock':(D.stages||[]).length?' · morning lines':''}`:'Waiting for the first run'}
let H0=false;
let SOFT=false;                                                          // a live refresh writes into the cards on screen instead of drawing them again
function put(el,h){if(SOFT)WR.morph(el,h);else el.innerHTML=h}
/* what a card shows of its running game. The clock's own text is left out: the one-second timer writes that. A pace moves with the clock, so it is worked out again each minute */
const st1=o=>o?[o.st,o.off||'',o.ck2?'c'+o.ck2.sfx+(o.ck2.run?Math.ceil(WR.secs(o)/60):'='):o.d,o.a.sc,o.h.sc,o.a.fn,o.h.fn,o.a.w,o.h.w,o.fb?Object.values(o.fb).join():'',o.a.sv,(WR.live.box.get(String(o.i))||{}).at].join('~'):'';
let NO=-1,SIG=new Map(),SIGX='',DIRTY=new Set();
function redraw(){if(!CUR)return;const m=WR.live.mode,first=!SIG.size||SIG.get('')!==m,no=others(CUR).length;DIRTY=new Set();let shape=first||no!==NO;NO=no;
  for(const g of GM){const o=WR.live.games.get(String(g.id)),s=st1(o),w=SIG.get(g.id);if(s===w&&!first)continue;SIG.set(g.id,s);DIRTY.add(g.id);if((w||'').split('~',2).join()!==s.split('~',2).join())shape=true}
  SIG.set('',m);const x=XL().map(l=>st1(legGameO(l))).join('|'),more=x!==SIGX;SIGX=x;if(!DIRTY.size&&!more&&!shape)return;
  if(shape)build(CUR);const mine=shape||GM.some(g=>DIRTY.has(g.id)&&(g.bets.length||g.lean.length||g.props.some(q=>q.live)));SOFT=true;try{if(mine)renderTop();renderGames();if(mine||more)renderParlays()}finally{SOFT=false}
  if(shape||($('sq-in')||{}).value)window.SuiteSearch&&SuiteSearch.refresh()}
function hashJump(){const m=/^#g-([\w-]+)$/.exec(location.hash);if(m)jump(m[1])}
addEventListener('hashchange',hashJump);
function renderEngine(D){
  const PB=(D.record||{}).posted,key=r=>[r.game_id||r.date+r.game,r.market,r.side,r.player||''].join('|'),bk=new Set((D.posted||[]).map(key));
  const L=PB?(D.posted||[]).filter(r=>r.result&&r.kind!=='td').concat((D.ledger||[]).filter(r=>!['LOCK','PLAY'].includes(r.tier)&&!bk.has(key(r)))).sort((a,b)=>String(b.date).localeCompare(String(a.date))):D.ledger||[];
  const R=PB?{LOCK:(PB.by[0]||{}).all,PLAY:(PB.by[1]||{}).all,LEAN:(D.record.splits||[]).find(x=>/^Small/.test(x.name))}:D.report||{};
  const tile=(lab,a)=>{a=a||{};const st=(a.w||0)+(a.l||0);const sk=num(a.staked_u),rv=sk?num(a.staked_roi):num(a.roi);return `<div class="eg-tile"><span>${lab}</span><b class="n">${a.w||0}–${a.l||0}${a.p?'–'+a.p:''}</b><small class="n">${st?(sk?`<span>${uS(num(a.staked_ret_u)||0)}</span> · `:'')+`<span>${sk?'':'Flat '}ROI ${(rv>=0?'+':'−')+Math.abs((rv||0)*100).toFixed(1)}%</span>`:'no graded bets'}${a.clv!=null?` · <span>CLV ${(a.clv>=0?'+':'−')+Math.abs(a.clv*100).toFixed(1)}%</span>`:''}</small></div>`};
  const cb=D.clv_beat||{};
  const row=r=>{const bet=['LOCK','PLAY'].includes(r.tier),sz=bet?(num(r.stake_u)??1):1,u=(r.result==='WIN'?(+r.dec-1):r.result==='LOSS'?-1:0)*sz;return `<li><span class="rc-res ${esc(r.result)}">${r.result==='WIN'?'W':r.result==='LOSS'?'L':'P'}</span><span class="eg-lab">${hasArt?(r.player?`<span class="rc-lead">${HS(r.player,r.team,22)}</span>`:(()=>{const [a,h]=teams(r);return a||h?`<span class="rc-lead">${TL(a,18)}${TL(h,18)}</span>`:''})()):''}${esc(label(r))}<small>${esc({LEAN:'small edge',PASS:'no bet',HOLD:'held'}[tierOf(r)]||tierOf(r))}${r.status==='downgraded_pregame'?' · downgraded pregame':''} · ${esc(r.date||'')} · ${esc(amS(priceOf(r)))}${num(r.ev)!=null?` · EV ${(num(r.ev)>=0?'+':'−')+Math.abs(num(r.ev)*100).toFixed(1)}%`:''}${num(r.clv)!=null?` · CLV ${(num(r.clv)>=0?'+':'−')+Math.abs(num(r.clv)*100).toFixed(1)}%`:''}</small></span>${bet?`<b class="n">${u>=0?'+':'−'}${Math.abs(u).toFixed(2)}u</b>`:'<b class="n rc-mut">no stake</b>'}</li>`};
  const host=$('eng-ledger');
  if(host){host.innerHTML=`<h3 class="eg-h">Graded ledger</h3><div class="eg-tiles">${tile('LOCK',R.LOCK)}${tile('PLAY',R.PLAY)}${tile('Small edges',R.LEAN)}</div>
    <p class="fine">Bets count at the stake and price first posted. Small edges were never staked. CLV Beat: ${cb.n?`${pct0(cb.pct)} (${cb.beat}/${cb.n} +EV rows)`:'no graded +EV rows yet'}.</p>
    <ul class="eg-list" id="eg-list">${L.slice(0,12).map(row).join('')||'<li class="muted">No graded bets yet.</li>'}</ul>${L.length>12?'<button class="eg-more" id="eg-more" type="button">Show all graded</button>':''}`;
    const m=$('eg-more');if(m)m.onclick=()=>{$('eg-list').innerHTML=L.map(row).join('');m.remove()};}
  renderCfg(D);
}
/* Model settings: market blends, prop shrinkage and the PLAY gate are read live (weights.json first, then dash.json
   "learning"), read-only, so the tiles always match what the engine is using. Other settings stay as written in #conf. */
const LIVE_KEY=/^(mkt_w|prop_mkt_w|prop_w_model|min_ev$)/;
const STALE=/MKT_W|market blend|props? blend|PLAY gate/i;
function wFmt(unit,key,v){v=num(v);if(v==null)return'–';unit=unit||(/^min_ev/.test(key)?'EV':/model/.test(key)?'model share':'market share');
  if(unit==='market share')return Math.round(v*100)+'% market';if(unit==='model share')return Math.round(v*100)+'% model';
  if(unit==='EV')return '+'+(v*100).toFixed(1)+'% EV';return String(+v.toFixed(3))}
function liveCfg(D){
  const P=((D.learning||{}).params||[]).filter(p=>LIVE_KEY.test(p.key)),W=(WTS&&WTS.weights)||null,L=(WTS&&WTS.labels)||{};
  if(P.length)return P.map(p=>[p.label,wFmt(p.unit,p.key,W&&W[p.key]!=null?W[p.key]:p.value)]);
  return W?Object.keys(W).filter(k=>LIVE_KEY.test(k)).map(k=>[L[k]||k,wFmt('',k,W[k])]):[];
}
function renderCfg(D){
  const cfg=$('eng-cfg');if(!cfg)return;
  const live=liveCfg(D),rest=(CONF.cfg||[]).filter(([k])=>!(live.length&&STALE.test(k)));
  const when=WTS&&WTS.state&&WTS.state.updated_utc?ptD(WTS.state.updated_utc):(D.learning&&D.learning.generated_utc?ptD(D.learning.generated_utc):'');
  cfg.innerHTML=`<h3 class="eg-h">Model settings</h3><div class="eg-cfg">${live.map(([k,v])=>`<div><b class="n">${esc(v)}</b><span>${esc(k)}</span><span class="live">live</span></div>`).join('')}${rest.map(([k,v])=>`<div><b class="n">${esc(v)}</b><span>${esc(k)}</span></div>`).join('')}</div>
    ${live.length?`<p class="fine">Live tiles read the active weights${WTS?' in weights.json':' in dash.json'}${when?' (updated '+esc(when)+')':''}. Read-only.</p>`:''}
    <ul class="eg-about">${(CONF.about||[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;
}
/* Pages whose engine logs straight to a history CSV (UFC) set conf.csv: when dash.json has no current card, the card is read from
   that CSV (final stage of each pick, newest card date), read-only. conf.upcoming shows the next card up to 7 days ahead. */
function parseCSV(t){const rows=[];let r=[],f='',q=false;
  for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c=='"'){if(t[i+1]=='"'){f+='"';i++}else q=false}else f+=c}
    else if(c=='"')q=true;else if(c==','){r.push(f);f=''}else if(c=='\n'||c=='\r'){if(c=='\r'&&t[i+1]=='\n')i++;r.push(f);f='';if(r.length>1)rows.push(r);r=[]}else f+=c}
  if(f||r.length){r.push(f);rows.push(r)}const h=rows.shift()||[];return rows.map(x=>Object.fromEntries(h.map((k,i)=>[k,x[i]??''])))}
function fromCSV(D,rows){
  const rank={pre_lock:3,am_base:2},best={};
  for(const r of rows){if(r.kind&&r.kind!=='game')continue;const k=(r.game_id||r.game)+'|'+r.market+'|'+r.side;if(!best[k]||(rank[r.stage]||0)>=(rank[best[k].stage]||0))best[k]=r}
  const all=Object.values(best).map(r=>({...r,price:r.price||r.am,actual:r.actual||r.method||''}));
  const today=todayPT(),dates=[...new Set(all.map(r=>r.date).filter(Boolean))].sort();
  const up=dates.filter(d=>d>=today&&(new Date(d+'T12:00:00Z')-new Date(today+'T12:00:00Z'))/864e5<=7)[0];
  const out={...D};
  if(up&&!(D.slate||[]).length){out.slate=all.filter(r=>r.date===up);out.slate_date=up;out.stages=[...new Set(out.slate.map(r=>r.stage))];
    out.last_logged_utc=out.slate.map(r=>r.logged_utc).sort().pop()||D.last_logged_utc}
  if(!(D.ledger||[]).length){const L=all.filter(r=>['WIN','LOSS','PUSH'].includes(r.result)&&(r.tier==='LOCK'||r.tier==='PLAY'||(String(r.lean)==='1'&&num(r.ev)>0))).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
    out.ledger=L;const agg=t=>{const xs=L.filter(r=>t==='LEAN'?!(r.tier==='LOCK'||r.tier==='PLAY'):r.tier===t);const w=xs.filter(r=>r.result==='WIN').length,l=xs.filter(r=>r.result==='LOSS').length,
      p=xs.filter(r=>r.result==='PUSH').length,u=xs.reduce((s,r)=>s+(r.result==='WIN'?(+r.dec-1):r.result==='LOSS'?-1:0),0);return {w,l,p,units:u,roi:w+l?u/(w+l+p):null}};
    out.report={LOCK:agg('LOCK'),PLAY:agg('PLAY'),LEAN:agg('LEAN')}}
  return out;
}
const isCur=d=>{const t=todayPT();if(!d)return false;if(d===t)return true;return !!CONF.upcoming&&d>t&&(new Date(d+'T12:00:00Z')-new Date(t+'T12:00:00Z'))/864e5<=7};
// header logo: the artifact's own art/logo.png; if it can't load, the typographic monogram shows instead
for(const im of document.querySelectorAll('.mh-img')){const fb=()=>im.parentNode&&im.parentNode.classList.add('fb');
  if(im.complete&&!im.naturalWidth)fb();else im.addEventListener('error',fb,{once:true})}
let WTS=null,DASH=null,TK=null;
const ASP=hasArt?fetch('art/assets.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null):Promise.resolve(null);
const J=u=>fetch(u,{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
if(!CONF.no_weights)J('weights.json').then(w=>{WTS=w;if(DASH&&!EG)renderCfg(DASH)});
/* load(): the page's own dash.json (unchanged file, unchanged fields) plus war.json (scores, polls, fair lines, tickets). Without war.json
   the board still draws every pick; only scores, polls, conferences and tickets are missing. */
function load(o){o=o||{};const soft=!!o.soft&&!!DASH;return Promise.all([(o.dash||CONF.dash?fetch(o.dash||CONF.dash,{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}):WR.dash(DASH))
    .then(D=>CONF.csv&&!(isCur(D.slate_date)&&(D.slate||[]).length&&(D.ledger||[]).length)?fetch(CONF.csv,{cache:'no-store'}).then(r=>r.ok?r.text():'').then(t=>t?fromCSV(D,parseCSV(t)):D).catch(()=>D):D),J(o.war||'war.json'),ASP,CONF.no_weights?J((window.WR_ART||'')+'data/parlays.json'):null])
  .then(([D,w,a,xp])=>{XP=xp&&xp.v===1?xp:null;if(a&&(a.teams||a.players))AS={teams:{},players:{},flags:{},...a};indexAS();DASH=D;W=w&&w.v===1&&w.sport===SPORT?w:null;if(window.WRS)WRS.gen(SPORT,D.generated_utc);if(!soft){OPEN.clear();PF.clear();ALLP.clear();ST={time:'all',conf:'All'}}
    window.WR_HS=(W&&W.hs)||{};if(!soft)WR.live.games.clear();if(W){for(const o of W.games)for(const t of [o.a,o.h])for(const n of [t.n,t.a])WRM.learn(SPORT,isInd?'player':'team',n,t.id);WR.live.saved=W.generated_utc;WR.live.sync(W.games);WR.live.sync(W.tick||[])}
    render(D);if(soft)document.dispatchEvent(new Event('wr-data'));else decorateRecent();if(!TK){TK=WR.ticker($('tk'),{sport:SPORT,jump});WR.live.on(redraw)}else TK.draw();WR.start(SPORT);if(!soft)hashJump();marks()})
  .catch(e=>{console.warn('board',e);if(soft)return;$('top').innerHTML='<div class="empty"><b>Board offline</b><span>Could not load the latest picks. The next scheduled run rewrites them.</span></div>';$('sec-parlays').hidden=true;$('slate').innerHTML=''})}
/* the other sports' newest marks (open bets, results, ranks, logos) for the score bar: a page whose own model is paused carries an old list */
function marks(){if(CONF.preview||!window.WRS)return;Promise.all(Object.keys(WRS.RUNS).filter(s=>s!==SPORT).map(s=>J((window.WR_ART||'')+'data/'+s+'.json').then(d=>{if(d&&d.sport===s&&Array.isArray(d.tick))WR.live.sync(d.tick)}))).then(()=>{TK&&TK.draw();WR.live.emit()})}
window.SuiteBoard={load,jump};
if(window.WRS&&!CONF.preview)WRS.phoneBar();
if(!CONF.preview)load().then(()=>{if(window.WRS){const w=WRS.watch((window.WR_ART||'')+'data/parlays.json',()=>load({soft:1}));SuiteBoard.refresh=w.now;w.start()}});
/* Recent results (record.js): a 24px headshot for props, the team logo(s) for game picks */
function leadFor(lab,act){const P=[...Object.keys(AS.players||{}),...Object.keys(AS.flags||{})].find(n=>lab===n||lab.startsWith(n+' '));if(P)return HS(P,'',24);
  const names=Object.keys(AS.teams||{}).sort((x,y)=>y.length-x.length);const t=names.find(n=>lab.startsWith(n+' '));if(t)return TL(t,20);
  const sg=splitGame(String(act||'').replace(/\s\d+(?=\s|$)/g,''));if(sg)return TL(sg[0],20)+TL(sg[1],20);return''}
function decorateRecent(){if(!hasArt)return;const host=document.getElementById('record-sec');if(!host){document.addEventListener('wr-record',decorateRecent,{once:true});return}
  const run=()=>{for(const li of host.querySelectorAll('.rc-list li')){if(li.dataset.dec)continue;const l=li.querySelector('.rc-lab');if(!l)continue;li.dataset.dec='1';
    const h=leadFor(l.textContent.trim(),(li.querySelector('.rc-act')||{}).textContent);if(h)l.insertAdjacentHTML('afterbegin',`<span class="rc-lead">${h}</span>`)}};
  run();new MutationObserver(run).observe(host,{childList:true,subtree:true})}
/* Countdown bar: next scheduled model run, from the page's own schedule constants (conf.sched, Pacific time), drawn by the
   shared suite-motion.js. sched.idle==='empty' (Tennis) shows the off-season label while the board has no slate. */
(function(){const el=$('cd'),S=CONF.sched;if(!el)return;
  if(!window.SuiteCountdown){el.innerHTML='<span class="dot"></span><span class="cd-k">Schedule pending</span>';return}
  if(window.WRS){SuiteCountdown.mount(el,{sources:[{next:now=>WRS.nextPicks(SPORT,now)}],grace:5*6e4,nowText:'new picks on the way',state:now=>WRS.bar(SPORT,now)});return}
  SuiteCountdown.mount(el,{sources:S&&Array.isArray(S.t)?[{name:CONF.label||'',t:S.t,m:S.m}]:[],label:'Next run',offLabel:'Off-season · next check',
    idle:S&&S.idle==='empty'?()=>document.documentElement.dataset.state==='off':null})})();
/* UFC: second top bar counting down to the next card. conf.cards holds the upcoming cards (name, prelims and main-card starts,
   UTC) read from ESPN's UFC schedule feed when the page was built; a card found in the board's own data (dash.json or the
   history CSV) is used too. Read-only: nothing here writes dash.json, weights.json or any schedule. */
(function(){const el=$('nc');if(!el||!window.SuiteCountdown)return;
  SuiteCountdown.mountEvent(el,{label:'Next card',events:Array.isArray(CONF.cards)?CONF.cards:[],extra:()=>window.__ncExtra||[]})})();
})();
