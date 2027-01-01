/* suite UI 1.17: record table marked rc-rec so its W-L-P, ROI and CLV cells stay on one line. */
/* record.js: "Model Record & Recent Results" card + collapsible "Nightly Post-Mortem" (identical copy in every sport artifact).
   Reads the page's own dash.json (suite_core 1.5 writes "record" and "post_mortem"; 1.6 adds "learning", the Self-Learning &
   Model Evolution readout shown inside the Post-Mortem). No writes, no network beyond dash.json.
   Placed right above the graded ledger (or at the end of the page when a dashboard has none). */
(function(){
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=x=>x===''||x==null||isNaN(+x)?null:+x;
const pc=x=>x==null?'–':Math.round(x*100)+'%';
const sg=(x,d=1)=>x==null?'–':(x>=0?'+':'−')+Math.abs(x*100).toFixed(d)+'%';
const pts=x=>x==null?'–':(x>=0?'+':'−')+Math.abs(x*100).toFixed(1);
const wlp=a=>a?`${a.w}-${a.l}${a.p?'-'+a.p:''}`:'–';
const u2=x=>x==null?'–':(x>=0?'+':'−')+Math.abs(x).toFixed(2)+'u';
function mount(){
  let s=document.getElementById('record-sec');
  if(s)return s.querySelector('.rc-host')||s;
  s=document.createElement('section');s.id='record-sec';s.setAttribute('aria-label','Model record');
  s.innerHTML='<div class="wrap"><div class="rc-host"></div></div>';
  const led=document.getElementById('ledger-sec');
  const main=document.querySelector('main')||document.body;
  if(led&&led.parentNode)led.parentNode.insertBefore(s,led);
  else{const ft=main.querySelector('footer')||document.querySelector('body>footer');ft&&ft.parentNode===main?main.insertBefore(s,ft):main.appendChild(s);}
  return s.querySelector('.rc-host');
}
const CUT='downgraded_pregame',CUTL='<span class="rc-cut">Downgraded pregame</span>';
/* the append-only record: every bet as first posted, and the ones still a bet at the last run before the start */
function posted(P){
  if(!P||!P.all)return '';
  const ret=a=>a.staked_u?a.staked_ret_u:a.units,cl=a=>a.roi==null?'':ret(a)>=0?'pos':'neg',n=P.all.n||0;
  const tile=(t,s,a)=>`<div class="rc-tile"><span>${t}</span><b>${wlp(a)}</b><em class="${cl(a)}">${a.roi==null?'no graded bets':a.staked_u?u2(a.staked_ret_u)+' · '+sg(a.staked_roi):u2(a.units)+' · '+sg(a.roi)}</em><small>${a.staked_u?`on ${(+a.staked_u).toFixed(2)}u staked · flat 1u each ${u2(a.units)}<br>`:''}${s}</small></div>`;
  const cell=a=>a.w+a.l+a.p?`${wlp(a)} <span class="rc-mut">${u2(ret(a))}</span>`:'–';
  const by=(P.by||[]).filter(g=>g.all.n).map(g=>`<tr><th scope="row">${esc(g.name)}</th><td>${cell(g.all)}</td><td>${cell(g.held)}</td><td>${cell(g.cut)}</td></tr>`).join('');
  return `<div class="rc-two">${tile('All Posted','every bet, as first posted',P.all)}${tile('Held to Tip','still a bet at the last run',P.held)}</div>
    <p class="rc-sum">${P.cut.n?`${n} posted = ${P.held.n} held + ${P.cut.n} cut before the start (${wlp(P.cut)}, ${u2(ret(P.cut))}).`:n?'No graded bet was cut before its start.':'No bet has been graded yet.'}${P.open?` ${P.open} still open.`:''}</p>
    ${by?`<div class="rc-tw"><table class="rc-t rc-by"><thead><tr><th scope="col">Bets</th><th scope="col">All Posted</th><th scope="col">Held to Tip</th><th scope="col">Cut</th></tr></thead><tbody>${by}</tbody></table></div>`:''}`;
}
function record(R){
  if(!R||!Array.isArray(R.splits))return '';
  const P=R.posted,rows=R.splits.filter(a=>!P||!/^(All Posted|Held to Tip|Cut before)/.test(a.name)).map(a=>`<tr${/^(Bets|All picks)/.test(a.name)?' class="rc-all"':''}><th scope="row">${esc(a.name)}</th><td>${wlp(a)}</td>
    <td class="${a.staked_roi==null?'':a.staked_roi>=0?'pos':'neg'}">${a.staked_u?sg(a.staked_roi)+`<span class="rc-mut"> ${u2(a.staked_ret_u)}</span>`:'–'}</td><td class="${a.roi==null?'':a.roi>=0?'pos':'neg'}">${a.roi==null?'–':sg(a.roi)}</td><td>${a.clv==null?'–':pts(a.clv)}</td></tr>`).join('');
  const un=(R.unpriced||[]).filter(a=>a.w+a.l).map(a=>`<tr><th scope="row">${esc(a.name)}</th><td>${a.w+a.l}</td><td>${pc(a.pred)}</td><td>${pc(a.hit)}</td></tr>`).join('');
  const L=R.last7||{};
  const rec=(R.recent||[]).map(r=>`<li><span class="rc-res ${esc(r.result)}">${r.result==='WIN'?'W':r.result==='LOSS'?'L':'P'}</span>
    <span class="rc-lab">${esc(r.label)}${r.status===CUT?' '+CUTL:''}</span><span class="rc-act">${esc(r.actual||'')}</span></li>`).join('');
  return `<div class="rc-card"><div class="rc-hd"><h2>Model Record</h2><span class="rc-pill">Last 7 days ${wlp(L)} · ${L.roi==null?'–':sg(L.roi)}</span></div>
    ${P?posted(P)+`<p class="rc-sub">A posted LOCK or PLAY never leaves this record. It is graded at the line, price and stake first posted, and a moved line stays one bet.</p><h3 class="rc-h3">Bets and small edges together</h3>`:''}
    <p class="rc-sub">Only lines with a real sportsbook price. Bets are LOCK and PLAY; small edges are never staked. “At stake” is what was actually staked; “Flat 1u” counts every pick the same.</p>
    <div class="rc-tw"><table class="rc-t rc-rec"><thead><tr><th scope="col">Split</th><th scope="col">W-L-P</th><th scope="col">At stake</th><th scope="col">Flat 1u</th><th scope="col">CLV</th></tr></thead>
    <tbody>${rows}</tbody></table></div>
    ${un?`<h3 class="rc-h3">Model accuracy without a price</h3><p class="rc-sub">Prop lines and touchdown chances no sportsbook had priced both ways. No bet, no units: only whether the model’s chance held up.</p>
    <div class="rc-tw"><table class="rc-t rc-cal"><thead><tr><th scope="col">Group</th><th scope="col">n</th><th scope="col">Pred</th><th scope="col">Hit</th></tr></thead><tbody>${un}</tbody></table></div>`:''}
    ${rec?`<h3 class="rc-h3">Recent results</h3><ul class="rc-list">${rec}</ul>`:'<p class="rc-sub">No settled picks yet.</p>'}
    <p class="rc-note">${esc(R.note||'')}</p></div>`;
}
function fw(p,v){
  if(v==null||isNaN(+v))return '–';v=+v;const u=p.unit||'';
  if(u==='market share')return Math.round(v*100)+'/'+Math.round(100-v*100)+' mkt';
  if(u==='model share')return Math.round(v*100)+'% model';
  if(u==='share')return v.toFixed(2);
  if(u==='prob pts')return (v>0?'+':v<0?'−':'')+Math.abs(v*100).toFixed(1)+' pts';
  if(u==='EV')return '+'+(v*100).toFixed(2).replace(/0$/,'')+'%';
  if(u==='games')return String(+v.toFixed(2));
  return (v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(2)+' '+u;
}
function fr(p){
  const u=p.unit||'',a=+p.lo,b=+p.hi;
  if(u==='market share'||u==='model share')return Math.round(a*100)+'–'+Math.round(b*100)+'%';
  if(u==='EV')return (a*100).toFixed(1)+'–'+(b*100).toFixed(1)+'%';
  if(u==='prob pts'&&a===-b)return '±'+(b*100).toFixed(1)+' pts';
  if(a===-b)return '±'+b.toFixed(2)+' '+u;
  return fw(p,a)+' – '+fw(p,b);
}
const gp=g=>g?`${pc(g.pred)} → ${pc(g.hit)} <span class="rc-mut">(${g.n})</span>`:'–';
const br=x=>x==null?'–':(+x).toFixed(3);
function learn(L){
  if(!L||!Array.isArray(L.params))return '';
  const P={};L.params.forEach(p=>P[p.key]=p);
  const al=(L.alerts||[]).map(a=>`<li><b>${esc(a.script)}</b>: ${esc(a.cause)} <span class="rc-mut">(${a.n})</span>${(a.examples||[]).length?`<div class="rc-mut">${a.examples.map(esc).join(' · ')}</div>`:''}</li>`).join('');
  const wr=L.params.map(p=>`<tr${p.moved?' class="mv"':''}><th scope="row">${esc(p.label)}</th><td>${fw(p,p.value)}</td><td>${fw(p,p.default)}</td>
    <td class="rc-mut">${fr(p)}</td></tr>`).join('');
  const lk=(L.locked||[]).map(x=>`<span class="rc-chip">Locked: ${esc(x.label)} <b>${esc(x.value)}</b></span>`).join('');
  const st={WATCHING:'w',STEADY:'s',READY:'r',TRIAL:'t',PAUSED:'x',BLOCKED:'x','AT BOUND':'s',FROZEN:'s'};
  const bk=(L.buckets||[]).map(b=>`<li><span class="rc-st ${st[b.state]||'s'}">${b.state==='WATCHING'?`WATCHING ${b.n}/${b.need}`:esc(b.state)}</span>
    <span class="rc-lab">${esc(b.label)}</span>${b.state==='WATCHING'?'':`<div class="rc-mut rc-bt">${esc(b.text||'')} · N=${b.n}</div>`}</li>`).join('');
  const lg=(L.log||[]).map(e=>{const p=P[e.param]||{};const m=e.metric==='ROI'?(x=>x==null?'–':sg(-x)):br;
    return `<li class="${e.action}"><div><span class="rc-st ${e.action==='rollback'?'x':e.action==='kept'?'s':'t'}">${e.action==='adjust'?'ADJUST':e.action==='kept'?'KEPT':'ROLLBACK'}</span>
    <b>${esc(e.date)}</b> · ${esc(e.label)} ${fw(p,e.before)} → ${fw(p,e.after)}</div>
    <div class="rc-mut">${esc(e.metric)} ${m(e.score_before)} → ${m(e.score_after)} · ${esc(e.reason)}</div></li>`}).join('');
  const M=L.metrics||{};
  const dx=[['Brier: blend vs market',M.brier_blend!=null?`${br(M.brier_blend)} vs ${br(M.brier_market)}`:'–'],
    ['Overs (pred → hit)',gp(M.over)],['Unders (pred → hit)',gp(M.under)],['Favorites',gp(M.fav)],['Underdogs',gp(M.dog)],
    ['Home sides',gp(M.home)],['Away sides',gp(M.away)],['DvP matchup picks',gp(M.dvp)],
    ['Margin error (actual − proj)',M.margin_err?`${M.margin_err.mean>=0?'+':'−'}${Math.abs(M.margin_err.mean).toFixed(1)} · MAE ${M.margin_err.mae.toFixed(1)} <span class="rc-mut">(${M.margin_err.n})</span>`:'–'],
    ['Pace / total error',M.total_err?`${M.total_err.mean>=0?'+':'−'}${Math.abs(M.total_err.mean).toFixed(1)} · MAE ${M.total_err.mae.toFixed(1)} <span class="rc-mut">(${M.total_err.n})</span>`:'–'],
    ['Beat the close (CLV &gt; 0)',gp(M.clv_pos)],['Lost the close',gp(M.clv_neg)]]
    .concat((M.tiers||[]).map(t=>[`Tier ${esc(t.group)}`,gp(t)]))
    .filter(r=>r[1]!=='–').map(r=>`<tr><th scope="row">${r[0]}</th><td>${r[1]}</td></tr>`).join('');
  const tr=L.trial?`<p class="rc-sub">Testing <b>${esc((P[L.trial.param]||{}).label||L.trial.param)}</b> ${fw(P[L.trial.param]||{},L.trial.before)} → ${fw(P[L.trial.param]||{},L.trial.after)} since ${esc(L.trial.date)}; kept only if the next ${L.eval_n} graded picks score no worse than the snapshot (Brier ${br(L.trial.base_score)}).</p>`:'';
  return `<section class="rc-ln"><h3 class="rc-h3 rc-lh">Self-Learning &amp; Model Evolution</h3>
    ${L.found?'':`<p class="rc-sub">This run used the built-in defaults: no saved weights.json was loaded.</p>`}
    ${al?`<h4 class="rc-h4 rc-bad">Tier 1 bug alerts (never tuned around)</h4><ul class="rc-bias rc-al">${al}</ul>`:''}
    ${L.frozen?'<p class="rc-sub"><b>Frozen.</b> Weights stay where they are while clean bets build up; the buckets below only watch.</p>':''}${tr}
    <h4 class="rc-h4">Active weights vs defaults</h4><div class="rc-tw"><table class="rc-t rc-w"><thead><tr><th scope="col">Weight</th><th scope="col">Now</th><th scope="col">Default</th><th scope="col">Safe range</th></tr></thead><tbody>${wr}</tbody></table></div>
    ${lk?`<div class="rc-why rc-lk">${lk}</div>`:''}
    <h4 class="rc-h4">Learning buckets</h4><ul class="rc-list rc-bk">${bk}</ul>
    <h4 class="rc-h4">Evolution log</h4>${lg?`<ul class="rc-list rc-lg">${lg}</ul>`:'<p class="rc-sub">No automatic changes yet.</p>'}
    ${dx?`<h4 class="rc-h4">Diagnostics, last ${L.window_days||60} days</h4><div class="rc-tw"><table class="rc-t rc-dx"><tbody>${dx}</tbody></table></div>`:''}
    <p class="rc-note">${esc(L.note||'')}</p></section>`;
}
function pm(P,L){
  if(!P&&!L)return '';
  P=P||{};const lr=learn(L);
  if(!P.date)return `<details class="rc-pm"><summary><span>Nightly Post-Mortem</span><span class="rc-pill">nothing settled yet</span></summary>${lr?`<div class="rc-pmb">${lr}</div>`:''}</details>`;
  const loss=(P.losses||[]).map(x=>`<li><div class="rc-lab">${esc(x.label)}${x.actual?` <span class="rc-act">· ${esc(x.actual)}</span>`:''}</div>
    <div class="rc-why">${(x.why||[]).map(w=>`<span class="rc-chip">${esc(w)}</span>`).join('')}</div></li>`).join('');
  const rs=(P.reasons||[]).map(r=>`<span class="rc-chip">${esc(r.name)} <b>${r.n}</b></span>`).join('');
  const bias=(P.bias||[]).map(b=>`<li class="${b.flag?'flag':''}">${esc(b.text)}${b.flag?` · <b>${esc(b.flag)}</b>`:''}</li>`).join('');
  const cal=(P.calibration||[]).map(c=>`<tr${c.small?' class="sm"':''}><th scope="row">${esc(c.group)}</th><td>${c.n}</td><td>${pc(c.pred)}</td><td>${pc(c.hit)}</td>
    <td class="${Math.abs(c.gap)>=0.08&&!c.small?(c.gap<0?'neg':'pos'):''}">${c.gap>=0?'+':'−'}${Math.abs(Math.round(c.gap*100))}</td></tr>`).join('');
  return `<details class="rc-pm"><summary><span>Nightly Post-Mortem</span><span class="rc-pill">${esc(P.date)} · ${wlp(P)}${P.units!=null?' · flat '+u2(P.units):''}</span></summary>
    <div class="rc-pmb">
    <h3 class="rc-h3">Where it went wrong</h3>${loss?`<ul class="rc-list rc-loss">${loss}</ul>`:'<p class="rc-sub">No losses on the latest settled night.</p>'}
    ${rs?`<h3 class="rc-h3">Loss causes, last 7 days</h3><div class="rc-why">${rs}</div>`:''}
    ${bias?`<h3 class="rc-h3">Over / Under check</h3><ul class="rc-bias">${bias}</ul>`:''}
    ${(P.notes||[]).length?`<ul class="rc-bias">${P.notes.map(n=>`<li class="flag">${esc(n)}</li>`).join('')}</ul>`:''}
    ${cal?`<h3 class="rc-h3">Calibration, last 30 days</h3><div class="rc-tw"><table class="rc-t rc-cal"><thead><tr><th scope="col">Group</th><th scope="col">n</th><th scope="col">Pred</th><th scope="col">Hit</th><th scope="col">Gap</th></tr></thead><tbody>${cal}</tbody></table></div>
      <p class="rc-note">Pred = average model + market win chance; Hit = actual win rate (pushes left out). Faded rows have fewer than 10 picks.</p>`:''}
    ${lr}
    </div></details>`;
}
function render(D){
  if(!D||(!D.record&&!D.post_mortem&&!D.learning))return;
  const host=mount();host.innerHTML=record(D.record)+pm(D.post_mortem,D.learning);
}
/* built when Engine Details is first opened, from the dash.json the board has already read */
const go=()=>(window.WR&&WR.dash?WR.dash():fetch('dash.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()})).then(render).then(()=>document.dispatchEvent(new Event('wr-record'))).catch(()=>{});
document.addEventListener('wr-data',()=>{if(document.querySelector('#record-sec .rc-card'))go()});
const eng=document.getElementById('engine');if(eng&&!eng.open)eng.addEventListener('toggle',go,{once:true});else go();
})();
