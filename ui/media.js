/* media.js · one picture resolver for every logo, school mark, badge, headshot and flag on the Hub and the 10 sport pages.
   A picture is asked for by sport, kind and ESPN id, never by a guessed name. It is looked for in this order:
     1. the site's own files (art/tk, s/<sport>/art, listed in art/assets.json)
     2. ESPN's image server, by the id (or the pro team's code) for that sport
     3. a second public mirror: none is set up (MIRROR stays empty)
     4. a plain silhouette. No letters stand in for a picture.
   An address that fails is remembered for the visit and never asked for again. Names count only when they match exactly after accents,
   punctuation and Jr. / Sr. are dropped, and a name that fits two ids fits neither. */
(function(g){
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slug=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g,' ').replace(/[^a-z0-9]/g,'');
const DEAD=new Map(),MISS=new Map(),IDS=new Map(),MIRROR=null;
const LGS={cfb:'ncaa',cbb:'ncaa',soccer:'soccer'},HSL={nba:'nba',wnba:'wnba',nfl:'nfl',cfb:'college-football',cbb:'mens-college-basketball',nhl:'nhl',mlb:'mlb',ufc:'mma',tennis:'tennis',soccer:'soccer'};
const cdn=(p,w)=>`https://a.espncdn.com/combiner/i?img=/i/${p}.png&w=${w}&h=${w}`;
const key=(s,kind,id)=>(kind==='team'&&LGS[s]==='ncaa'?'ncaa':s)+'|'+kind+'|'+id;
/* a failed address: ESPN's is dropped for the visit; one of the site's own files gets two more chances, half a minute apart, for a bad connection */
const fail=u=>{const d=DEAD.get(u)||{n:0};DEAD.set(u,{n:d.n+1,t:Date.now()})},dead=u=>{const d=DEAD.get(u);return !!d&&(/^https?:/.test(u)||d.n>2||Date.now()-d.t<3e4)};
/* known names -> id, per sport and kind; two ids under one name cancel out */
function learn(s,kind,name,id){if(!name||!id)return;const k=key(s,kind,slug(name)),o=IDS.get(k);IDS.set(k,o&&o!==String(id)?'?':String(id))}
function idOf(s,kind,name){const v=IDS.get(key(s,kind,slug(name)));return v&&v!=='?'?v:''}
function urls(q){const U=q.src?[].concat(q.src).filter(Boolean):[],s=q.s,id=q.gone?'':String(q.id||'');      // gone: the last data run asked ESPN and it has no picture under this id
  if(q.kind==='team'){const L=LGS[s];if(L&&/^\d+$/.test(id))U.push(cdn(`teamlogos/${L}/500-dark/${id}`,80),cdn(`teamlogos/${L}/500/${id}`,80));else if(!L&&HSL[s]&&/^[a-z]{2,4}$/i.test(q.abbr||'')&&s!=='ufc'&&s!=='tennis')U.push(cdn(`teamlogos/${s}/500/${q.abbr.toLowerCase()}`,80))}
  if(q.kind==='player'&&HSL[s]&&/^\d+$/.test(id))U.push(cdn(`headshots/${HSL[s]}/players/full/${id}`,96)+'&scale=crop');
  if(q.flag)U.push(q.flag);if(MIRROR)U.push(MIRROR(q));return U.filter(u=>!dead(u))}
const ART={team:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l8 3v6c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10v-6z" fill="#27344B" stroke="#4A5B78" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  player:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="#1A2436"/><circle cx="12" cy="9" r="4.2" fill="#4A5B78"/><path d="M3.5 24c0-5.5 3.8-8.5 8.5-8.500s8.5 3 8.5 8.500z" fill="#4A5B78"/></svg>'};
const blank=(kind,cls,st,m)=>`<span class="${esc(cls)} ph" data-im="${esc(m)}"${st?` style="${esc(st)}"`:''}>${ART[kind]||ART.team}</span>`;
/* q: s sport, kind team|player|badge, id, abbr, src local file(s), flag, name, cls, st style, w pixels, eager */
function img(q){const m=key(q.s,q.kind,q.id||slug(q.name)),U=urls(q);if(!U.length){MISS.set(m,q.name||q.id||'');return blank(q.kind,q.cls,q.st,m)}
  return `<img class="${esc(q.cls)}" src="${esc(U[0])}" alt="${esc(q.alt||'')}" width="${q.w||24}" height="${q.w||24}"${q.eager?'':' loading="lazy"'} decoding="async" data-im="${esc(m)}" data-k="${esc(q.kind)}"${U.length>1?` data-nx="${esc(U.slice(1).join(' '))}"`:''}${q.name?` data-nm="${esc(q.name)}"`:''}${q.st?` style="${esc(q.st)}"`:''}>`}
document.addEventListener('error',e=>{const t=e.target;if(!t||t.tagName!=='IMG'||!t.dataset.im)return;fail(t.getAttribute('src'));
  const L=(t.dataset.nx||'').split(' ').filter(u=>u&&!dead(u));if(L.length){t.dataset.nx=L.slice(1).join(' ');t.src=L[0];return}
  MISS.set(t.dataset.im,t.dataset.nm||'');const x=document.createElement('template');x.innerHTML=blank(t.dataset.k,t.className,t.getAttribute('style')||'',t.dataset.im);t.replaceWith(x.content.firstChild)},true);
g.WRM={img,learn,idOf,slug,missing:()=>[...MISS],failed:()=>[...DEAD.keys()]};
})(window);
