/* search.js · suite UI 1.17.2 · search bar for the 10 sport dashboards (identical copy in every sport artifact).
   Filters the cards already on the page as you type: Top Plays, Player Props (by game), Parlays, the Slate and the tennis Fair Lines.
   Matches team names, abbreviations, matchups and player names; case, accents and punctuation don't matter. Each word you type
   must start a word on the card, so "la" finds the Lakers and not Atlanta. The bar only shows while the page has a board to
   search, so an off-season or no-slate page looks as it did before.
   View only: it adds and removes the class q-x on cards that are already there. No network, storage or writes. */
(function(){
'use strict';
const CONF=(()=>{try{return JSON.parse((document.getElementById('conf')||{}).textContent||'{}')}catch(e){return{}}})();
const SPORT=String(CONF.sport||'').toLowerCase();
/* Full names for the leagues whose boards print abbreviations. KEY,KEY2=City Name,extra nickname */
const TEAMS={
  nba:"ATL=Atlanta Hawks;BOS=Boston Celtics;BKN,BRK=Brooklyn Nets;CHA,CHO=Charlotte Hornets;CHI=Chicago Bulls;CLE=Cleveland Cavaliers,Cavs;DAL=Dallas Mavericks,Mavs;DEN=Denver Nuggets;DET=Detroit Pistons;GS,GSW=Golden State Warriors,Dubs;HOU=Houston Rockets;IND=Indiana Pacers;LAC=LA Clippers,Los Angeles Clippers;LAL=Los Angeles Lakers,LA Lakers;MEM=Memphis Grizzlies;MIA=Miami Heat;MIL=Milwaukee Bucks;MIN=Minnesota Timberwolves,Wolves;NO,NOP=New Orleans Pelicans;NY,NYK=New York Knicks;OKC=Oklahoma City Thunder;ORL=Orlando Magic;PHI=Philadelphia 76ers,Sixers;PHX,PHO=Phoenix Suns;POR=Portland Trail Blazers;SAC=Sacramento Kings;SA,SAS=San Antonio Spurs;TOR=Toronto Raptors;UTAH,UTA=Utah Jazz;WSH,WAS=Washington Wizards",
  wnba:"ATL=Atlanta Dream;CHI=Chicago Sky;DAL=Dallas Wings;GS,GSV=Golden State Valkyries;HOU=Houston Comets;IND=Indiana Fever;LV,LVA=Las Vegas Aces;LA,LAS=Los Angeles Sparks,LA Sparks;MIN=Minnesota Lynx;NY,NYL=New York Liberty;PHX,PHO=Phoenix Mercury;POR=Portland Fire;SEA=Seattle Storm;TOR=Toronto Tempo;WSH,WAS=Washington Mystics",
  nfl:"ARI,ARZ=Arizona Cardinals;ATL=Atlanta Falcons;BAL=Baltimore Ravens;BUF=Buffalo Bills;CAR=Carolina Panthers;CHI=Chicago Bears;CIN=Cincinnati Bengals;CLE=Cleveland Browns;DAL=Dallas Cowboys;DEN=Denver Broncos;DET=Detroit Lions;GB=Green Bay Packers;HOU=Houston Texans;IND=Indianapolis Colts;JAX,JAC=Jacksonville Jaguars,Jags;KC=Kansas City Chiefs;LV=Las Vegas Raiders;LAC=Los Angeles Chargers,LA Chargers;LAR,LA=Los Angeles Rams,LA Rams;MIA=Miami Dolphins;MIN=Minnesota Vikings;NE=New England Patriots,Pats;NO=New Orleans Saints;NYG=New York Giants;NYJ=New York Jets;PHI=Philadelphia Eagles;PIT=Pittsburgh Steelers;SF=San Francisco 49ers,Niners;SEA=Seattle Seahawks;TB=Tampa Bay Buccaneers,Bucs;TEN=Tennessee Titans;WSH,WAS=Washington Commanders",
  nhl:"ANA=Anaheim Ducks;BOS=Boston Bruins;BUF=Buffalo Sabres;CGY=Calgary Flames;CAR=Carolina Hurricanes,Canes;CHI=Chicago Blackhawks;COL=Colorado Avalanche,Avs;CBJ=Columbus Blue Jackets;DAL=Dallas Stars;DET=Detroit Red Wings;EDM=Edmonton Oilers;FLA=Florida Panthers;LA,LAK=Los Angeles Kings,LA Kings;MIN=Minnesota Wild;MTL,MON=Montreal Canadiens,Habs;NSH=Nashville Predators,Preds;NJ,NJD=New Jersey Devils;NYI=New York Islanders;NYR=New York Rangers;OTT=Ottawa Senators;PHI=Philadelphia Flyers;PIT=Pittsburgh Penguins,Pens;SJ,SJS=San Jose Sharks;SEA=Seattle Kraken;STL=St. Louis Blues;TB,TBL=Tampa Bay Lightning,Bolts;TOR=Toronto Maple Leafs;UTAH,UTA=Utah Mammoth;VAN=Vancouver Canucks,Nucks;VGK=Vegas Golden Knights;WSH,WAS=Washington Capitals,Caps;WPG=Winnipeg Jets",
  mlb:"ARI,AZ=Arizona Diamondbacks,D-backs Dbacks;ATH,OAK=Athletics,As;ATL=Atlanta Braves;BAL=Baltimore Orioles;BOS=Boston Red Sox;CHC=Chicago Cubs;CHW,CWS=Chicago White Sox;CIN=Cincinnati Reds;CLE=Cleveland Guardians;COL=Colorado Rockies;DET=Detroit Tigers;HOU=Houston Astros;KC,KCR=Kansas City Royals;LAA=Los Angeles Angels,LA Angels;LAD=Los Angeles Dodgers,LA Dodgers;MIA=Miami Marlins;MIL=Milwaukee Brewers;MIN=Minnesota Twins;NYM=New York Mets;NYY=New York Yankees,Yanks;PHI=Philadelphia Phillies;PIT=Pittsburgh Pirates;SD,SDP=San Diego Padres;SF,SFG=San Francisco Giants;SEA=Seattle Mariners;STL=St. Louis Cardinals;TB,TBR=Tampa Bay Rays;TEX=Texas Rangers;TOR=Toronto Blue Jays;WSH,WSN=Washington Nationals",
  cfb:"AFA=Air Force Falcons;AKR=Akron Zips;ALA=Alabama Crimson Tide;APP=App State Mountaineers;ARIZ=Arizona Wildcats;ARK=Arkansas Razorbacks;ARMY=Army Black Knights;ARST=Arkansas State Red Wolves;ASU=Arizona State Sun Devils;AUB=Auburn Tigers;BALL=Ball State Cardinals;BAY=Baylor Bears;BC=Boston College Eagles;BGSU=Bowling Green Falcons;BOIS=Boise State Broncos;BUFF=Buffalo Bulls;BYU=BYU Cougars;CAL=California Golden Bears;CCU=Coastal Carolina Chanticleers;CIN=Cincinnati Bearcats;CLEM=Clemson Tigers;CLT=Charlotte 49ers;CMU=Central Michigan Chippewas;COLO=Colorado Buffaloes;CONN=UConn Huskies;CSU=Colorado State Rams;DEL=Delaware Blue Hens;DUKE=Duke Blue Devils;ECU=East Carolina Pirates;EMU=Eastern Michigan Eagles;FAU=Florida Atlantic Owls;FIU=Florida International Panthers;FLA=Florida Gators;FRES=Fresno State Bulldogs;FSU=Florida State Seminoles;GASO=Georgia Southern Eagles;GAST=Georgia State Panthers;GT=Georgia Tech Yellow Jackets;HAW=Hawai'i Rainbow Warriors;HOU=Houston Cougars;ILL=Illinois Fighting Illini;IOWA=Iowa Hawkeyes;ISU=Iowa State Cyclones;IU=Indiana Hoosiers;JMU=James Madison Dukes;JXST=Jacksonville State Gamecocks;KENN=Kennesaw State Owls;KENT=Kent State Golden Flashes;KSU=Kansas State Wildcats;KU=Kansas Jayhawks;LIB=Liberty Flames;LOU=Louisville Cardinals;LSU=LSU Tigers;LT=Louisiana Tech Bulldogs;MOH=Miami (OH) RedHawks;MASS=Massachusetts Minutemen;MD=Maryland Terrapins;MEM=Memphis Tigers;MIA=Miami Hurricanes;MICH=Michigan Wolverines;MINN=Minnesota Golden Gophers;MISS=Ole Miss Rebels;MIZ=Missouri Tigers;MOST=Missouri State Bears;MRSH=Marshall Thundering Herd;MSST=Mississippi State Bulldogs;MSU=Michigan State Spartans;MTSU=Middle Tennessee Blue Raiders;NAVY=Navy Midshipmen;NCSU=NC State Wolfpack;ND=Notre Dame Fighting Irish;NDSU=North Dakota State Bison;NEB=Nebraska Cornhuskers;NEV=Nevada Wolf Pack;NIU=Northern Illinois Huskies;NMSU=New Mexico State Aggies;NU=Northwestern Wildcats;ODU=Old Dominion Monarchs;OHIO=Ohio Bobcats;OKST=Oklahoma State Cowboys;ORE=Oregon Ducks;ORST=Oregon State Beavers;OSU=Ohio State Buckeyes;OU=Oklahoma Sooners;PITT=Pittsburgh Panthers;PSU=Penn State Nittany Lions;PUR=Purdue Boilermakers;RICE=Rice Owls;RUTG=Rutgers Scarlet Knights;SAC=Sacramento State Hornets;SC=South Carolina Gamecocks;SDSU=San Diego State Aztecs;SHSU=Sam Houston Bearkats;SJSU=San José State Spartans;SMU=SMU Mustangs;STAN=Stanford Cardinal;SYR=Syracuse Orange;TAM=Texas A&M Aggies;TCU=TCU Horned Frogs;TEM=Temple Owls;TENN=Tennessee Volunteers;TEX=Texas Longhorns;TLSA=Tulsa Golden Hurricane;TOL=Toledo Rockets;TROY=Troy Trojans;TTU=Texas Tech Red Raiders;TULN=Tulane Green Wave;TXST=Texas State Bobcats;UAB=UAB Blazers;UCF=UCF Knights;UCLA=UCLA Bruins;UGA=Georgia Bulldogs;UK=Kentucky Wildcats;UL=Louisiana Ragin' Cajuns;ULM=UL Monroe Warhawks;UNC=North Carolina Tar Heels;UNLV=UNLV Rebels;UNM=New Mexico Lobos;UNT=North Texas Mean Green;USA=South Alabama Jaguars;USC=USC Trojans;USF=South Florida Bulls;USM=Southern Miss Golden Eagles;USU=Utah State Aggies;UTAH=Utah Utes;UTEP=UTEP Miners;UTSA=UTSA Roadrunners;UVA=Virginia Cavaliers;VAN=Vanderbilt Commodores;VT=Virginia Tech Hokies;WAKE=Wake Forest Demon Deacons;WASH=Washington Huskies;WIS=Wisconsin Badgers;WKU=Western Kentucky Hilltoppers;WMU=Western Michigan Broncos;WSU=Washington State Cougars;WVU=West Virginia Mountaineers;WYO=Wyoming Cowboys"
};
const norm=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/['’.]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const FULL={};for(const e of (TEAMS[SPORT]||'').split(';')){const i=e.indexOf('=');if(i<0)continue;const ks=e.slice(0,i).split(','),v=ks.concat(e.slice(i+1).split(','));for(const k of ks)FULL[k]=v}
const CARDS='#top>.pk,#props .pp,#parlays .pl,#slate>.gm,#fair .fb,#tds .td-r',GROUPS='#tds .td-t,#props .pp-col,#props .pp-team,#props .pp-game,#parlays .pl-group',
  SECS=['sec-top','sec-props','sec-td','sec-parlays','sec-slate','sec-fair'];
const HINT={ufc:'Search fighters',tennis:'Search players',cbb:'Search teams',soccer:'Search clubs'}[SPORT]||'Search teams or players';
const $=id=>document.getElementById(id),main=document.querySelector('main.app');if(!main)return;
let bar=null,inp,cnt,clr,none,noneQ,hays=new WeakMap();

function hay(c){let h=hays.get(c);if(h!=null)return h;
  // cards drawn by picks.js carry data-q; the tennis fair-line cards are read from the two names they show
  const raw=c.dataset.q!=null?c.dataset.q.split('|'):[...c.querySelectorAll('.fb-pl>span')].map(x=>x.textContent);
  const out=[];for(const p of raw){out.push(norm(p));const g=p.split(' @ ');if(g.length===2)out.push(norm(g[1]+' '+g[0]));for(const x of FULL[p]||[])out.push(norm(x))}
  h=' '+out.filter(Boolean).join(' | ')+' ';hays.set(c,h);return h}
function matcher(q,cards){
  // the whole phrase first ("new york", "miami oh"), else every word on its own in any order ("lal bos", "knicks vs celtics")
  const ph=' '+q;if(cards.some(c=>hay(c).includes(ph)))return c=>hay(c).includes(ph);
  let w=q.split(' ');if(w.length>1){const k=w.filter(x=>!['vs','v','at'].includes(x));if(k.length)w=k}
  return c=>{const h=hay(c);return w.every(x=>h.includes(' '+x))}}
const show=(e,on)=>e.classList.toggle('q-x',!on);
function reset(){for(const e of document.querySelectorAll('.q-x'))e.classList.remove('q-x');document.documentElement.classList.remove('q-on');
  for(const g of document.querySelectorAll('#tds .td-g[data-qo]')){g.open=false;delete g.dataset.qo}
  if(bar){none.hidden=true;cnt.textContent='';clr.hidden=!inp.value}}
function apply(){
  const q=norm(inp.value);if(!q){reset();return}
  const cards=[...main.querySelectorAll(CARDS)],hit=matcher(q,cards);let n=0;
  document.documentElement.classList.add('q-on','q-used');
  for(const c of cards){const ok=hit(c);show(c,ok);if(ok)n++}
  for(const g of main.querySelectorAll(GROUPS))show(g,!!g.querySelector('.pp:not(.q-x),.pl:not(.q-x),.td-r:not(.q-x)'));
  for(const g of main.querySelectorAll('#tds .td-g')){const ok=!!g.querySelector('.td-r:not(.q-x)');show(g,ok);if(ok&&!g.open){g.open=true;g.dataset.qo='1'}}
  for(const id of SECS){const s=$(id);if(s)show(s,!!s.querySelector('.pk:not(.q-x),.pp:not(.q-x),.pl:not(.q-x),.gm:not(.q-x),.fb:not(.q-x),.td-r:not(.q-x)'))}
  for(const e of main.querySelectorAll('#top>.empty'))show(e,false);
  clr.hidden=false;cnt.textContent=n+(n===1?' match':' matches');none.hidden=n>0;if(!n)noneQ.textContent='“'+inp.value.trim()+'”'}
function clear(){inp.value='';reset();inp.focus({preventScroll:true})}
function build(){
  bar=document.createElement('div');bar.className='sq';bar.setAttribute('role','search');
  bar.innerHTML='<div class="sq-f"><svg class="sq-i" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/></svg>'+
    '<input class="sq-in" id="sq-in" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">'+
    '<span class="sq-n" role="status" aria-live="polite"></span><button class="sq-c" type="button" aria-label="Clear search" hidden><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>'+
    '<div class="empty slim sq-0" hidden><b>No matches</b><span>Nothing on today’s board fits <q class="sq-q"></q>.</span></div>';
  inp=bar.querySelector('.sq-in');cnt=bar.querySelector('.sq-n');clr=bar.querySelector('.sq-c');none=bar.querySelector('.sq-0');noneQ=bar.querySelector('.sq-q');
  inp.placeholder=HINT;inp.setAttribute('aria-label',HINT);
  inp.addEventListener('input',apply);
  inp.addEventListener('keydown',e=>{if(e.key==='Escape'&&inp.value){e.preventDefault();clear()}else if(e.key==='Enter')inp.blur()});
  clr.addEventListener('click',clear);main.insertBefore(bar,main.firstChild)}
/* Called by picks.js after it draws the board (and when the tennis fair lines arrive): show the bar only when there is something to
   search, and run the current search again over the new cards. */
function refresh(){
  const on=!!main.querySelector('#props .pp,#slate>.gm,#fair .fb,#tds .td-r');
  if(!on){if(bar){inp.value='';reset();bar.hidden=true}return}
  if(!bar)build();bar.hidden=false;if(inp.value)apply();else reset()}
window.SuiteSearch={refresh};
const f=$('fair');if(f&&window.MutationObserver)new MutationObserver(refresh).observe(f,{childList:true});
})();
