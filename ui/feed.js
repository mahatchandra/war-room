/* feed.js · reads one ESPN file and keeps only what the pages show. live.js runs it as a background worker, so that taking apart a file of up
   to a megabyte never holds up scrolling or the ticker. Where a browser has no workers the page runs the same code itself. */
(function(g){
'use strict';
const key=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g,' ').replace(/[^a-z0-9]/g,'');
const keep=(o,K)=>{const r={};if(o)for(const k of K)if(o[k]!=null)r[k]=o[k];return r};
const lite=st=>({clock:st.clock,displayClock:st.displayClock,period:st.period,type:keep(st.type,['name','state','shortDetail','description'])});
const comp=(c,e)=>({id:c.id||e.id,date:c.date||e.date,status:lite(c.status||e.status||{}),
  situation:c.situation?{...keep(c.situation,['outs','possession','downDistanceText','shortDownDistanceText','possessionText','isRedZone']),last:String((((c.situation||{}).lastPlay||{}).type||{}).text||'')}:null,
  competitors:(c.competitors||[]).map(x=>({...keep(x,['id','homeAway','winner','possession']),score:x.score==null?null:String(x.score.displayValue??x.score),linescores:(x.linescores||[]).map(z=>keep(z,['value','winner']))}))});
/* a scoreboard, or one game of it: every game's state */
const flat=d=>(d.events||(d.competitions||d.groupings?[d]:[])).flatMap(e=>(e.competitions||(e.groupings||[]).flatMap(x=>x.competitions||[])).map(c=>[c,e]));
const board=(d,ids)=>flat(d).map(([c,e])=>comp({...c,id:ids&&!ids.includes(String(c.id))&&ids.includes(String(e.id))?e.id:c.id},e)).filter(c=>!ids||ids.includes(String(c.id)));
/* games the page has never heard of, as the same small record the saved files use (suite_war.py event_games). q = quiet: too minor for the other pages' score bar */
const slim=(c,e,s,p,now)=>{const T=c.competitors||[],t=Date.parse(c.date||e.date);if(T.length!==2||!(t>now-108e6&&t<now+13e7))return null;const st=c.status||e.status||{},ty=st.type||{},o={i:String(c.id||e.id),s,p,t:c.date||e.date,st:ty.state||'pre',d:''};
  if(/POSTPONED|CANCELED|FORFEIT/.test(ty.name||'')){o.st='post';o.off=ty.description||'Postponed'}if(c.neutralSite)o.neu=1;const b=c.broadcast||(c.broadcasts||[]).flatMap(x=>x.names||[])[0];if(b)o.tv=String(b).slice(0,18);
  const L=(c.odds||[]).find(Boolean);if(L&&o.st==='pre'){if(L.details)o.ln=String(L.details).slice(0,16);if(+L.overUnder)o.ou=+L.overUnder}
  for(const x of T){const m=x.team||x.athlete||{},w=x.homeAway?x.homeAway==='home':x.order===2,r=(x.curatedRank||{}).current,q={id:String(m.id||x.id||''),a:String(m.abbreviation||m.shortName||m.displayName||'').slice(0,18),n:String(m.shortDisplayName||m.displayName||''),c:'#'+(m.color||'3a4256')};
    if((s==='cbb'||s==='cfb')&&r&&r<=25)q.ap=+r;if(!q.a)return null;o[w?'h':'a']=q}
  if(!o.h||!o.a)return null;if(s==='tennis'||(s==='cbb'&&!o.h.ap&&!o.a.ap))o.q=1;return o};
/* the game state a box score carries. It has no running clock in seconds, so ESPN's own clock text is read */
function head(d){const c=((d.header||{}).competitions||[])[0];if(!c)return null;const m=/^(\d+):(\d\d)/.exec((c.status||{}).displayClock||''),P=d.plays||[],o=comp(c,{});o.situation=null;
  o.status.clock=m?m[1]*60+ +m[2]:null;o.last=P.length?String((P[P.length-1].type||{}).text||'')+' '+String(P[P.length-1].text||'').slice(0,40):'';return o}
function parseBox(d,final){const E=new Map();
  for(const t of (d.boxscore||{}).players||[])for(const s of t.statistics||[]){const gp=String(s.name||s.type||'').toLowerCase(),L=(s.labels||[]).map(x=>String(x).toUpperCase());
    for(const a of s.athletes||[]){const id=String((a.athlete||{}).id||''),nm=(a.athlete||{}).displayName||'';if(!id)continue;const x=E.get(id)||{id,n:nm,k:key(nm),tm:String((t.team||{}).id||''),g:{}};if(a.didNotPlay)x.dnp=1;
      if((a.stats||[]).length)x.g[gp]=Object.fromEntries(L.map((l,i)=>[l,a.stats[i]]));E.set(id,x)}}
  const td=(d.scoringPlays||[]).find(x=>(x.scoringType||{}).name==='touchdown'||/^TD$/i.test((x.type||{}).abbreviation||''));let first=null;
  if(td){const s=String(td.text||''),m=/\bpass (?:complete )?to (.+?)(?: for\b|,|\(|$)/i.exec(s)||/^(.+?)\s+(?:\d+ (?:yd|yard)|run\b|rush\b|interception|fumble|punt|kick|blocked|return)/i.exec(s),w=m&&key(m[1]);first='?';
    if(w){const T=[...E.values()].filter(x=>x.tm===String((td.team||{}).id||x.tm)),I=/^([a-z])\.?\s*(.+)$/i.exec(m[1].trim()),A=T.filter(x=>x.k===w),B=A.length||!/^[a-z]\./i.test(m[1].trim())?A:T.filter(x=>x.k[0]===I[1].toLowerCase()&&x.k.endsWith(key(I[2])));if(B.length===1)first=B[0].id}}
  return {E,first,final,at:Date.now()}}
/* one read. {ok, c: game states, box, kb} or {ok:0, code} */
async function read(q,signal){const r=await fetch(q.u,{cache:'no-store',signal});if(!r.ok)return {ok:0,code:r.status};const t=await r.text(),d=JSON.parse(t);
  if(q.k!=='sum'){if(!q.s)return {ok:1,c:board(d,q.ids),kb:t.length>>10};
    const K=new Set(q.ids||[]),now=Date.now(),nw=flat(d).filter(([c,e])=>!K.has(String(c.id||e.id))&&!K.has(String(e.id))).map(([c,e])=>slim(c,e,q.s,q.p,now)).filter(Boolean);
    return {ok:1,nw,c:board(d,(q.ids||[]).concat(nw.map(o=>o.i))),kb:t.length>>10}}
  const h=head(d),B=parseBox(d,q.fin);let n=0;for(const x of JSON.stringify([...B.E.values()].map(x=>x.g))+B.first)n=(n*31+x.charCodeAt(0))|0;B.sig=n;return {ok:1,c:h?[h]:[],box:B,kb:t.length>>10}}
g.WRF={key,board,slim,head,parseBox,read};
if(typeof document==='undefined'){const C=new Map();g.onmessage=async e=>{const q=e.data;if(q.stop){for(const c of C.values())c.abort();C.clear();return}
  const c=new AbortController(),t=setTimeout(()=>c.abort(),12e3);C.set(q.n,c);let r;try{r=await read(q,c.signal)}catch(x){r={ok:0,code:0}}clearTimeout(t);C.delete(q.n);r.n=q.n;g.postMessage(r)}}
})(typeof self!=='undefined'?self:this);
