(function(){
var bx=document.getElementById('hmap');if(!bx)return;
window.hmView='top';window.SPMAP=null;window.SPD={};
var MODEL=null,TMODEL=null,TOPN=0,CHOICE='top50',INFO={},failed=false,lastAsOf=null;
window.hmTop=0;
// ---- v15: Regular (official day %) or Extended (live pre-market / after-hours move vs the regular close) ----
window.hmMode='reg';window.SPX={};window.SPXKEY='';
window.hmVal=function(k){if(window.hmMode==='ext'){var x=window.SPX[k];return x?x.x:null}var d=window.SPD&&window.SPD[k];return d&&d.d!=null?d.d:null};
window.hmMax=function(){return window.hmMode==='ext'?2:3};          // colour saturates at +-2% in the extended view (moves are smaller)
var PF=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'numeric',minute:'numeric',hour12:false});
window.hmPhase=function(){var p={};PF.formatToParts(new Date()).forEach(function(x){p[x.type]=x.value});if(p.weekday==='Sat'||p.weekday==='Sun')return null;var m=(+p.hour%24)*60+(+p.minute);return m>=240&&m<570?'pre':m>=960&&m<1200?'post':null};
function modeUi(){
  var ph=window.hmPhase(),b=document.getElementById('hmExtBtn'),t=document.getElementById('hmTitle'),can=!!ph&&window.hmView==='sp';
  if(window.hmMode==='ext'&&!can){window.hmMode='reg';fillHeat()}
  if(b){b.textContent=ph==='pre'?'Pre-market':ph==='post'?'After-hours':'Extended';b.classList.toggle('dis',!can);
    b.title=can?'Live move since the regular-session close':(window.hmView!=='sp'?'Needs the S&P 500 map (data/sp500_map.json)':'Available 4:00-9:30 AM and 4:00-8:00 PM ET, weekdays')}
  document.querySelectorAll('.hmx button').forEach(function(x){x.classList.toggle('on',x.dataset.hx===window.hmMode)});
  if(t)t.textContent=window.hmMode==='ext'?'S&P 500 '+(ph==='pre'?'Pre-market':'After-hours')+' change':'S&P 500 1 Day';
}
document.querySelectorAll('.hmx button').forEach(function(b){b.onclick=function(){
  var m=b.dataset.hx;if(m==='ext'&&b.classList.contains('dis'))return;
  window.hmMode=m;tip.style.display='none';modeUi();fillHeat();if(window.liveResub)window.liveResub();
}});
setInterval(modeUi,20000);
var tip=document.createElement('div');tip.id='hmtip';document.body.appendChild(tip);
var lab=function(t){return t.replace(/-/g,'.')};
var esc=function(x){return String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')};
var desc=function(a,b){return b.v-a.v};
var pct=function(v){return (v>0?'+':'')+v.toFixed(2)+'%'};
function fmtCap(b){return b>=1000?'$'+(b/1000).toFixed(2)+'T':b>=1?'$'+b.toFixed(1)+'B':'$'+Math.round(b*1000)+'M'}

// squarified treemap (Bruls et al.): keeps tiles close to square so labels stay readable
function squarify(items,x,y,w,h){
  var out=[],tot=items.reduce(function(a,i){return a+i.v},0);if(!(tot>0)||w<=0||h<=0)return out;
  var k=w*h/tot,q=items.map(function(i){return{it:i,a:i.v*k}});
  while(q.length){
    var side=Math.min(w,h),n=1,s=q[0].a,mx=s,mn=s,wr=Math.max(side*side*mx/(s*s),s*s/(side*side*mn));
    while(n<q.length){var a=q[n].a,s2=s+a,mx2=Math.max(mx,a),mn2=Math.min(mn,a),w2=Math.max(side*side*mx2/(s2*s2),s2*s2/(side*side*mn2));if(w2>wr)break;s=s2;mx=mx2;mn=mn2;wr=w2;n++}
    var row=q.splice(0,n);
    if(w>=h){var cw=s/h,cy=y;row.forEach(function(r){var rh=r.a/cw;out.push({it:r.it,x:x,y:cy,w:cw,h:rh});cy+=rh});x+=cw;w-=cw}
    else{var rh2=s/w,cx=x;row.forEach(function(r){var rw=r.a/rh2;out.push({it:r.it,x:cx,y:y,w:rw,h:rh2});cx+=rw});y+=rh2;h-=rh2}
  }
  return out;
}

function build(){
  var secs={};INFO={};
  SPMAP.stocks.forEach(function(r){
    var S=secs[r[2]]||(secs[r[2]]={k:r[2],v:0,m:{}}),I=S.m[r[3]]||(S.m[r[3]]={k:r[3],v:0,items:[]});
    S.v+=r[4];I.v+=r[4];var o={k:lab(r[0]),n:r[1],s:r[2],i:r[3],v:r[4]};I.items.push(o);INFO[o.k]=o;
  });
  MODEL=Object.keys(secs).map(function(k){var S=secs[k];S.inds=Object.keys(S.m).map(function(j){S.m[j].items.sort(desc);return S.m[j]}).sort(desc);return S}).sort(desc);
  TMODEL={};
}
// the stocks on screen: all 500, or the N largest by market cap
window.hmStocks=function(){var a=window.SPMAP.stocks;if(!TOPN)return a;return a.slice().sort(function(x,y){return y[4]-x[4]}).slice(0,TOPN)};
// Top-N model: sector > stock (no industry level), sized by real market cap
function topModel(){
  if(TMODEL[TOPN])return TMODEL[TOPN];var secs={};
  window.hmStocks().forEach(function(r){var S=secs[r[2]]||(secs[r[2]]={k:r[2],v:0,items:[]});S.v+=r[4];S.items.push(INFO[lab(r[0])])});
  return TMODEL[TOPN]=Object.keys(secs).map(function(k){var S=secs[k];S.items.sort(desc);S.inds=[{k:'',v:S.v,items:S.items}];return S}).sort(desc);
}
function sync(){ // day % + price for every stock from data.js (newer snapshot replaces older live values)
  var D=window.MARKET_DATA||{};if(D.asOf===lastAsOf&&Object.keys(window.SPD).length)return;lastAsOf=D.asOf;
  var P=D.sp500||{};window.SPD={};
  Object.keys(INFO).forEach(function(k){var v=P[k.replace(/\./g,'-')];window.SPD[k]={p:v?v[0]:null,d:v?v[1]:null}});
}

window.fillSP=function(){
  if(!SPMAP){bx.innerHTML=failed?'<div class="hmmsg">The S&amp;P 500 map data (data/sp500_map.json) was not found yet. It is created by the weekly job: open the Actions tab on GitHub and press <b>Run workflow</b> once, then reload this page.</div>':'<div class="hmmsg">Loading S&amp;P 500\u2026</div>';return}
  var W=bx.clientWidth,H=bx.clientHeight;if(!W)return;sync();
  var h=[];
  squarify(TOPN?topModel():MODEL,0,0,W,H).forEach(function(q){
    var S=q.it,sh=(q.w>46&&q.h>28)?13:0;
    if(sh)h.push('<div class="sl" style="left:'+q.x.toFixed(1)+'px;top:'+q.y.toFixed(1)+'px;width:'+q.w.toFixed(1)+'px">'+esc(S.k)+'</div>');
    squarify(S.inds,q.x,q.y+sh,q.w,q.h-sh).forEach(function(r){
      var I=r.it,ih=(!TOPN&&r.w>54&&r.h>32)?10:0;
      if(ih)h.push('<div class="il" style="left:'+r.x.toFixed(1)+'px;top:'+r.y.toFixed(1)+'px;width:'+r.w.toFixed(1)+'px">'+esc(I.k)+'</div>');
      squarify(I.items,r.x,r.y+ih,r.w,r.h-ih).forEach(function(t){
        var T=t.it,p=window.hmVal(T.k),fs=Math.min(30,Math.sqrt(t.w*t.h)/4.4,(t.w-3)/(T.k.length*.62)),txt='';
        if(fs>=7&&t.h>=fs+3){txt='<b>'+T.k+'</b>';if(p!=null&&t.h>fs*2+6&&t.w>(fs-3)*3.4+6)txt+='<span style="font-size:'+Math.max(7,fs-3).toFixed(1)+'px">'+pct(p)+'</span>'}
        h.push('<div class="tile'+(p==null?' nd':'')+'" data-t="'+T.k+'" style="left:'+t.x.toFixed(1)+'px;top:'+t.y.toFixed(1)+'px;width:'+t.w.toFixed(1)+'px;height:'+t.h.toFixed(1)+'px;background:'+(p==null?'var(--card)':hc(p,window.hmMax()))+';font-size:'+Math.max(7,fs).toFixed(1)+'px">'+txt+'</div>');
      });
    });
  });
  bx.innerHTML=h.join('');
};

// hover window (same idea as the Holdings pop-up): shown for every tile, essential for the tiny ones
function showTip(el,e){
  var k=el.dataset.t,o=INFO[k],top=window.hmView!=='sp';
  if(!o){
    if(!top){tip.style.display='none';return}
    var sec='';try{Object.keys(SEC).forEach(function(n){SEC[n].forEach(function(x){if(x[0]===k)sec=n})})}catch(_){}
    o={k:k,n:'',s:sec,i:'',v:null};
  }
  try{sync()}catch(_){}
  var d=window.SPD[o.k]||{},p=d.d,px=d.p;
  if(top){ // Top 52 tiles are coloured from the heat numbers, so the hover shows the same number
    var hv=(typeof HM!=='undefined')?HM[o.k]:null;if(hv!=null)p=hv;
    var qq=(typeof QL!=='undefined')?QL[o.k]:null;if(qq&&qq.p!=null)px=qq.p;
  }
  tip.innerHTML='<div><b>'+esc(o.k)+'</b>'+(o.n?'<span class="nm">'+esc(o.n)+'</span>':'')+'</div>'+(o.s?'<div class="sub">'+esc(o.s)+(o.i?' \u203A '+esc(o.i):'')+'</div>':'')
    +'<div class="r"><span>Price</span><span>'+(px!=null?'$'+px.toFixed(2):'\u2013')+'</span></div>'
    +'<div class="r"><span>Day</span><span class="'+(p>0?'pos':p<0?'neg':'')+'">'+(p!=null?pct(p):'\u2013')+'</span></div>'
    +(!top&&window.SPX&&window.SPX[o.k]?'<div class="r"><span>'+(window.hmPhase()==='pre'?'Pre-market':'After-hours')+'</span><span class="'+(window.SPX[o.k].x>0?'pos':'neg')+'">'+pct(window.SPX[o.k].x)+' \u00b7 $'+window.SPX[o.k].xp.toFixed(2)+'</span></div>':'')
    +(o.v!=null?'<div class="r"><span>Market cap</span><span>'+fmtCap(o.v)+'</span></div>':'');
  tip.style.display='block';moveTip(e);
}
function moveTip(e){
  var w=tip.offsetWidth,h=tip.offsetHeight,x=e.clientX+14,y=e.clientY+14;
  if(x+w>window.innerWidth-6)x=e.clientX-w-14;if(y+h>window.innerHeight-6)y=e.clientY-h-14;
  tip.style.left=Math.max(4,x)+'px';tip.style.top=Math.max(4,y)+'px';
}
bx.addEventListener('mousemove',function(e){
  var t=e.target.closest&&e.target.closest('.tile[data-t]');
  if(!t){tip.style.display='none';return}
  if(tip.dataset.t!==t.dataset.t||tip.style.display==='none'){tip.dataset.t=t.dataset.t;showTip(t,e)}else moveTip(e);
});
bx.addEventListener('mouseleave',function(){tip.style.display='none'});

function load(){
  return fetch('data/sp500_map.json',{cache:'no-cache'}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()})
    .then(function(j){if(!j||!j.stocks||!j.stocks.length)throw new Error('empty');window.SPMAP=SPMAP=j;build()})
    .catch(function(e){failed=true;console.warn('S&P 500 map data unavailable:',e)});
}
function setView(v){
  if(v==='top')v='top50';                       // value saved by older versions
  CHOICE=v;TOPN=v==='top50'?50:v==='top100'?100:0;window.hmTop=TOPN;tip.style.display='none';
  document.querySelectorAll('.hmtog:not(.hmx) button').forEach(function(b){b.classList.toggle('on',b.dataset.hm===v)});
  try{localStorage.setItem('hm-view',v)}catch(e){}
  window.hmView=SPMAP?'sp':'top';              // no map yet (or it can't load): the typed list of 52 stays on screen
  bx.style.height=(SPMAP&&TOPN!==50)?'640px':'';
  var go=function(){fillHeat();if(window.liveResub)window.liveResub()};
  if(!SPMAP&&!failed){fillHeat();load().then(function(){if(SPMAP&&CHOICE===v)setView(v)})}else go();
  modeUi();
}
document.querySelectorAll('.hmtog:not(.hmx) button').forEach(function(b){b.onclick=function(){setView(b.dataset.hm)}});
try{setView(localStorage.getItem('hm-view')||'top50')}catch(e){setView('top50')}
})();
