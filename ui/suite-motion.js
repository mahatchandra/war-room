/* suite-motion.js · suite UI 1.17 · shared by the 10 sport dashboards, the Sports Models Hub and the Yahoo Fantasy Manager.
   Two jobs: the slim countdown bar (<= 32px) and SuiteTime, which shows every time in the viewer's own time zone. Everything that moves is in suite-motion.css; this file only
   writes text and toggles classes, so it adds no layout work and no dependencies.

   Usage
     <div class="cd" id="cd" role="status" aria-live="off"></div>
     SuiteCountdown.mount(document.getElementById('cd'), {
       sources: [{name:'NBA', t:['08:23','10:17'], m:[10,11,12,1,2,3,4,5,6]}],  // run times HH:MM in America/Los_Angeles; m = active months (optional)
       label:   'Next run',     // in-season label
       offLabel:'Off-season · next check',      // shown in the same bar when the month is outside m (or idle() is true)
       idle:    () => false,                    // optional: page-level "nothing on the slate" test (Tennis uses it)
       showName:false,                          // true on pages with several sources: names the next one
       grace, nowText,                          // how long "Updating now" stays, and what it says
       state:now=>({label,off,blank})           // site.js: the label to show; blank = no countdown
     });
     A source may also carry d (days of the month), w (weekdays) or next(now), its own answer.
   Page-level constants only: nothing here reads or writes dash.json, weights.json or any schedule. */
(function(g){
  const TZ='America/Los_Angeles';
  const fmt=new Intl.DateTimeFormat('en-US',{timeZone:TZ,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'});
  const pp=ms=>{const o={};for(const x of fmt.formatToParts(new Date(ms)))if(x.type!=='literal')o[x.type]=+x.value;if(o.hour===24)o.hour=0;return o};
  const toUTC=(y,mo,d,h,mi)=>{const want=Date.UTC(y,mo-1,d,h,mi);let t=want+8*36e5;for(let i=0;i<3;i++){const p=pp(t);t+=want-Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)}return t};
  const two=n=>String(n).padStart(2,'0');
  function nextRun_(src,now){const T=(src.t||[]).map(x=>x.split(':').map(Number)).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);if(!T.length)return null;const p=pp(now);
    for(let k=0;k<400;k++){const dt=new Date(Date.UTC(p.year,p.month-1,p.day+k,12)),y=dt.getUTCFullYear(),mo=dt.getUTCMonth()+1,d=dt.getUTCDate();
      if(src.m&&!src.m.includes(mo))continue;if((src.d||src.w)&&!((src.d&&src.d.includes(d))||(src.w&&src.w.includes(dt.getUTCDay()))))continue;for(const [h,mi] of T){const u=toUTC(y,mo,d,h,mi);if(u>now)return u}}return null}
  /* the answer holds until that run starts, so it is kept: working it out takes hundreds of calendar conversions, too many for every second */
  const MEM=new WeakMap();function nextRun(src,now){if(src.next)return src.next(now);let L=MEM.get(src);const n=(src.t||[]).length;if(L){const c=L.find(c=>c.n===n&&now>=c.a&&now<c.v);if(c)return c.v}else MEM.set(src,L=[]);
    const v=nextRun_(src,now);if(v){L.unshift({a:now,v,n});if(L.length>4)L.pop()}return v}
  let MO=[0,0];const month=now=>{const k=Math.floor(now/6e4);if(MO[0]!==k)MO=[k,pp(now).month];return MO[1]};
  const offMonth=(src,now)=>!!(src.m&&!src.m.includes(month(now)));

  /* SuiteTime: every clock time a page shows, in the viewer's own time zone with its short name (PT, ET, GMT+1 ...).
     Run schedules stay anchored to America/Los_Angeles instants, so a countdown reads the same everywhere.
       SuiteTime.parse(v)          ms | null. Numbers are ms; ISO strings without a zone are UTC (the *_utc fields);
                                   Pacific strings such as "2026-12-19 21:30", "Dec 19, 9:30 PM PT" or "9:30 PM PT" are read as
                                   America/Los_Angeles (a bare clock time takes today's Pacific date).
       SuiteTime.time(v)           "8:23 AM PST"            SuiteTime.dayTime(v)  "Sun 8:23 AM PST"
       SuiteTime.dateTime(v)       "Dec 20, 8:23 AM PST"    SuiteTime.smart(v)    time() today, dayTime() this week, else dateTime()
       SuiteTime.zone              the viewer's IANA zone   Any value that cannot be parsed comes back unchanged. */
  const LOCAL=(()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||undefined}catch(e){return undefined}})();
  // zone label: the everyday short name where one exists (PT, MT, CT, ET), else the browser's own (MST, GMT+9, GMT+5:30)
  const ZN=(()=>{try{const v=new Intl.DateTimeFormat('en-US',{timeZone:LOCAL,timeZoneName:'shortGeneric'}).formatToParts(new Date()).find(x=>x.type==='timeZoneName').value;return /^[A-Z]{2,4}$/.test(v)?'shortGeneric':'short'}catch(e){return 'short'}})();
  const mk=o=>{try{return new Intl.DateTimeFormat('en-US',Object.assign({timeZone:LOCAL,timeZoneName:ZN},o))}catch(e){return new Intl.DateTimeFormat('en-US',o)}};
  const F={time:mk({hour:'numeric',minute:'2-digit'}),dayTime:mk({weekday:'short',hour:'numeric',minute:'2-digit'}),
    dateTime:mk({month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}),date:(()=>{try{return new Intl.DateTimeFormat('en-US',{timeZone:LOCAL,month:'short',day:'numeric'})}catch(e){return new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric'})}})(),full:mk({weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})};
  const dayKey=ms=>{try{return new Date(ms).toLocaleDateString('en-CA',{timeZone:LOCAL})}catch(e){return ''}};
  const MON={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
  function parse(v){if(v==null||v==='')return null;if(typeof v==='number')return isFinite(v)?v:null;if(v instanceof Date)return isNaN(v)?null:+v;
    let s=String(v).trim(),m;
    if((m=s.match(/^(\d{4})-(\d\d)-(\d\d)[T ](\d\d?):(\d\d)(?::(\d\d)(?:\.\d+)?)?\s*(Z|[+-]\d\d:?\d\d)?\s*(PT|PST|PDT|Pacific)?$/i))){
      if(m[7]){const t=Date.parse(s.replace(' ','T').replace(/\s*(PT|PST|PDT|Pacific)$/i,''));return isNaN(t)?null:t}
      if(m[8])return toUTC(+m[1],+m[2],+m[3],+m[4],+m[5])+(+(m[6]||0))*1000;
      const t=Date.parse(m[1]+'-'+m[2]+'-'+m[3]+'T'+m[4].padStart(2,'0')+':'+m[5]+':'+(m[6]||'00')+'Z');return isNaN(t)?null:t}
    if((m=s.match(/^(?:[A-Za-z]{3,9},?\s+)?(?:([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(?:(\d{4}),?\s+)?)?(\d{1,2}):(\d\d)\s*([AaPp])\.?[Mm]\.?\s*(?:PT|PST|PDT|Pacific)?$/))){
      const now=pp(Date.now());let y=m[3]?+m[3]:now.year,mo=now.month,d=now.day;
      if(m[1]){const k=MON[m[1].slice(0,3).toLowerCase()];if(!k)return null;mo=k;d=+m[2]}
      let h=+m[4]%12;if(/p/i.test(m[6]))h+=12;return toUTC(y,mo,d,h,+m[5])}
    const t=Date.parse(s);return isNaN(t)?null:t}
  const out=(f,v)=>{const ms=parse(v);if(ms==null)return v==null?'':String(v);try{return f.format(new Date(ms))}catch(e){return String(v)}};
  const SuiteTime={zone:LOCAL,parse,dayKey,time:v=>out(F.time,v),dayTime:v=>out(F.dayTime,v),dateTime:v=>out(F.dateTime,v),date:v=>out(F.date,v),full:v=>out(F.full,v),
    smart:(v,now)=>{const ms=parse(v);if(ms==null)return v==null?'':String(v);const n=now==null?Date.now():now,d=Math.abs(ms-n);
      return (dayKey(ms)===dayKey(n)&&d<864e5?F.time:d<6*864e5?F.dayTime:F.dateTime).format(new Date(ms))}};
  const setT=(e,v)=>{if(e&&e.textContent!==v)e.textContent=v};
  function mount(el,o){if(!el)return null;o=o||{};const S=(o.sources||[]).filter(s=>s&&(s.next||(Array.isArray(s.t)&&s.t.length)));
    const label=o.label||'Next run',offLabel=o.offLabel||'Off-season · next check',GRACE=o.grace||8*6e4;
    el.classList.add('cd');
    if(!S.length){el.innerHTML='<span class="dot"></span><span class="cd-k">Schedule pending</span>';return null}
    el.innerHTML='<span class="dot" aria-hidden="true"></span><span class="cd-k"><span class="cd-k1"></span><span class="cd-k2"></span></span><b class="cd-t"><span class="cd-hm">--:--:</span><span class="cd-s">--</span></b><span class="cd-w"></span>';
    const k1=el.querySelector('.cd-k1'),k2=el.querySelector('.cd-k2'),k={set t(v){const i=v.indexOf(' · ');setT(k1,i<0?v:v.slice(0,i));setT(k2,i<0?'':v.slice(i))}},hm=el.querySelector('.cd-hm'),ss=el.querySelector('.cd-s'),w=el.querySelector('.cd-w');let flip=false,lastS='';
    function pick(now){let best=null;for(const s of S){const n=nextRun(s,now);if(n&&(!best||n<best.n))best={n,s}}return best}
    function tick(force){if(document.hidden&&!force)return;const now=Date.now(),z=typeof o.state==='function'?o.state(now):null;
      if(z&&z.blank){el.classList.add('off');el.classList.remove('now');k.t=z.label;setT(hm,'');setT(ss,'');lastS='';setT(w,'');return}
      const live=S.filter(s=>!offMonth(s,now)),justRan=live.map(s=>({s,r:nextRun(s,now-GRACE)})).find(x=>x.r&&x.r<=now);
      if(justRan){el.classList.add('now');el.classList.remove('off');k.t='Updating now';setT(hm,SuiteTime.time(justRan.r));setT(ss,'');lastS='';
        setT(w,o.showName?'· '+justRan.s.name+' run':'· '+(o.nowText||'scheduled run'));return}
      el.classList.remove('now');const b=pick(now);if(!b){setT(hm,'--:--:');setT(ss,'--');return}
      const isOff=z?!!z.off:(!live.length)||(typeof o.idle==='function'&&!!o.idle());el.classList.toggle('off',isOff);
      k.t=z?z.label:isOff?offLabel:label;
      let s=Math.max(0,Math.round((b.n-now)/1000));const dd=Math.floor(s/86400);s-=dd*86400;
      setT(hm,(dd?dd+'d ':'')+two(Math.floor(s/3600))+':'+two(Math.floor(s%3600/60))+':');
      const sv=two(s%60);if(sv!==lastS){lastS=sv;ss.textContent=sv;flip=!flip;ss.className='cd-s '+(flip?'tk-a':'tk-b')}
      setT(w,'· '+(o.showName?b.s.name+' · ':'')+(isOff&&dd>=1?SuiteTime.date(b.n):SuiteTime.smart(b.n,now)))}
    let id=0;const go=()=>{clearInterval(id);if(document.hidden)return;tick(true);id=setInterval(tick,1000)};go();document.addEventListener('visibilitychange',go);
    return {stop(){clearInterval(id)},tick,nextRun:now=>{const b=pick(now==null?Date.now():now);return b&&b.n}}}
  /* mountEvent: a second bar with the same 28px geometry, counting down to the next dated event (UFC's next card).
     events = [{name, prelims, main, firm}] as UTC instants (firm:false = provisional times, shown as the date and "times TBC"); extra() may add events found in the page's own data. The countdown
     runs to the first bout (prelims, or the main card when prelims are unknown); times show in the viewer's zone. Phones
     show the start time only, wider screens add the card name and both start times. With no upcoming card: "Schedule TBD". */
  function mountEvent(el,o){if(!el)return null;o=o||{};el.classList.add('cd','cd-ev');
    el.innerHTML='<span class="dot" aria-hidden="true"></span><span class="cd-k">'+(o.label||'Next card')+'</span><b class="cd-t"><span class="cd-hm"></span><span class="cd-s"></span></b><span class="cd-w"><span class="ev-sep">· </span><span class="ev-n"></span><span class="ev-p"></span><span class="ev-m"></span><span class="ev-s"></span></span>';
    const q=c=>el.querySelector(c),k=q('.cd-k'),hm=q('.cd-hm'),ss=q('.cd-s'),n=q('.ev-n'),pr=q('.ev-p'),mn=q('.ev-m'),sh=q('.ev-s'),sep=q('.ev-sep');let lastS='',flip=false;
    const LIVE=o.liveMs||6*36e5;
    function pick(now){const L=(o.events||[]).concat(typeof o.extra==='function'?(o.extra()||[]):[]);let b=null;
      for(const e of L){if(!e)continue;const p=SuiteTime.parse(e.prelims),m=SuiteTime.parse(e.main),t=p!=null?p:m;if(t==null)continue;
        if((m!=null?m:t)+LIVE<now)continue;if(!b||t<b.t)b={t,p,m,name:e.name||'',firm:e.firm!==false}}return b}
    function tick(force){if(document.hidden&&!force)return;const now=Date.now(),b=pick(now);
      if(!b){el.classList.add('off','none');el.classList.remove('now');setT(k,o.pending||'Next card');setT(hm,'Schedule TBD');setT(ss,'');lastS='';
        setT(sep,'');setT(n,'');setT(pr,'');setT(mn,'');setT(sh,'');return}
      el.classList.remove('off','none');setT(k,o.label||'Next card');setT(sep,'· ');setT(n,b.name?b.name+' · ':'');
      if(b.firm){setT(pr,b.p!=null?'Prelims '+SuiteTime.full(b.p)+(b.m!=null?' · ':''):'');setT(mn,b.m!=null?(b.p!=null?'Main ':'Main card ')+SuiteTime.time(b.m):'');setT(sh,SuiteTime.dateTime(b.t))}
      else{setT(pr,SuiteTime.date(b.t)+' · ');setT(mn,'times TBC');setT(sh,SuiteTime.date(b.t)+' · times TBC')}
      if(b.t<=now){el.classList.add('now');setT(hm,'Live now');setT(ss,'');lastS='';return}
      el.classList.remove('now');let s=Math.max(0,Math.round((b.t-now)/1000));const dd=Math.floor(s/86400);s-=dd*86400;
      setT(hm,(dd?dd+'d ':'')+two(Math.floor(s/3600))+':'+two(Math.floor(s%3600/60))+':');
      const sv=two(s%60);if(sv!==lastS){lastS=sv;ss.textContent=sv;flip=!flip;ss.className='cd-s '+(flip?'tk-a':'tk-b')}}
    let id=0;const go=()=>{clearInterval(id);if(document.hidden)return;tick(true);id=setInterval(tick,1000)};go();document.addEventListener('visibilitychange',go);return {stop(){clearInterval(id)},tick}}
  g.SuiteCountdown={mount,mountEvent,nextRun,offMonth};g.SuiteTime=SuiteTime;
})(window);
