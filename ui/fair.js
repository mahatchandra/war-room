/* fair.js (Tennis only): renders dash.json extra.fair_board — every unstarted singles match the engine saw, with the model's fair
   prices, fair game line, projected total games and straight-sets chance. Matches already on the priced slate are skipped here
   (they show in the slate). Fair lines are never bets. Also names the tennis set-spread market in the slate. Read-only. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const am=a=>a==null||isNaN(+a)?'–':(+a>0?'+'+Math.round(+a):'−'+Math.abs(Math.round(+a)));
const pct=x=>x==null||isNaN(+x)?'–':Math.round(+x*100)+'%';
/* war room UI: the viewer's own time zone, and no book name */
const ptT=s=>window.SuiteTime?SuiteTime.smart(SuiteTime.parse(s),Date.now()):String(s||'');
const SK={'hard':'H','clay':'C','grass':'G','indoor hard':'I'};
function card(r){
  const ph=+r.p_home,favH=ph>=0.5,gl=+r.games_home;
  const fav=favH?r.home:r.away,glabs=Math.abs(gl);
  return `<article class="fb"><div class="fb-hd"><span class="fb-ev"><span class="fb-chip ${SK[r.surface]||'H'}">${esc(r.surface)}</span>${esc(r.tour)} · ${esc(r.event)}${r.round?' · '+esc(r.round):''} · Bo${esc(r.bo)}</span><span class="fb-t n">${esc(ptT(r.start_utc))}</span></div>
  <div class="fb-pl"><span class="${favH?'':'fav'}">${esc(r.away)}</span><b class="n">${am(r.fair_away)}</b><i class="n">${pct(1-ph)}</i>
  <span class="${favH?'fav':''}">${esc(r.home)}</span><b class="n">${am(r.fair_home)}</b><i class="n">${pct(ph)}</i></div>
  <div class="fb-ft"><span>Games <b class="n">${glabs?esc(fav)+' −'+glabs:'even'}</b></span><span>Total <b class="n">${esc(r.total)}</b></span><span>Straight sets <b class="n">${pct(favH?r.p_straight_home:r.p_straight_away)}</b></span>${r.book?'<span>Priced</span>':'<span>No odds posted, no bet</span>'}</div>
  ${r.known===false?'<div class="fb-note">Thin rating history for one player: treat as rough.</div>':''}</article>`}
function render(D){
  const sec=$('sec-fair'),host=$('fair');if(!sec||!host)return;
  const ex=(D&&D.extra)||{},B=Array.isArray(ex.fair_board)?ex.fair_board:[];
  const priced=new Set((D.slate||[]).map(r=>String(r.game_id||'')));
  const now=Date.now();
  const rows=B.filter(r=>r&&!priced.has(String(r.id))&&new Date(r.start_utc).getTime()>now-15*60e3);
  sec.hidden=!rows.length;
  $('fair-n')&&($('fair-n').textContent=rows.length?rows.length+(rows.length>1?' matches':' match'):'');
  host.innerHTML=rows.length?`<div class="fb-grid">${rows.map(card).join('')}</div><p class="fine">Model fair prices with no book line yet. Nothing here is a bet until a price is posted and clears the +2% edge gate.</p>`:'';
}
function relabel(){document.querySelectorAll('.ln-oth .ln-k').forEach(k=>{if(k.textContent==='set_spread')k.textContent='Sets'})}
fetch('dash.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(D=>{if(D)render(D)}).catch(()=>{});
const s=$('slate');if(s&&window.MutationObserver)new MutationObserver(relabel).observe(s,{childList:true,subtree:true});
})();
