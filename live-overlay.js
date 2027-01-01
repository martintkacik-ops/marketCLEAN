(function(){
if(window.LIVE_OVERLAY===false)return;
var st=document.getElementById('st'),box=st&&st.parentNode;
var badge=document.createElement('span');
badge.id='liveBadge';
badge.style.cssText='margin-left:8px;white-space:nowrap';
if(box)box.insertBefore(badge,st.nextSibling);
function syncFont(){if(!st)return;var cs=getComputedStyle(st);['fontSize','fontFamily','fontWeight','letterSpacing','textTransform','lineHeight'].forEach(function(p){badge.style[p]=cs[p]})} // same look as the LIVE DATA text
var liveNow=false;
function setBadge(s){syncFont();
  if(Date.now()-swOK<45000){badge.textContent='\u25CF LIVE';badge.style.color='var(--blue)';badge.title='Prices from Schwab.';badge.style.display='';liveNow=true;return}
  liveNow=(s==='live');
  var T={live:['\u25CF LIVE','#2ecc71','Prices are streaming directly from Yahoo.'],
    waiting:['\u25CC connecting\u2026','','Waiting for the first live price (normal when markets are closed).'],
    fallback:['snapshot (30 min)','#e67e22','Live stream unavailable \u2013 showing the data.js snapshot.'],
    off:['','','']}[s]||['','',''];
  badge.textContent=T[0];badge.style.color=T[1];badge.title=T[2];badge.style.display=T[0]?'':'none';
}
var swOK=0,swSeen={},swBusy=false,yState='waiting';
setBadge('waiting');

// page label -> Yahoo symbol (QMAP handles ^VIX, CL=F, ...; dots become dashes: BRK.B -> BRK-B)
function toY(l){var m=(typeof QMAP!=='undefined')&&QMAP[l];return m||String(l).replace(/\./g,'-')}
function collect(){
  var map=new Map();
  function add(l){if(!l)return;var y=toY(l);if(!map.has(y))map.set(y,new Set());map.get(y).add(l)}
  var ck=window.CK_LIVE&&window.CK_LIVE.symbol(); // Chart tab ticker
  if(ck){map.set(toY(ck),new Set(['ck:'+ck]))}
  Object.keys(QMAP).forEach(add);   // v17: most important first (futures, bonds, top bar), because the stream may drop the tail of a long list
  PAIRS.flat().forEach(function(x){add(x[0])});
  Object.values(wdata).forEach(function(rows){rows.forEach(function(r){r&&add(r[0])})});
  if(typeof SEC!=='undefined')Object.keys(SEC).forEach(function(k){SEC[k].forEach(function(x){add(x[0])})}); // heatmap tickers
  Object.values(data).forEach(function(rows){rows.forEach(function(r){r&&add(r[0])})});
  if(window.hmView==='sp'&&window.SPMAP)window.hmStocks().forEach(function(r){var y=r[0];if(!map.has(y))map.set(y,new Set());map.get(y).add('sp:'+r[0].replace(/-/g,'.'))}); // S&P 500 view
  if(window.VW_LIVE)window.VW_LIVE.symbols().forEach(function(s){if(!map.has(s))map.set(s,new Set());map.get(s).add('vw:'+s)}); // Market Pulse viewer tickers
  return map;
}
var SYM=new Map();

// ---- session rules (v8) ----
// Market Pulse tables + the top bar move only during the regular US session (9:30-16:00 ET) and stop at the close.
// Instruments that trade (almost) around the clock - futures, crypto, FX - keep moving. Watchlists + heat map are always live.
var ETF=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'numeric',minute:'numeric',hour12:false});
function etClock(ms){var p={};ETF.formatToParts(new Date(ms)).forEach(function(x){p[x.type]=x.value});return{wd:p.weekday,min:(+p.hour%24)*60+(+p.minute)}}
function inRTH(ms,endMin){var c=etClock(ms);return c.wd!=='Sat'&&c.wd!=='Sun'&&c.min>=570&&c.min<=endMin}
function is24h(y){return /(=F|=X|-USD)$/.test(y)}
function rthOK(y,t){
  if(is24h(y))return true;
  if(t.m===2||t.m===3)return false;                    // Yahoo itself says: post-market / extended hours
  var now=Date.now(),tt=t.t>1e12?t.t:now;
  return now-tt<15*60*1000&&inRTH(tt,961)&&inRTH(now,965); // trade made 9:30-16:01 ET and not an old replay
}

function colIndex(key){var n=0;for(var i=0;i<WC.order.length;i++){if(WC.order[i]===key)return n;n+=(WC.order[i]==='rs'?4:1)}return -1}
var cl=function(v){return v>0?'pos':v<0?'neg':''},fp=function(v){return (v>0?'+':'')+v.toFixed(2)+'%'};

function drawTop(){
  var tb=document.getElementById('topbar');if(!tb)return;
  tb.innerHTML=PAIRS.map(function(p){return '<div class="pair">'+p.map(function(a){var t=a[0],pr=a[1],c=a[2];return '<div><b>'+t+'</b><span>'+pr.toFixed(2)+'</span><em class="'+(c>=0?'pos':'neg')+'">'+(c>0?'+':'')+c.toFixed(2)+'%</em></div>'}).join('')+'</div>'}).join('');
}

// ---- v9: remember the last regular-session tick (kept as the final value after the close until a newer snapshot replaces it) ----
// stored under 'lv-last' (not mp-/vw-, so the Gist sync ignores it). Per device.
var LKEY='lv-last',LAST=null,liveSeen={},saveT=null;
var DTF=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
var WTF=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',hour12:false});
function etDate(ms){return DTF.format(new Date(ms))}
function etMs(y,mo,d,h,mi){var g=Date.UTC(y,mo-1,d,h,mi),p={};WTF.formatToParts(new Date(g)).forEach(function(x){p[x.type]=+x.value});return g-(Date.UTC(p.year,p.month-1,p.day,p.hour%24,p.minute)-g)}
function closeMs(d){var a=d.split('-');return etMs(+a[0],+a[1],+a[2],16,10)} // 16:10 ET: official closing prices are in by then
function asOfMs(a){var m=/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(a||'');return m?etMs(+m[1],+m[2],+m[3],+m[4],+m[5]):null}
function loadLast(){try{var j=JSON.parse(localStorage.getItem(LKEY)||'null');return j&&j.v&&j.d?j:null}catch(e){return null}}
function flushLast(){clearTimeout(saveT);saveT=null;if(!LAST)return;try{localStorage.setItem(LKEY,JSON.stringify(LAST))}catch(e){}}
function noteLast(reg){
  var now=Date.now(),d=etDate(now);
  if(!LAST)LAST=loadLast();
  if(!LAST||LAST.d!==d)LAST={d:d,t:now,fp:'',v:{}};
  reg.forEach(function(u,l){LAST.v[l]=[u.p,u.cp]});
  LAST.t=now;if(window.VW_LIVE&&window.VW_LIVE.base)LAST.fp=window.VW_LIVE.base;
  if(!saveT)saveT=setTimeout(flushLast,10000);
}
window.addEventListener('pagehide',flushLast);
document.addEventListener('visibilitychange',function(){if(document.hidden)flushLast()});
function replayLast(part){
  var S=loadLast();if(!S||Date.now()-S.t>5*86400000)return;
  var cut=closeMs(S.d),m=new Map();
  Object.keys(S.v).forEach(function(l){
    var isV=l.slice(0,3)==='vw:';if((part==='vw')!==isV||liveSeen[l])return;
    m.set(l,{p:S.v[l][0],cp:S.v[l][1]});
  });
  if(!m.size)return;
  if(part==='vw'){ // viewer tables: only while snapshot.json is still the one that was loaded during that session
    if(!window.VW_LIVE||!S.fp||window.VW_LIVE.base!==S.fp)return;
    m.forEach(function(u,l){if(u.cp!=null)window.VW_LIVE.setDay(l.slice(3),u.cp)});
  }else{ // data.js tables + top bar: only while data.js is older than the close (+10 min) and older than the last tick
    var am=asOfMs(window.MARKET_DATA&&window.MARKET_DATA.asOf);
    if(am==null||am>=cut||am>=S.t)return;
    applyMaps(m,m,true);
  }
}
// ---- v10: the official regular-session close (data/official_close.json, written by scripts/fetch_close_v1.py from Yahoo's quote endpoint) ----
// v11: applied only after the close, and only if its trading session is not older than data.js's. It overrides the last live tick (the fine-tune).
// ---- v15: xHr column = move since the regular close, from extended-hours ticks (pre 4:00-9:30, post 16:00-20:00 ET).
// Blank during the regular session; after 20:00 and over weekends it keeps the last after-hours value until the next pre-market starts.
var XH={},REGC={},XKEY='lv-xh',xsT=null;
try{var xs=JSON.parse(localStorage.getItem(XKEY)||'null');if(xs&&xs.v&&Date.now()-xs.t<4*86400000)XH=xs.v}catch(e){}
function saveXH(){if(xsT)return;xsT=setTimeout(function(){xsT=null;try{localStorage.setItem(XKEY,JSON.stringify({t:Date.now(),v:XH}))}catch(e){}},5000)}
function baseOf(l){if(REGC[l]>0)return REGC[l];var q=typeof QL!=='undefined'&&QL[l];if(q&&q.p>0)return q.p;var p=typeof LASTP!=='undefined'&&LASTP[l];return p>0?p:null}
function xhrVal(l){
  var e=XH[l];if(!e)return null;var now=Date.now(),c=etClock(now);
  if(c.wd!=='Sat'&&c.wd!=='Sun'&&c.min>=570&&c.min<960)return null;
  var ph=extPhase(now);
  if(ph==='pre'){if(e.k!=='pre'+etDate(now))return null}
  else if(ph==='post'){if(e.k!=='post'+etDate(now))return null}
  else if(e.k.slice(0,4)!=='post')return null;
  return e.x}
window.xhrVal=xhrVal;
function paintXhr(){
  var i=colIndex('xhr');if(i<0)return;var hid=WC.hidden.indexOf('xhr')>=0;
  document.querySelectorAll('#wrows tr[data-t]').forEach(function(tr){
    var td=tr.children[i];if(!td)return;var v=xhrVal(tr.dataset.t);
    td.className='n '+(v>0?'pos':v<0?'neg':'')+(hid?' uh':'');
    td.textContent=v==null?'\u2014':(v>0?'+':'')+v.toFixed(2)+'%'})}
function noteExt(ext){
  var now=Date.now(),ph=extPhase(now);if(!ph)return;var k=ph+etDate(now),ch=false;
  ext.forEach(function(u,l){
    if(l.slice(0,3)==='vw:'||l.slice(0,3)==='sp:')return;
    var b=baseOf(l);if(!(b>0))return;
    XH[l]={x:+((u.p/b-1)*100).toFixed(2),p:u.p,k:k,t:now};ch=true});
  if(ch){saveXH();paintXhr()}}
setInterval(function(){if(!document.hidden)paintXhr()},20000);setTimeout(paintXhr,1500);
var offT=0;
function applyOfficial(){
  fetch('data/official_close.json?'+Date.now(),{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).then(function(j){
    if(j&&j.q)OFFK=j.q;   // proxy: symbols the nightly file already covers
    if(!j||!j.q||!(j.t>offT))return;
    // v11: while the regular session is open the live stream owns the numbers - do nothing
    var c=etClock(Date.now());
    if(c.wd!=='Sat'&&c.wd!=='Sun'&&c.min>=570&&c.min<960)return;
    // v11: compare trading SESSIONS, not clock times. data.js is stamped with when it was built, which can be
    // after the close yet still hold yesterday's bar - a clock check then wrongly threw the official close away.
    var am=asOfMs(window.MARKET_DATA&&window.MARKET_DATA.asOf);
    var spy=j.q.SPY,od=etDate(spy&&spy.rt?spy.rt*1000:j.t);
    if(am!=null&&od<etDate(am))return;          // data.js belongs to a later session than this file
    var m=new Map();
    Object.keys(j.q).forEach(function(y){
      var labels=SYM.get(y),e=j.q[y];if(!labels||!e||!(e.p>0)||!Number.isFinite(e.c))return;
      var u={p:e.p,cp:e.c};
      labels.forEach(function(l){if(l.slice(0,3)!=='vw:'&&l.slice(0,3)!=='sp:'){m.set(l,u);REGC[l]=e.p}});   // v11: also overrides the last live tick (that is the fine-tune); v15: it is also the xHr baseline
    });
    offT=j.t;
    Object.keys(XH).forEach(function(l){if(REGC[l]>0&&XH[l].p>0)XH[l].x=+((XH[l].p/REGC[l]-1)*100).toFixed(2)});
    if(m.size)applyMaps(m,m,true,null,true);
    paintXhr();
  }).catch(function(){});
}
// ---- proxy: tickers the nightly snapshot does not know (added in the browser) get Day %, last and xHr from a Cloudflare Worker ----
var QPROXY='https://marketvibe-quotes.claudevibin.workers.dev/',OFFK={},pxSig='',pxT=0,pxBusy=false;
function applyProxy(force){
  if(pxBusy||document.hidden)return;
  var rev={};SYM.forEach(function(labels,y){labels.forEach(function(l){rev[l]=y})});
  var byY={};
  Object.keys(wdata).forEach(function(k){(wdata[k]||[]).forEach(function(r){
    if(!r||typeof r[0]!=='string'||!/^[A-Za-z0-9.\-^=]{1,15}$/.test(r[0]))return;
    var l=r[0],y=rev[l]||l.replace(/\./g,'-');
    var has=!!(OFFK[y]||(typeof liveSeen!=='undefined'&&liveSeen[l])),c=etClock(Date.now()),outside=c.wd==='Sat'||c.wd==='Sun'||c.min<570||c.min>=960;
    if(r.last==null)has=false;   // no price on screen yet: fetch it all
    if(has&&!(outside&&xhrVal(l)==null))return;   // already has official / live numbers, and nothing missing in xHr
    (byY[y]=byY[y]||{})[l]=has?2:1})});   // 2 = only fetch xHr, leave price and Day % alone
  var ys=Object.keys(byY).sort(),sig=ys.join(',');
  if(!ys.length)return;
  if(!force&&sig===pxSig&&Date.now()-pxT<180000)return;
  pxSig=sig;pxT=Date.now();pxBusy=true;
  var chunks=[];for(var i=0;i<ys.length;i+=100)chunks.push(ys.slice(i,i+100));
  Promise.all(chunks.map(function(c){
    return fetch(QPROXY+'?symbols='+encodeURIComponent(c.join(',')),{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).catch(function(){return null})
  })).then(function(res){
    var m=new Map(),now=Date.now(),ph=extPhase(now),ch=false;
    res.forEach(function(j){if(!j||!j.quotes)return;Object.keys(j.quotes).forEach(function(y){
      var q=j.quotes[y],labels=byY[y];if(!q||!labels||!(q.price>0))return;
      Object.keys(labels).forEach(function(l){
        var only=labels[l]===2;
        if(!only)m.set(l,{p:q.price,cp:Number.isFinite(q.changePct)?q.changePct:null});
        var st=q.marketState||'';
        if(st!=='REGULAR'&&!only)REGC[l]=q.price;   // regular close = xHr baseline
        var x=null,k=null;
        if(st==='PRE'&&Number.isFinite(q.preMarketPct)){x=q.preMarketPct;k='pre'+etDate(now)}
        else if(st!=='REGULAR'&&st!=='PRE'&&Number.isFinite(q.postMarketPct)){x=q.postMarketPct;k='post'+etDate(now)}
        if(x!=null){XH[l]={x:+x.toFixed(2),p:q.price,k:k,t:now};ch=true}
      })})});
    if(m.size)applyMaps(m,m,true,null,true);
    if(ch)saveXH();
    paintXhr();
  }).catch(function(){}).then(function(){pxBusy=false});
}
setTimeout(function(){applyProxy(true)},3000);
setInterval(function(){applyProxy(false)},8000);
// extended-hours ticks (pre 4:00-9:30, post 16:00-20:00 ET, weekdays) feed the heat map's Pre-market / After-hours view
function extPhase(ms){var c=etClock(ms);if(c.wd==='Sat'||c.wd==='Sun')return '';return c.min>=240&&c.min<570?'pre':c.min>=960&&c.min<1200?'post':''}
function extTickOK(t){var now=Date.now(),tt=t.t>1e12?t.t:now;return now-tt<30*60*1000&&extPhase(now)!==''}
function applyTicks(batch){
  var any=new Map(),rth=new Map(),reg=new Map(),ext=new Map(); // label -> {p,cp}.  any = every tick (incl. pre/after-hours).  rth = regular session (or 24h instruments).  reg = regular session, not 24h instruments (these are remembered)
  batch.forEach(function(t,y){
    var labels=SYM.get(y);if(!labels||!(t.p>0))return;
    var u={p:t.p,cp:Number.isFinite(t.cp)?t.cp:null},ok=rthOK(y,t);
    var xo=!ok&&!is24h(y)&&extTickOK(t);
    var rest=[];labels.forEach(function(l){
      if(l.slice(0,3)!=='ck:'){rest.push(l);return}
      try{if(window.CK_LIVE&&(ok||xo))window.CK_LIVE.tick(l.slice(3),u,xo?extPhase(Date.now()):'')}catch(e){console.warn('live: chart failed',e)}
    });
    labels=rest;
    labels.forEach(function(l){any.set(l,u);if(ok){if(!is24h(y)&&l.slice(0,3)!=='sp:')REGC[l]=u.p;rth.set(l,u);liveSeen[l]=1;if(!is24h(y)&&l.slice(0,3)!=='sp:')reg.set(l,u)}else if(xo)ext.set(l,u)})
  });
  if(!any.size)return;
  applyMaps(any,rth,false,ext);
  if(ext.size)noteExt(ext);
  if(reg.size)noteLast(reg);
}
function applyMaps(any,rth,replay,ext,off){
  if(!any.size)return;
  // 1) the data the page re-renders from (so a later re-sort/re-render keeps the live numbers)
  function patchWith(m){return function(r){if(!r)return;var u=m.get(r[0]);if(!u)return;r.last=u.p;if(u.cp!=null)r[2]=u.cp}}
  Object.values(data).forEach(function(rows){rows.forEach(patchWith(rth))});   // Market Pulse tables: stop at the close
  if(!replay||off)Object.values(wdata).forEach(function(rows){rows.forEach(function(r){if(!r)return;var u=any.get(r[0]);if(!u)return;r.last=u.p;var v=rth.get(r[0]);if(v&&v.cp!=null)r[2]=v.cp})});  // Watchlists: Last is always live, Day only moves in the regular session (v15)
  try{if(window.sparkLive)window.sparkLive(rth)}catch(e){console.warn('live: sparklines failed',e)}
  // 2) quotes + top bar (regular session only)
  var topChanged=false;
  rth.forEach(function(u,l){
    if(QL[l]||PAIRS.some(function(g){return g[0]===l})){
      var q=QL[l]=QL[l]||{};q.p=u.p;
      if(u.cp!=null){q.pc=u.cp;q.c=+(u.p-u.p/(1+u.cp/100)).toFixed(2)}
    }
  });
  PAIRS.flat().forEach(function(x){var u=rth.get(x[0]);if(u){x[1]=u.p;if(u.cp!=null)x[2]=u.cp;topChanged=true}});
  if(topChanged)drawTop();
  // 2a) Market Pulse viewer tabs: Day column (regular session only)
  try{if(window.VW_LIVE)rth.forEach(function(u,l){if(l.slice(0,3)==='vw:'&&u.cp!=null)window.VW_LIVE.setDay(l.slice(3),u.cp)})}catch(e){console.warn('live v16: viewer tables failed',e)}
  // 2b) heat map on Home: tile colour + label updated in place.
  //     Regular view = regular-session ticks only (so after 4 PM it stays at the official close).
  //     Extended view = live pre-market / after-hours move vs the regular close (SPD.p), from extended-hours ticks.
  try{if(!replay&&typeof HM!=='undefined'&&typeof hc==='function'){
    var spv=window.hmView==='sp',xm=window.hmMode==='ext'&&spv;
    if(spv&&ext&&ext.size){
      var pk=extPhase(Date.now())+etDate(Date.now());if(window.SPXKEY!==pk){window.SPX={};window.SPXKEY=pk}   // new session -> forget the old extended numbers
      ext.forEach(function(e,l){if(l.slice(0,3)!=='sp:')return;var k=l.slice(3),b=window.SPD&&window.SPD[k];if(b&&b.p>0&&e.p>0)window.SPX[k]={x:(e.p/b.p-1)*100,xp:e.p}});
    }
    document.querySelectorAll('#hmap .tile[data-t]').forEach(function(el){
      var t=el.dataset.t,v;
      if(xm){if(!(ext&&ext.has('sp:'+t))||!window.SPX[t])return;v=window.SPX[t].x}
      else{
        var u=rth.get((spv?'sp:':'')+t);if(!u||u.cp==null)return;v=u.cp;
        if(spv){var o=window.SPD&&window.SPD[t];if(o){o.p=u.p;o.d=u.cp}}else HM[t]=u.cp;   // keeps a redraw/tooltip on the live value
      }
      window.HMLIVE=Date.now();el.classList.remove('nd');
      el.style.background=hc(v,xm?2:3);
      var sp=el.querySelector('span');if(sp)sp.textContent=(v>0?'+':'')+v.toFixed(2)+'%';
    });
  }
  }catch(e){console.warn('live v16: heat map failed',e)}
  // 2c) Futures card on Home: last / change / change % in place (futures trade around the clock, so these keep moving)
  try{document.querySelectorAll('#fut .fr[data-q]').forEach(function(row){
    var u=rth.get(row.dataset.q);if(!u||!(u.p>0))return;
    var c=row.children,d=(c[1].textContent.split('.')[1]||'').length;
    c[1].textContent=u.p.toFixed(d);   // v16: price always updates, even when the tick has no change %
    if(u.cp==null)return;
    var ch=u.p-u.p/(1+u.cp/100),cls=u.cp<0?'neg':'pos';
    c[2].textContent=(ch>0?'+':'')+ch.toFixed(d);c[3].textContent=(u.cp>0?'+':'')+u.cp.toFixed(2)+'%';c[2].className=cls;c[3].className=cls;
  })}catch(e){console.warn('live v16: futures card failed',e)}
  // 3) table cells on screen, updated in place (no re-render, so scroll/expanded rows/pins are untouched)
  var iL=colIndex('last'),iD=colIndex('day');
  function patchDom(m,dm){return function(tr){
    var u=m.get(tr.dataset.t);if(!u)return;var td=tr.children;
    if(iL>=0&&td[iL]){td[iL].textContent=fL(u.p)}
    var v=dm.get(tr.dataset.t);
    if(v&&iD>=0&&td[iD]&&v.cp!=null){td[iD].className='n '+cl(v.cp)+(WC.hidden.indexOf('day')>=0?' uh':'');td[iD].textContent=fp(v.cp)}
  }}
  if(!replay||off)document.querySelectorAll('#wrows tr[data-t]').forEach(patchDom(any,rth));
}

var live=null,lastKey='';
// ---- Schwab primary feed (private Worker). Yahoo stays as the backup for anything Schwab has not sent in the last 45 s.
var SWURL='https://schwab-live.claudevibin.workers.dev/quotes',swKey='';
try{var h=/^#schwabkey=([A-Za-z0-9]+)$/.exec(location.hash);if(h){localStorage.setItem('sw-key',h[1]);history.replaceState(null,'',location.pathname+location.search)}swKey=localStorage.getItem('sw-key')||''}catch(e){}
function yahooTicks(batch){var now=Date.now();batch.forEach(function(t,y){if(now-(swSeen[y]||0)<45000)batch.delete(y)});if(batch.size)applyTicks(batch)}
async function swPoll(){
  if(!swKey||swBusy||document.hidden)return;swBusy=true;
  try{
    if(!SYM.size)SYM=collect();
    var list=Array.from(SYM.keys()).filter(function(y){return /^[A-Z0-9.^-]{1,10}$/.test(y)&&!is24h(y)});
    for(var i=0;i<list.length;i+=200){
      var r=await fetch(SWURL+'?symbols='+encodeURIComponent(list.slice(i,i+200).join(',')),{headers:{'x-key':swKey},cache:'no-store',signal:AbortSignal.timeout(8000)});
      if(!r.ok)throw new Error('schwab '+r.status);
      var j=await r.json(),m=new Map();
      Object.keys(j.q||{}).forEach(function(y){var q=j.q[y],reg=inRTH(Date.now(),960),cp=reg&&q.regPct!=null?q.regPct:q.pct;
        if(q.last>0){m.set(y,{p:q.last,cp:cp,t:q.time});swSeen[y]=swOK=Date.now()}});
      if(m.size)applyTicks(m);
    }
  }catch(e){swOK=0;swSeen={};console.warn('Schwab feed unavailable, using Yahoo:',e)}
  swBusy=false;setBadge(yState);
}
window.swActive=function(){return Date.now()-swOK<45000};
setTimeout(swPoll,2000);setInterval(swPoll,15000);
// tap the LIVE label to enter or replace the key (easier than the address on tablets and phones)
badge.style.cursor='pointer';
badge.addEventListener('click',function(e){e.stopPropagation();
  var k=prompt(swKey?'Schwab key is saved. Enter a new one to replace it:':'Enter your Schwab DASH_KEY:');
  if(!k||!(k=k.trim()))return;
  swKey=k;try{localStorage.setItem('sw-key',k)}catch(x){}
  swPoll().then(function(){alert(Date.now()-swOK<45000?'Connected to Schwab.':'No Schwab prices received. Check the key, or log in to Schwab again.')});
});
// small status next to the heat map title: green "live hh:mm:ss" while ticks are reaching the tiles, else the snapshot time
(function(){var el=document.getElementById('hmLive');if(!el)return;setInterval(function(){var t=window.HMLIVE;
  if(t&&Date.now()-t<120000){el.style.color=window.swActive&&window.swActive()?'var(--blue)':'var(--green)';el.textContent='\u25CF LIVE '+new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'})}
  else{el.style.color='';var a=(window.MARKET_DATA||{}).asOf;el.textContent=a?'snapshot '+a.slice(11)+' ET':''}},1000)})();
import('./live-overlay-v2.js').then(function(m){
  SYM=collect();var list=Array.from(SYM.keys());lastKey=list.join(',');
  try{replayLast('data')}catch(e){console.warn('replay failed',e)}
  applyOfficial();setInterval(function(){if(!document.hidden)applyOfficial()},300000);
  (function w(n){if(window.VW_LIVE&&window.VW_LIVE.base!==undefined){try{replayLast('vw')}catch(e){}return}if(n>40)return;setTimeout(function(){w(n+1)},500)})(0);
  live=m.startLiveOverlay({symbols:list,onTicks:yahooTicks,onStatus:function(x){yState=x;setBadge(x)}});
  window.liveResub=function(){var s=collect(),l=Array.from(s.keys()),k=l.join(',');if(k!==lastKey){SYM=s;lastKey=k;live.setSymbols(l)}};
  // pick up tickers you add to watchlists later
  setInterval(function(){
    if(!live)return;var s=collect(),l=Array.from(s.keys()),k=l.join(',');
    if(k!==lastKey){SYM=s;lastKey=k;live.setSymbols(l)}
  },30000);
}).catch(function(e){console.warn('live overlay unavailable, using data.js only:',e);setBadge('fallback')});
})();
