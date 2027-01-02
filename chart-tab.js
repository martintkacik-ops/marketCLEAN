/* Chart tab: header + Key Stats table + embedded TradingView chart (same widget settings as the pop-up chart window) */
(function(){
var pg=document.getElementById('pg-chart');if(!pg)return;
var APPS='https://script.google.com/macros/s/AKfycbzGgmh2LW7M3NVvPAitLr9mNdUJoTv9YEWIGzxw7rOR1MuNFbkSfJb0SgvN4YZekiub/exec';
var $=function(i){return document.getElementById(i)},tk=$('ck-tk'),W=null,cur='',started=false;
function dark(){return document.documentElement.getAttribute('data-theme')!=='light'}
function bars(s){var c=new AbortController(),t=setTimeout(function(){c.abort()},9000);
 return fetch(APPS+'?symbol='+encodeURIComponent(s)+'&days=400',{cache:'no-store',signal:c.signal}).then(function(r){clearTimeout(t);if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(function(d){if(d.error)throw new Error(d.error);if(!d.bars||!d.bars.length)throw new Error('empty response');return d}).catch(function(e){clearTimeout(t);throw new Error(e.name==='AbortError'?'request timed out':e.message)})}
function avg(a){return a.length?a.reduce(function(x,y){return x+y},0)/a.length:null}
function atr(b,p){if(b.length<p+1)return null;var tr=[];for(var i=1;i<b.length;i++){var pc=b[i-1].close;tr.push(Math.max(b[i].high-b[i].low,Math.abs(b[i].high-pc),Math.abs(b[i].low-pc)))}
 var a=avg(tr.slice(0,p));for(var j=p;j<tr.length;j++)a=(a*(p-1)+tr[j])/p;return a}
function sma(b,p){return b.length>=p?avg(b.slice(-p).map(function(x){return x.close})):null}
function big(n){if(n==null||!isFinite(n))return null;var a=Math.abs(n);return a>=1e9?(n/1e9).toFixed(2)+'B':a>=1e6?(n/1e6).toFixed(2)+'M':a>=1e3?(n/1e3).toFixed(1)+'K':n.toFixed(0)}
function pct(n,sign){return n==null||!isFinite(n)?null:(sign&&n>0?'+':'')+n.toFixed(2)+'%'}
function cls(n){return n==null?'':n>0?'pos':n<0?'neg':''}
function row(l,v,c){return '<div class="ck-r"><span>'+l+'</span><span class="'+(v==null?'na':(c||''))+'">'+(v==null?'&mdash;':v)+'</span></div>'}
function nameFor(s,n){if(n)return n;try{if(window.NAMEDB&&NAMEDB[s])return NAMEDB[s];if(s==='AAPL')return 'Apple Inc.';if(typeof SEEDN!=='undefined'&&SEEDN[s])return SEEDN[s];if(typeof data!=='undefined')for(var k in data){var f=(data[k]||[]).find(function(r){return r&&r[0]===s});if(f&&f[1]&&f[1]!=='\u2014')return f[1]}}catch(e){}return ''}
var CELLMAP={'Size &amp; Volume':'ck-sv','Relative Strength':'ck-rsb','Performance':'ck-perf','Range &amp; Volatility':'ck-rng','Range &amp; Performance':'ck-rng','MAs':'ck-mas','Distance from MAs':'ck-mas'};
function layoutSt(){['ck-sv','ck-rsb','ck-perf','ck-rng','ck-mas'].forEach(function(i){$(i).innerHTML=''});
 Array.prototype.slice.call(arguments).join('').split('<div class="ck-sec">').filter(Boolean).forEach(function(x){var t=x.slice(0,x.indexOf('</div>')),id=CELLMAP[t];if(id)$(id).innerHTML+='<div class="ck-sec">'+x})}
var DESCDB=null;
function loadDesc(){if(!DESCDB)DESCDB=fetch('data/descriptions.json?v='+Math.floor(Date.now()/36e5)).then(function(r){return r.ok?r.json():{}}).catch(function(){return {}});return DESCDB}
var PRDB=null;
function loadProfDB(){if(!PRDB)PRDB=fetch('data/profiles.json?v='+Math.floor(Date.now()/36e5)).then(function(r){return r.ok?r.json():{}}).catch(function(){return {}});return PRDB}
function withDesc(s,p){p=p||{};return Promise.all([loadDesc(),loadProfDB()]).then(function(a){var m=a[0]||{},f=(a[1]||{})[s],q={};for(var k in p)q[k]=p[k];
 if(!q.desc&&m[s])q.desc=m[s];
 if(f){var fm={sec:'sector',ind:'industry',ex:'exchange',co:'country',mc:'mcap',sh:'shares',ty:'type',aum:'aum'};for(var k2 in fm){if(f[k2]!=null&&(q[fm[k2]]==null||q[fm[k2]]===''))q[fm[k2]]=f[k2]}}
 return q})}
function sec(t){return '<div class="ck-sec">'+t+'</div>'}
window.FAKE_AH=false;/* TEMP: sample after-hours numbers so you can check styling. Set to false (or delete this line) to show real data only. */
function fill(d){
 var b=d.bars,l=b[b.length-1],pv=b.length>1?b[b.length-2]:null,yr=l.date.slice(0,4);
 var chg=pv?l.close-pv.close:null,chp=pv?chg/pv.close*100:null;
 $('ck-px').textContent=l.close.toFixed(2);
 var ce=$('ck-chg');ce.textContent=chp==null?'':(chg>0?'+':'')+chg.toFixed(2)+' ('+Math.abs(chp).toFixed(2)+'%)';ce.className=cls(chp);
 var dp=l.date.split('-');$('ck-sub').innerHTML='<span class="ph-x">'+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+dp[1]-1]+' '+(+dp[2])+' \u00b7 </span>Close';
 $('ck-asof').textContent='';
 var ahp=d.postMarketPrice!=null?+d.postMarketPrice:(d.ahPrice!=null?+d.ahPrice:null),ahx=$('ck-ahpx'),ahs=$('ck-ahsub'),ahc=$('ck-ahchg');
 var fk=false;if(!(ahp!=null&&isFinite(ahp))&&window.FAKE_AH){ahp=l.close*0.9947;fk=true}
 if(ahp!=null&&isFinite(ahp)){var ac=ahp-l.close,ap=ac/l.close*100,tm=d.postMarketTime!=null?+d.postMarketTime:null,lab='Aftermarket',ph='After Hr',tail='';
  if(tm){if(tm>1e11)tm=tm/1000;tail=' \u00b7 '+new Date(tm*1000).toLocaleTimeString('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit'})+' ET';try{var pp=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(new Date(tm*1000)),hh=0,mm=0;pp.forEach(function(q){if(q.type==='hour')hh=+q.value;if(q.type==='minute')mm=+q.value});if(hh*60+mm<570)ph='Pre-Mkt'}catch(e){}}
  if(!fk)EXTQ={s:cur,p:ahp,lab:ph==='Pre-Mkt'?'Pre':'AH'};if(fk)tail=' \u00b7 7:58 PM ET';ahx.textContent=ahp.toFixed(2);ph=ahPhase();ahs.innerHTML='<span class="ah-d">'+(ph==='Pre-Mkt'?'Pre-market':'Aftermarket')+'</span><span class="ah-p">'+ph+'</span><span class="ph-x">'+tail+'</span>';ahc.textContent=(ac>0?'+':'')+ac.toFixed(2)+' ('+Math.abs(ap).toFixed(2)+'%)';ahc.className=cls(ac)}
 else{ahx.textContent='\u2014';ahs.innerHTML='<span class="ah-d">Aftermarket</span><span class="ah-p">After Hr</span>';ahc.textContent='';ahc.className=''}
 $('ck-nm').textContent=nameFor(cur,d.name);
 var hi=Math.max.apply(null,b.slice(-252).map(function(x){return x.high})),lo=Math.min.apply(null,b.slice(-252).map(function(x){return x.low}));
 var a14=atr(b,14),adr=avg(b.slice(-20).map(function(x){return (x.high/x.low-1)*100}));
 var vb=b.filter(function(x){return x.volume!=null}),v50=vb.length>=50?avg(vb.slice(-50).map(function(x){return x.volume})):null;
 var dv50=vb.length>=50?avg(vb.slice(-50).map(function(x){return x.volume*x.close})):null;
 var ytdBase=null;for(var i=0;i<b.length;i++){if(b[i].date.slice(0,4)===yr){ytdBase=i>0?b[i-1].close:null;break}}
 var ytd=ytdBase?(l.close/ytdBase-1)*100:null;
 var p=function(n){return n==null?null:(l.close/n-1)*100};
 var m10=sma(b,10),m20=sma(b,20),m50=sma(b,50),m200=sma(b,200);
 var rv=v50&&vb[vb.length-1].volume?vb[vb.length-1].volume/v50*100:null;
 var fromHi=(l.close/hi-1)*100;
 var pf=function(k){return b.length>k?(l.close/b[b.length-1-k].close-1)*100:null};
 var L_=
  sec('Size &amp; Volume')+row('Price','$'+l.close.toFixed(2))+row('Volume',big(l.volume))+row('Avg Vol (50D)',big(v50))+row('Avg $ Vol (50D)',dv50==null?null:'$'+big(dv50))+row('Rel Volume',rv==null?null:Math.round(rv)+'%')+
  sec('Relative Strength')+row('RS Rating',null)+row('Industry RS',null);
 var R_=
  sec('Performance')+row('1 Week',pct(pf(5)),cls(pf(5)))+row('1 Month',pct(pf(21)),cls(pf(21)))+row('3 Months',pct(pf(63)),cls(pf(63)))+row('6 Months',pct(pf(126)),cls(pf(126)))+row('YTD',pct(ytd),cls(ytd))+row('1 Year',pct(pf(252)),cls(pf(252)))+
  sec('Range &amp; Volatility')+row('ADR% (20D)',adr==null?null:adr.toFixed(2)+'%')+row('ATR (14)',a14==null?null:a14.toFixed(2))+row('ATR %',a14==null?null:(a14/l.close*100).toFixed(2)+'%')+row('52W High',hi.toFixed(2))+row('From 52W High',pct(fromHi),cls(fromHi))+row('52W Low',lo.toFixed(2))+
  sec('MAs')+row('vs 10D SMA',pct(p(m10),1),cls(p(m10)))+row('vs 20D SMA',pct(p(m20),1),cls(p(m20)))+row('vs 50D SMA',pct(p(m50),1),cls(p(m50)))+row('vs 200D SMA',pct(p(m200),1),cls(p(m200)));
 layoutSt(L_,R_)
}
function empty(msg){$('ck-ahpx').textContent='\u2014';$('ck-ahsub').innerHTML='<span class="ah-d">Aftermarket</span><span class="ah-p">After Hr</span>';$('ck-ahchg').textContent='';$('ck-px').textContent='\u2014';$('ck-chg').textContent='';$('ck-sub').textContent='';$('ck-asof').textContent=msg;$('ck-nm').textContent='';
 var z=function(t,l){return sec(t)+l.split('|').map(function(n){return row(n,null)}).join('')};
 layoutSt(z('Size &amp; Volume','Price|Volume|Avg Vol (50D)|Avg $ Vol (50D)|Rel Volume'),z('Relative Strength','RS Rating|Industry RS'),z('Performance','1 Week|1 Month|3 Months|6 Months|YTD|1 Year'),z('Range &amp; Volatility','ADR% (20D)|ATR (14)|ATR %|52W High|From 52W High|52W Low'),z('MAs','vs 10D SMA|vs 20D SMA|vs 50D SMA|vs 200D SMA'))}
var MAS=[{n:'10 EMA',t:'e',p:10,c:'#2dd4bf',d:1,w:1},{n:'21 EMA',t:'e',p:21,c:'#facc15',d:0,w:1},{n:'50 SMA',t:'s',p:50,c:'#fb923c',d:0,w:1},{n:'200 SMA',t:'s',p:200,c:'#ef4444',d:1,w:1}];
var MSET=(function(){var d=MAS.map(function(m){return {show:true,c:m.c,op:1}});try{var x=JSON.parse(localStorage.getItem('ckma'));if(x&&x.length===d.length&&x.every(function(v){return v&&/^#[0-9a-f]{6}$/i.test(v.c)&&v.op>=.1&&v.op<=1}))d=x}catch(e){}return d})();
var MSER=[];
var FACT=MAS.map(function(m){return {show:true,c:m.c,op:1}}),EXTON=true,EXTQ=null;
var SHON=true,SHUP=null;try{SHON=localStorage.getItem('cksh')!=='0'}catch(e){}
function getDef(){try{var x=JSON.parse(localStorage.getItem('ckmadef'));if(x&&x.ma&&x.ma.length===MAS.length)return x}catch(e){}return {ma:FACT,ext:true}}
(function(){var d=getDef(),v=null,s=null;try{v=localStorage.getItem('ckext');s=localStorage.getItem('ckma')}catch(e){}EXTON=v==null?d.ext!==false:v==='1';if(!s)MSET=JSON.parse(JSON.stringify(d.ma))})();
var MAW=1;
function setMAW(v){MAW=+v||1;try{localStorage.setItem('ckmaw',MAW)}catch(e){}MAS.forEach(function(m,i){applyMA(i)})}
function applyExt(){if(!W||!W.__cs)return;if(W.__ext){try{W.__cs.removePriceLine(W.__ext)}catch(e){}W.__ext=null}
 if(!EXTON||!EXTQ||EXTQ.s!==cur||W.__sym!==cur||regularNow())return;
 W.__ext=W.__cs.createPriceLine({price:EXTQ.p,color:'#9ca3af',lineWidth:1,lineStyle:LightweightCharts.LineStyle.Dotted,lineVisible:true,axisLabelVisible:true,title:EXTQ.lab})}
function hexA(h,a){var n=parseInt(h.slice(1),16);return 'rgba('+(n>>16&255)+','+(n>>8&255)+','+(n&255)+','+a+')'}
function saveMA(){try{localStorage.setItem('ckma',JSON.stringify(MSET))}catch(e){}}
/* MA settings dialog */
var MB=null,TFN={all:'All',intra:'< 1d',daily:'\u2265 1d',mid:'1h\u20131d'};
var MDEF=MAS.map(function(m){return {t:m.t,p:m.p,tf:'all',c:m.c,op:1,w:1,ls:m.d?3:0,st:0,pl:false,lv:true,show:true}});
function useMA(a){MAS.length=0;MSET.length=0;a.forEach(function(x){MSET.push(Object.assign({},x));MAS.push({t:x.t,p:x.p,an:x.an||new Date().getFullYear()+'-01-01'})})}
(function(){var a=null;try{a=JSON.parse(localStorage.getItem('ckma2'))}catch(e){}
 useMA(a&&a.length?a:MDEF.map(function(d,i){var o=MSET[i]||d;return Object.assign({},d,{c:o.c,op:o.op,show:o.show})}))})();
function tfOK(f){var d=TF==='1d'||TF==='1w';return f==='intra'?!d:f==='daily'?d:f==='mid'?/^(1h|4h|1d)$/.test(TF):true}
function applyMA(i){var st=MSET[i],x=MSER[i];if(!x)return;var v=st.show&&tfOK(st.tf);
 x.s.applyOptions({lineWidth:st.w,lineStyle:st.ls,lineType:st.st,visible:v,color:hexA(st.c,st.op)});
 if(x.pl){try{x.s.removePriceLine(x.pl)}catch(e){}x.pl=null}
 if(v&&x.last!=null&&(st.pl||st.lv))x.pl=x.s.createPriceLine({price:x.last,color:st.c,lineVisible:st.pl,axisLabelVisible:st.lv,title:''})}
function mkMA(){MSER=MAS.map(function(m){var ls=W.addSeries(LightweightCharts.LineSeries,{lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false}),d=maSeries(MB,m);ls.setData(d);return {s:ls,last:d.length?d[d.length-1].value:null,pl:null}});MAS.forEach(function(m,i){applyMA(i)})}
function maDialog(){
 var old=document.getElementById('mam');if(old){old.remove();return}
 var lt=document.documentElement.getAttribute('data-theme')==='light',D=MSET.map(function(x){return Object.assign({},x)}),sh=SHON,ex=EXTON,vn=VN,S=null,si=-1;
 var o=document.createElement('div');o.id='mam';o.style.cssText='--b:var(--panel,'+(lt?'#fff':'#17171a')+');--f:var(--text,'+(lt?'#111827':'#eee')+')';
 var opt=function(m,v){return Object.keys(m).map(function(k){return '<option value="'+k+'"'+(k===v?' selected':'')+'>'+m[k]+'</option>'}).join('')};
 var sw=function(k,on){return '<input type="checkbox" class="sw" data-k="'+k+'"'+(on?' checked':'')+'>'};
 var seg=function(k,v,a){return '<div class="seg">'+a.map(function(x){return '<button data-s="'+k+'" data-v="'+x[0]+'"'+(x[0]===v?' class="on"':'')+'>'+x[1]+'</button>'}).join('')+'</div>'};
 var ln=function(x){return '<i style="display:inline-block;width:22px;border-top:2px '+['solid','dotted','dashed','dashed'][x.ls]+' '+x.c+';vertical-align:middle"></i>'};
 function draw(){
  var h='<div class="box'+(S?' dim':'')+'"><div class="mtop">Settings<button data-a="x">\u2715</button></div><div class="tb"><div class="r hd"><span>Indicator</span><span>Period</span><span>Timeframe</span><span>Style</span><span>Show</span></div>'+D.map(function(x,i){return '<div class="r" data-i="'+i+'"><span><select data-k="t">'+opt({e:'EMA',s:'SMA',v:'VWAP',a:'AVWAP'},x.t)+'</select></span><span><input type="number" min="1" max="500" data-k="p" value="'+x.p+'"'+(x.t==='v'||x.t==='a'?' disabled':'')+'></span><span><select data-k="tf">'+opt(TFN,x.tf)+'</select></span><span><button data-a="st" aria-label="Style"><b style="color:'+x.c+'">\u25CF</b> '+ln(x)+'</button></span><span>'+sw('show',x.show)+'<em>'+(i>3?'<button data-a="del" aria-label="Delete"><svg viewBox="0 0 24 24"><path d="M4 6.5h16M9 6.5V4.8q0-.8.8-.8h4.4q.8 0 .8.8v1.7M6 6.5l1.3 12.5q.1 1 1.1 1h7.2q1 0 1.1-1L18 6.5"/></svg></button>':'')+'</em></span></div>'+(x.t==='a'?'<div class="r1" data-i="'+i+'">Anchor date<input type="date" data-k="an" value="'+x.an+'"></div>':'')}).join('')+'<div class="r1"><button data-a="add">+ Add Custom Moving Average</button></div></div>'
  +'<h4>Session &amp; Chart Overlays</h4><div class="r1">Extended hours shading'+sw('sh',sh)+'</div><div class="r1">Pre / After-hours line'+sw('ex',ex)+'</div><div class="r1">Volume Average length<input type="number" min="2" max="500" data-k="vn" value="'+vn+'"></div><div class="ft"><button data-a="def">Reset</button><button data-a="keep">Save as default</button><span></span><button data-a="x">Cancel</button><button data-a="save">Save changes</button></div></div>';
  if(S)h+='<div class="box pop"><div class="mtop">Style: '+(S.t==='v'?'VWAP':S.t==='a'?'AVWAP':S.p+(S.t==='e'?' EMA':' SMA'))+'<button data-a="sx">\u2715</button></div><div class="cols">'+'1e88a8 26a69a 3cb45a 7cc04b facc15 fb923c fa7258 ef4444 d6459b 9b51e0 5b7ff0 2dd4bf 22bbdd 808694 ffffff'.split(' ').map(function(c){return '<button data-c="#'+c+'" style="background:#'+c+'">'+(S.c==='#'+c?'\u2713':'')+'</button>'}).join('')+'</div><div class="r1">Custom color<input type="color" data-k="c" value="'+S.c+'"><input data-k="hex" value="'+S.c+'" size="8"></div><p>Opacity</p><div class="r1"><input type="range" min="10" max="100" data-k="op" value="'+Math.round(S.op*100)+'"><input type="number" min="10" max="100" data-k="op" value="'+Math.round(S.op*100)+'">%</div><p>Thickness</p>'+seg('w',S.w,[[1,'1px'],[2,'2px'],[3,'3px'],[4,'4px']])+'<p>Line Type</p>'+seg('lt',S.st?'s':S.ls,[[0,'Solid'],[3,'Dashed'],[1,'Dotted'],['s','Step']])+'<div class="r1">Price line on scale'+sw('pl',S.pl)+'</div><div class="r1">Last value label'+sw('lv',S.lv)+'</div><div class="ft"><button data-a="sr">Reset</button><span></span><button data-a="sx">Cancel</button><button data-a="ok">Apply</button></div></div>';
  var y=o.firstChild?o.firstChild.scrollTop:0;o.innerHTML=h;o.firstChild.scrollTop=y}
 o.onchange=function(e){var t=e.target,k=t.dataset.k,r=t.closest('[data-i]'),v=t.type==='checkbox'?t.checked:t.value;if(!k)return;
  if(r){var q=D[r.dataset.i];q[k]=k==='p'?Math.max(1,Math.min(500,Math.round(+v)||1)):v;if(k==='t'){if(v==='a'&&!q.an)q.an=new Date().getFullYear()+'-01-01';draw()}}
  else if(k==='sh')sh=v;else if(k==='ex')ex=v;else if(k==='vn')vn=Math.max(2,Math.min(500,Math.round(+v)||50));
  else{if(k==='hex'){if(/^#[0-9a-f]{6}$/i.test(v))S.c=v.toLowerCase()}else S[k]=k==='op'?Math.max(10,Math.min(100,+v||100))/100:v;draw()}};
 o.oninput=function(e){var t=e.target;if(t.type==='range')t.nextSibling.value=t.value};
 o.onclick=function(e){e.stopPropagation();if(e.target===o){if(S){S=null;draw()}else o.remove();return}var t=e.target.closest('button');if(S&&!e.target.closest('.pop')){S=null;draw();return}if(!t)return;var a=t.dataset.a,r=t.closest('[data-i]');
  if(t.dataset.c)S.c=t.dataset.c;
  else if(t.dataset.s){var v=t.dataset.v;if(t.dataset.s==='lt'){S.st=v==='s'?1:0;S.ls=v==='s'?0:+v}else S[t.dataset.s]=+v}
  else if(a==='x'){o.remove();return}
  else if(a==='st'){si=+r.dataset.i;S=Object.assign({},D[si])}
  else if(a==='del'){D.splice(+r.dataset.i,1);S=null}
  else if(a==='add')D.push(Object.assign({},MDEF[0],{p:150,c:'#9b51e0'}));
  else if(a==='def'){var k=null;try{k=JSON.parse(localStorage.getItem('ckmadef2'))}catch(e){}D=(k?k.d:MDEF).map(function(x){return Object.assign({},x)});sh=k?k.sh:true;ex=k?k.ex:true;vn=k?k.vn:50;S=null}
  else if(a==='keep'){try{localStorage.setItem('ckmadef2',JSON.stringify({d:D,sh:sh,ex:ex,vn:vn}));t.textContent='Saved'}catch(e){t.textContent='Could not save'}return}
  else if(a==='sr'){var d=MDEF[si]||MDEF[0];['c','op','w','ls','st','pl','lv'].forEach(function(k){S[k]=d[k]})}
  else if(a==='sx')S=null;
  else if(a==='ok'){D[si]=S;S=null}
  else if(a==='save'){MSER.forEach(function(x){try{W.removeSeries(x.s)}catch(e){}});MSER=[];useMA(D);SHON=sh;EXTON=ex;VN=vn;
   try{localStorage.setItem('ckma2',JSON.stringify(D));localStorage.setItem('cksh',sh?'1':'0');localStorage.setItem('ckext',ex?'1':'0');localStorage.setItem('ckvn',vn)}catch(e){}
   if(MB&&W)mkMA();if(SHUP)SHUP();applyExt();if(W&&W.__va)W.__va();stats();o.remove();return}
  else return;draw()};
 var c=document.createElement('style');c.textContent='#mam{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);font-family:Inter,system-ui,sans-serif;font-size:12px;color:var(--text)}#mam .box{width:min(390px,96vw);max-height:86vh;overflow:auto;background:var(--panel);border:1px solid var(--border);border-radius:10px;box-shadow:0 0 10px 1px rgba(255,255,255,.2),0 7px 22px rgba(0,0,0,.75)}#mam .pop{position:absolute;width:min(310px,92vw)}#mam .mtop{position:relative;display:flex;justify-content:center;padding:10px 14px;border-bottom:1px solid var(--border);font-size:13px;font-weight:700}#mam .mtop button{position:absolute;right:12px;top:7px;border:0;background:none;font-size:16px;color:var(--muted)}#mam button,#mam select,#mam input{box-sizing:border-box;height:23px;margin:0;padding:0 6px;min-width:0;font-family:inherit;font-size:11.5px;color:var(--text);background:var(--inp);border:1px solid var(--border);border-radius:6px}#mam .r{display:grid;grid-template-columns:76px 56px minmax(0,1fr) 58px 62px;border-bottom:1px solid var(--line)}#mam .r>span{display:flex;align-items:center;justify-content:center;gap:3px;padding:3px 4px;min-height:27px;border-right:1px solid var(--line)}#mam .r>span:last-child{border-right:0}#mam .r select,#mam .r input[type=number],#mam .r [data-a=st]{width:100%;text-align:center;text-align-last:center}#mam .hd{border-color:var(--border);font-weight:700}#mam .r1{display:flex;align-items:center;gap:8px;min-height:27px;padding:2px 10px}#mam h4{margin:0;padding:6px 10px;border-block:1px solid var(--border);text-align:center;font-size:12px}#mam [data-a=add]{width:100%;margin:6px 0;font-size:11px;font-weight:600;color:color-mix(in srgb,var(--amber) 75%,var(--muted));border-color:color-mix(in srgb,var(--amber) 55%,var(--border));background:none}#mam .ft{display:flex;align-items:center;gap:6px;padding:10px;border-top:1px solid var(--border)}#mam .ft span{flex:1}#mam .ft button{height:30px;padding:0 9px;border-radius:4px;background:none;font-size:12px}#mam .ft [data-a=save]{font-weight:600;color:color-mix(in srgb,var(--amber) 65%,var(--muted));border-color:color-mix(in srgb,var(--amber) 40%,var(--border))}#mam [data-a=del]{border:0;background:none;padding:0;color:var(--muted)}#mam [data-a=del] svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}#mam input.sw{appearance:none;-webkit-appearance:none;flex:none;width:30px;height:17px;padding:0;border:0;border-radius:9px;background:var(--border);position:relative}#mam input.sw:before{content:"";position:absolute;width:13px;height:13px;left:2px;top:2px;border-radius:50%;background:#fff}#mam input.sw:checked{background:#8a8a8a}#mam input.sw:checked:before{left:15px}#mam .pop>.r1>.sw,#mam .pop .r1 input.sw{margin-left:auto}#mam .pop p{margin:6px 10px 3px}#mam .cols{display:grid;grid-template-columns:repeat(8,1fr);gap:6px;padding:8px 10px 2px}#mam .cols button{padding:0;height:26px;color:#000}#mam .seg{display:flex;padding:0 10px}#mam .seg button{flex:1;border-radius:0}#mam .seg .on{background:var(--border);font-weight:600}#mam input[type=range]{flex:1;border:0;background:none;padding:0;accent-color:#8a8a8a}#mam input[type=number]{width:56px}#mam .mtop{justify-content:center!important;font-size:13px;font-weight:700}#mam .r{grid-template-columns:74px 52px 82px 60px minmax(0,1fr)}#mam .r.hd>span{min-height:27px;padding:0 4px;font-size:12px;font-weight:700}#mam .r>span:last-child{gap:10px}#mam em{display:flex;justify-content:center;width:20px}#mam .hd em{display:none}#mam .box.dim{filter:brightness(.45) blur(2px)}#mam .pop{box-shadow:0 0 14px 2px rgba(255,255,255,.25),0 12px 32px rgba(0,0,0,.85)}#mam [data-a=add]{margin:6px 0 16px}#mam .ck-dmenu{position:fixed;z-index:3000;min-width:110px;width:max-content;padding:4px;background:var(--bg);border:1px solid #3a3a3f;border-radius:8px;box-shadow:0 0 12px 1px rgba(120,120,128,.3),0 6px 18px rgba(0,0,0,.75)}#mam .ck-dmenu button{display:block;width:100%;height:auto;min-height:30px;padding:0 10px;border:0;background:none;text-align:left;font-size:12px}#mam .ck-dmenu button.on{color:var(--amber)}#mam .box:not(.pop)>.r1>input[type=number]{margin-left:auto}#mam .box:not(.pop)>.r1>input.sw{margin:0 13px 0 auto}';
 function fancy(){o.querySelectorAll('select').forEach(function(s){var b=document.createElement('button');b.type='button';
  var lab=function(){b.textContent=s.options[s.selectedIndex].text+' \u25BE'};lab();s.style.display='none';s.parentNode.appendChild(b);
  b.onclick=function(e){e.stopPropagation();var m=o.querySelector('.ck-dmenu');if(m){m.remove();return}m=document.createElement('div');m.className='ck-dmenu';
   [].forEach.call(s.options,function(p){var x=document.createElement('button');x.type='button';x.textContent=p.text;if(p.value===s.value)x.className='on';
    x.onclick=function(ev){ev.stopPropagation();m.remove();s.value=p.value;lab();s.dispatchEvent(new Event('change',{bubbles:true}))};m.appendChild(x)});
   o.appendChild(m);var r=b.getBoundingClientRect(),y=r.bottom+4;if(y+m.offsetHeight>innerHeight-6)y=r.top-m.offsetHeight-4;
   m.style.top=y+'px';m.style.left=Math.max(6,Math.min(r.left,innerWidth-m.offsetWidth-6))+'px'}})}
 draw();o.appendChild(c);var d0=draw;draw=function(){d0();o.appendChild(c);fancy()};document.body.appendChild(o);fancy();
 o.addEventListener('click',function(e){var m=o.querySelector('.ck-dmenu');if(m&&!m.contains(e.target)){m.remove();e.stopPropagation()}},true);
 o.addEventListener('scroll',function(){var m=o.querySelector('.ck-dmenu');if(m)m.remove()},true)}
function buildSet(el){var g=document.createElement('button');g.type='button';g.className='ck-gear';g.id='ck-gear';g.title='Moving average settings';g.setAttribute('aria-label','Moving average settings');g.innerHTML='<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
 g.onclick=function(e){e.stopPropagation();maDialog()};
 var og=$('ck-gear');if(og)og.remove();($('ck-ttlw')||el).appendChild(g);
 if(!window.__ckDoc){window.__ckDoc=1;document.addEventListener('pointerdown',function(e){var m=document.querySelector('.ck-tfm');if(m&&!(e.target.closest&&e.target.closest('.ck-tfdd')))m.hidden=true},true)}}
var STY='candles';try{STY=localStorage.getItem('ckstyle')==='bars'?'bars':'candles'}catch(e){}
var TF='1d',DAILY=null,TFS=['1w','1d','4h','1h','30m','15m','5m'],IVMAP={'5m':['5m',15],'15m':['15m',15],'30m':['30m',15],'1h':['1h',180],'4h':['1h',360]};
var NYF=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'});
function nyShift(t){var p={};NYF.formatToParts(new Date(t*1000)).forEach(function(x){p[x.type]=+x.value});return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)/1000}
function normIV(a){var o=[];for(var i=0;i<a.length;i++){var x=a[i],t=null;
 if(x.t!=null){t=+x.t;if(t>1e11)t=Math.round(t/1000);t=nyShift(t)}
 else{var m=String(x.date||'').match(/^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)/);if(m)t=Date.UTC(+m[1],m[2]-1,+m[3],+m[4],+m[5])/1000}
 if(t==null||x.open==null||x.close==null)continue;o.push({date:t,open:x.open,high:x.high,low:x.low,close:x.close,volume:x.volume})}
 if(!o.length)return null;o.sort(function(p,q){return p.date-q.date});return o.filter(function(x,i){return i===0||x.date!==o[i-1].date})}
/* 5m/15m/30m come from Schwab (with extended hours); the old source is the backup */
function swBars(s,iv,days){var key='';try{key=localStorage.getItem('sw-key')||''}catch(e){}
 var f={'5m':'5','15m':'15','30m':'30'}[iv];if(!f||!key)return barsOld(s,iv,days);
 return fetch('https://schwab-live.claudevibin.workers.dev/history?symbol='+encodeURIComponent(s.replace(/\./g,'-'))+'&interval='+f+'&days='+days,{headers:{'x-key':key},cache:'no-store',signal:AbortSignal.timeout(10000)})
  .then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(function(d){var b=d.bars&&normIV(d.bars);if(!b)throw new Error('no bars');return b})
  .catch(function(e){console.warn('Schwab history failed:',e);return barsOld(s,iv,days).then(function(b){b.backup=e.message;return b})})}
/* 1h: Schwab has no 60m, so build it from 30m (with extended hours); older history stays from the old source */
function bucket(t,len){var d=Math.floor(t/86400)*86400,m=t-d,a=m<34200?14400:m<57600?34200:57600;return d+a+Math.floor((m-a)/len)*len}
function aggBy(b,len){var o=[],c=null,key=null;b.forEach(function(x){var k=bucket(x.date,len);
 if(k!==key){key=k;c={date:x.date,open:x.open,high:x.high,low:x.low,close:x.close,volume:x.volume||0};o.push(c)}
 else{c.high=Math.max(c.high,x.high);c.low=Math.min(c.low,x.low);c.close=x.close;c.volume+=x.volume||0}});return o}
function barsIV(s,iv,days){var key='';try{key=localStorage.getItem('sw-key')||''}catch(e){}
 if(iv!=='1h'||!key)return swBars(s,iv,days);
 return swBars(s,'30m',180).then(function(n){if(n.backup){return barsOld(s,iv,days).then(function(b){b.backup=n.backup;return b})}
  var h=aggBy(n,3600),first=Math.floor(h[0].date/86400);
  return barsOld(s,iv,days).catch(function(){return []}).then(function(old){return old.filter(function(x){return Math.floor(x.date/86400)<first}).concat(h)})})}
function barsOld(s,iv,days){var c=new AbortController(),t=setTimeout(function(){c.abort()},15000);
 return fetch(APPS+'?symbol='+encodeURIComponent(s)+'&interval='+iv+'&days='+days+'&prepost=1',{cache:'no-store',signal:c.signal}).then(function(r){clearTimeout(t);if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(function(d){if(d.error)throw new Error(d.error);var b=d.bars&&normIV(d.bars);if(!b)throw new Error('Your data source returned daily bars only - intraday needs support in the Apps Script');return b}).catch(function(e){clearTimeout(t);throw new Error(e.name==='AbortError'?'request timed out':e.message)})}
window.ckBarsIV=barsIV;window.ckBars=bars;
function agg4h(b){return aggBy(b,14400)}
function weekly(b){var o=[],key=null,cw=null;b.forEach(function(x){var d=new Date(x.date+'T00:00:00Z'),dw=(d.getUTCDay()+6)%7;d.setUTCDate(d.getUTCDate()-dw);var k=d.toISOString().slice(0,10);
 if(k!==key){key=k;cw={date:k,open:x.open,high:x.high,low:x.low,close:x.close,volume:x.volume||0};o.push(cw)}
 else{cw.high=Math.max(cw.high,x.high);cw.low=Math.min(cw.low,x.low);cw.close=x.close;cw.volume+=x.volume||0}});return o}
function drawTF(){if(!DAILY)return;var tf=TF,sym=cur,nt=$('ck-note');
 if(tf==='1d'){nt.textContent='';plot(DAILY);
  var has=DAILY.slice(-100).filter(function(x){return +x.volume>0}).length;
  if((document.documentElement.classList.contains('pop-embed')||PH.matches||TB.matches||matchMedia('(min-width:1101px) and (hover:hover) and (pointer:fine)').matches)&&has<Math.min(DAILY.length,100)/2){var D=DAILY;barsOld(sym,'1h',360).then(function(a){if(cur!==sym||DAILY!==D)return;var v={};
    a.forEach(function(x){var k=new Date(x.date*1000).toISOString().slice(0,10);v[k]=(v[k]||0)+(+x.volume||0)});
    D.forEach(function(x){if(!(+x.volume>0)&&v[x.date])x.volume=v[x.date]});if(TF==='1d'&&W&&W.__vol&&W.__tf==='1d'&&W.__sym===sym)W.__vol()}).catch(function(){})}
  return}
 if(tf==='1w'){nt.textContent='';plot(weekly(DAILY));return}
 nt.textContent='';var m=IVMAP[tf];
 barsIV(sym,m[0],m[1]).then(function(b){if(cur!==sym||TF!==tf)return;nt.textContent=b.backup?'Backup data (Schwab: '+b.backup+')':'';if(tf==='4h')b=agg4h(b);IB=b;IBK=sym+'|'+tf;plot(b)}).catch(function(e){if(cur!==sym||TF!==tf)return;nt.textContent=tf+': '+e.message})}
/* phone portrait: one candle/bar button; bars by default on 1d and 1w */
var TB=matchMedia('(min-width:701px) and (max-width:1100px) and (orientation:portrait), (orientation:landscape) and (pointer:coarse) and (min-width:700px) and (min-height:500px)');
var TP=matchMedia('(min-width:701px) and (max-width:1100px) and (orientation:portrait)');
function axCut(){return TP.matches&&!document.documentElement.classList.contains('pop-embed')?7:0}
var PH=matchMedia('(max-width:700px) and (orientation:portrait)'),OV={};try{OV=JSON.parse(localStorage.getItem('ckstyletf'))||{}}catch(e){}
function curSty(){return OV[TF]||(TF==='1d'||TF==='1w'?'bars':'candles')}
if(PH.addEventListener)[PH,TB,TP].forEach(function(q){q.addEventListener('change',function(){if(DAILY){chart(cur);drawTF()}})});
function buildSty(){var d=$('ck-sty');if(!d)return;d.textContent='';
 var IC={candles:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 1.5v13M11.5 1.5v13" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="2.5" y="4.5" width="4" height="6" fill="currentColor"/><rect x="9.5" y="3.5" width="4" height="7" fill="currentColor"/></svg>',bars:'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 1.5v13M4 5H2M4 11h2M12 1.5v13M12 4h-2M12 10h2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>'};
 if(PH.matches){var t=document.createElement('button'),on=curSty()==='bars';t.type='button';t.className='ck-sty1'+(on?' on':'');t.title='OHLC bars';t.setAttribute('aria-label','OHLC bars');t.setAttribute('aria-pressed',String(on));
  t.innerHTML=IC.candles.replace('viewBox="0 0 16 16"','viewBox="1 0 8 16"').replace(/<path d="M4.5 1.5v13M11.5 1.5v13"/,'<path d="M4.5 1.5v13"').replace(/<rect x="9.5"[^>]*>/,'')+IC.bars.replace('viewBox="0 0 16 16"','viewBox="8 0 8 16"').replace('M4 1.5v13M4 5H2M4 11h2','');
  t.onclick=function(e){e.stopPropagation();OV[TF]=on?'candles':'bars';try{localStorage.setItem('ckstyletf',JSON.stringify(OV))}catch(x){}chart(cur);drawTF()};d.appendChild(t);return}
 [['candles','Candlesticks'],['bars','OHLC bars']].forEach(function(o){var b=document.createElement('button');b.type='button';b.title=o[1];b.setAttribute('aria-label',o[1]);b.innerHTML=IC[o[0]];if(curSty()===o[0])b.className='on';
  b.onclick=function(e){e.stopPropagation();if(curSty()===o[0])return;OV[TF]=o[0];try{localStorage.setItem('ckstyletf',JSON.stringify(OV))}catch(x){}chart(cur);drawTF()};d.appendChild(b)})}
function buildTF(){buildSty();var d=$('ck-tf');if(!d)return;d.textContent='';
 var dd=document.createElement('span');dd.className='ck-tfdd';
 var cb=document.createElement('button');cb.type='button';cb.className='ck-tfcur';cb.textContent=TF+' \u25BE';cb.setAttribute('aria-label','Time frame');cb.setAttribute('aria-expanded','false');
 var mn=document.createElement('span');mn.className='ck-tfm';mn.hidden=true;
 TFS.forEach(function(t){var o=document.createElement('button');o.type='button';o.textContent=t;if(t===TF)o.className='on';o.onclick=function(e){e.stopPropagation();mn.hidden=true;if(t===TF)return;TF=t;chart(cur);drawTF()};mn.appendChild(o)});
 cb.onclick=function(e){e.stopPropagation();mn.hidden=!mn.hidden;cb.setAttribute('aria-expanded',String(!mn.hidden))};
 dd.appendChild(cb);dd.appendChild(mn);d.appendChild(dd);
 TFS.forEach(function(t){var q=document.createElement('button');q.type='button';q.className='ck-tfb'+(t===TF?' on':'');q.textContent=t;q.onclick=function(e){e.stopPropagation();if(t===TF)return;TF=t;chart(cur);drawTF()};d.appendChild(q)})}
function maSeries(b,m){var o=[],k=2/(m.p+1),e=null,sum=0;
 if(m.t==='v'||m.t==='a'){var pv=0,vv=0,key=null;b.forEach(function(x){var d=new Date(typeof x.date==='number'?x.date*1000:x.date),n=TF==='1d'||TF==='1w'?d.getUTCFullYear():d.toISOString().slice(0,10),q=+x.volume||0;if(m.t==='a'){if(d.toISOString().slice(0,10)<m.an)return;n=m.an}if(n!==key){key=n;pv=vv=0}pv+=(x.high+x.low+x.close)/3*q;vv+=q;if(vv)o.push({time:x.date,value:pv/vv})});return o}for(var i=0;i<b.length;i++){var c=b[i].close,v=null;
 if(m.t==='s'){sum+=c;if(i>=m.p)sum-=b[i-m.p].close;if(i>=m.p-1)v=sum/m.p}
 else{if(i===m.p-1){var q=0;for(var j=0;j<m.p;j++)q+=b[j].close;e=q/m.p;v=e}else if(i>=m.p){e=c*k+e*(1-k);v=e}}
 if(v!=null)o.push({time:b[i].date,value:v})}return o}
/* drawing tools: trend line, rectangle, measure. Saved per ticker in this browser. */
var DR={list:[],sel:-1,tmp:null};
/* indicator button beside the drawing tool: drop-down with RS line and PckPvt on/off */
function indInit(){
 ['ck-indb','ck-indm'].forEach(function(id){var e=$(id);if(e)e.remove()});
 var bt=document.createElement('button');bt.type='button';bt.id='ck-indb';bt.className='ck-gear';bt.title='Indicators';bt.setAttribute('aria-label','Indicators');
 bt.innerHTML='<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 14.5h14M2.5 14.5v-3h2.5v3M6.8 14.5V9.5h2.5v5M11 14.5V7.5h2.5v7M2 8.5l4-4 2.5 2L14 1.5M10.8 1.5H14v3.2"/></svg>';
 $('ck-ttlw').appendChild(bt);
 var m=document.createElement('div');m.id='ck-indm';m.className='ck-dmenu';m.hidden=true;document.body.appendChild(m);
 function paint(){m.textContent='';
  [['RS line',!!(window.__ind&&window.__ind.on('rs')),function(){if(window.__ind)window.__ind.toggle('rs')}],
   ['PckPvt',PPV,function(){PPV=!PPV;try{localStorage.setItem('ckpckpvt',PPV?'1':'0')}catch(e){}if(W&&W.__vol)W.__vol()}]].forEach(function(it){
   var o=document.createElement('button');o.type='button';o.textContent=(it[1]?'\u2713 ':'\u2003 ')+it[0];o.setAttribute('aria-pressed',String(it[1]));
   o.onclick=function(e){e.stopPropagation();it[2]();paint()};m.appendChild(o)})}
 bt.onclick=function(e){e.stopPropagation();if(!m.hidden){m.hidden=true;return}paint();m.hidden=false;var r=bt.getBoundingClientRect();m.style.top=(r.bottom+4)+'px';m.style.left=Math.max(6,Math.min(r.left,innerWidth-150))+'px'};
 if(indInit.off)indInit.off();
 var away=function(e){if(!e||!(m.contains(e.target)||bt.contains(e.target)))m.hidden=true},blur=function(){m.hidden=true},docs=[document];
 try{if(parent!==window&&parent.document)docs.push(parent.document)}catch(e){}
 docs.forEach(function(d){d.addEventListener('pointerdown',away,true)});window.addEventListener('blur',blur);
 indInit.off=function(){docs.forEach(function(d){d.removeEventListener('pointerdown',away,true)});window.removeEventListener('blur',blur)}}
function drawInit(chart,series,b,sym,host){
 var key='vw-draw:'+sym,req=function(){},ts=chart.timeScale();
 DR={list:[],sel:-1,tmp:null};try{DR.list=JSON.parse(localStorage.getItem(key)||localStorage.getItem('ckdraw:'+sym))||[]}catch(e){}
 var st=DR;
 function save(){try{localStorage.setItem(key,JSON.stringify(st.list))}catch(e){}}
 function T(i){var d=b[i].date;return typeof d==='number'?d:Date.parse(d)/1000}
 /* time <-> bar index, so drawings stay put across time frames */
 function toIdx(t){var n=b.length,l=0,h=n-1;if(n<2)return 0;
  if(t>=T(h))return h+(t-T(h))/(T(h)-T(h-1));
  while(h-l>1){var m=(l+h)>>1;if(T(m)<=t)l=m;else h=m}return l+(t-T(l))/(T(h)-T(l))}
 function toTime(i){var n=b.length;if(n<2)return T(0);if(i>n-1)return T(n-1)+(i-n+1)*(T(n-1)-T(n-2));
  var l=Math.max(0,Math.min(n-2,Math.floor(i)));return T(l)+(i-l)*(T(l+1)-T(l))}
 function X(t){var i=toIdx(t),f=Math.floor(i),a=ts.logicalToCoordinate(f),c=ts.logicalToCoordinate(f+1);return a==null||c==null?null:a+(c-a)*(i-f)}
 function xy(p){var x=X(p.t),y=series.priceToCoordinate(p.p);return x==null||y==null?null:{x:x,y:y}}
 function paint(c,d,sel){var a=xy(d.a),z=xy(d.b);if(!a||!z)return;
  var up=d.b.p>=d.a.p,col=d.k==='measure'?(up?'#26a69a':'#ef5350'):/line/.test(d.k)?'rgba(255,152,0,.65)':'#85858d';
  c.strokeStyle=col;c.fillStyle=col;c.lineWidth=/line/.test(d.k)?(sel?MAW+1:MAW):(sel?2.5:1.5);
  if(/line/.test(d.k)){c.beginPath();c.setLineDash([6,4]);c.moveTo(a.x,a.y);c.lineTo(z.x,z.y);c.stroke();c.setLineDash([])}
  else if(d.k==='rect'){c.fillStyle=document.documentElement.getAttribute('data-theme')==='light'?'rgba(0,0,0,.055)':'rgba(255,255,255,.055)';c.fillRect(a.x,a.y,z.x-a.x,z.y-a.y);c.fillStyle=col}
  else{c.globalAlpha=.12;c.fillRect(a.x,a.y,z.x-a.x,z.y-a.y);c.globalAlpha=1;c.strokeRect(a.x,a.y,z.x-a.x,z.y-a.y)}
  if(sel||d===st.tmp)(d.k==='rect'?[a,z,{x:a.x,y:z.y},{x:z.x,y:a.y}]:[a,z]).forEach(function(q){c.beginPath();c.arc(q.x,q.y,4,0,7);c.fill()});
  if(d.k==='measure'){var dp=d.b.p-d.a.p,n=Math.round(toIdx(d.b.t)-toIdx(d.a.t)),
    s=(dp>0?'+':'')+dp.toFixed(2)+' ('+(dp>0?'+':'')+(dp/d.a.p*100).toFixed(2)+'%) · '+Math.abs(n)+' bars';
   c.font='11px sans-serif';var w=c.measureText(s).width+10,lx=Math.max(2,(a.x+z.x-w)/2),ly=up?Math.min(a.y,z.y)-21:Math.max(a.y,z.y)+3;
   c.fillRect(lx,ly,w,18);c.fillStyle='#fff';c.fillText(s,lx+5,ly+13)}}
 var view={renderer:function(){return {draw:function(tg){tg.useMediaCoordinateSpace(function(s){var c=s.context;c.save();
  st.list.forEach(function(d,i){paint(c,d,i===st.sel)});if(st.tmp)paint(c,st.tmp,false);c.restore()})}}}};
 series.attachPrimitive({attached:function(p){req=p.requestUpdate},paneViews:function(){return [view]},updateAllViews:function(){}});

 Array.prototype.forEach.call(document.querySelectorAll('.ck-dmenu,.ck-dlayer,.ck-ddel'),function(e){e.remove()});
 var menu=document.createElement('div');menu.className='ck-dmenu';menu.hidden=true;document.body.appendChild(menu);
 var del=document.createElement('button');del.type='button';del.className='ck-ddel';del.textContent='✕ Delete';del.hidden=true;host.appendChild(del);
 var old=$('ck-pen');if(old)old.remove();
 var pen=document.createElement('button');pen.type='button';pen.id='ck-pen';pen.className='ck-gear';pen.title='Drawing tools';pen.setAttribute('aria-label','Drawing tools');
 pen.innerHTML='<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2 14l1-3.5L11 2.5 13.5 5l-8 8zM9.5 4l2.5 2.5"/></svg>';
 $('ck-ttlw').appendChild(pen);
 indInit();
 function select(i){st.sel=i;del.hidden=i<0;req()}
 function stop(){var l=host.querySelector('.ck-dlayer');if(l)l.remove();st.tmp=null;pen.classList.remove('on');req()}
 function start(kind){stop();select(-1);pen.classList.add('on');
  var l=document.createElement('div'),down=null,first=false;l.className='ck-dlayer';
  l.style.width=ts.width()+'px';l.style.height=(host.clientHeight-ts.height())+'px';host.appendChild(l);
  function end(v){return kind==='vline'?{t:st.tmp.a.t,p:v.p}:kind==='hline'?{t:v.t,p:st.tmp.a.p}:v}
  /* finger drawing: the crosshair floats LIFT px above the finger and the point is set on lift */
  var LIFT=60,cross=document.createElement('div');cross.className='ck-aim';cross.style.cssText='position:absolute;inset:0;overflow:hidden;pointer-events:none;display:none';
  var mk=function(css){var d=document.createElement('div');d.style.cssText='position:absolute;'+css;cross.appendChild(d);return d},
   col=document.documentElement.getAttribute('data-theme')==='light'?'#111':'#fff',
   vl=mk('top:0;bottom:0;width:1px;background:'+col+';opacity:.55'),hl=mk('left:0;right:0;height:1px;background:'+col+';opacity:.55'),
   ring=mk('width:14px;height:14px;margin:-8px 0 0 -8px;border:2px solid #e0a82e;border-radius:50%');l.appendChild(cross);
  function lifts(e){return e.pointerType==='touch'&&kind!=='vline'}
  function aim(q){var y=q.y;if(kind==='hline'&&st.tmp){var fy=series.priceToCoordinate(st.tmp.a.p);if(fy!=null)y=fy}
   cross.style.display='block';vl.style.left=ring.style.left=q.x+'px';hl.style.top=ring.style.top=y+'px'}
  function unaim(){down=null;cross.style.display='none'}
  function at(e){var r=l.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;if(lifts(e))y=Math.max(0,Math.min(r.height,y-LIFT));var i=ts.coordinateToLogical(x),p=series.coordinateToPrice(y);
   return i==null||p==null?null:{x:x,y:y,v:{t:toTime(i),p:p}}}
  ['mousedown','mousemove','touchstart','touchmove','touchend','click'].forEach(function(n){l.addEventListener(n,function(e){e.stopPropagation()})});
  l.onpointerdown=function(e){e.stopPropagation();e.preventDefault();var q=at(e);if(!q)return;down=q;first=!st.tmp;
   if(lifts(e)){aim(q);if(st.tmp)st.tmp.b=end(q.v);try{l.setPointerCapture(e.pointerId)}catch(x){}req();return}
   if(first)st.tmp={k:kind,a:q.v,b:q.v};else st.tmp.b=end(q.v);try{l.setPointerCapture(e.pointerId)}catch(x){}req()};
  l.onpointermove=function(e){e.stopPropagation();var q=at(e);if(lifts(e)){if(!down||!q)return;aim(q)}if(q&&st.tmp){st.tmp.b=end(q.v);req()}};
  l.onpointercancel=unaim;
  l.onpointerup=function(e){e.stopPropagation();var q=at(e);
   if(lifts(e)){if(!down)return;unaim();if(!q)return;
    if(!st.tmp)st.tmp={k:kind,a:q.v,b:q.v};else{st.tmp.b=end(q.v);var a=xy(st.tmp.a);
     if(!a||Math.hypot(q.x-a.x,kind==='hline'?0:q.y-a.y)>4){st.list.push(st.tmp);save();stop()}}req();return}
   if(!q||!down||!st.tmp)return;
   /* drag, or tap twice */
   if(!first||Math.hypot(kind==='vline'?0:q.x-down.x,kind==='hline'?0:q.y-down.y)>8){st.tmp.b=end(q.v);st.list.push(st.tmp);save();stop()}down=null}}
 window.__draw={start:start,stop:stop,clear:function(){st.list=[];save();stop();select(-1)}};
 [['line','Trend line'],['hline','Horizontal line'],['vline','Vertical line'],['rect','Rectangle'],['measure','Measure'],['clear','Clear all']].forEach(function(m){
  var o=document.createElement('button');o.type='button';o.textContent=m[1];if(m[0]==='clear')o.className='ck-dclear';
  o.onclick=function(){menu.hidden=true;if(m[0]==='clear'){st.list=[];save();stop();select(-1)}else start(m[0])};menu.appendChild(o)});
 pen.onclick=function(e){e.stopPropagation();if(host.querySelector('.ck-dlayer')){stop();return}
  menu.hidden=!menu.hidden;var r=pen.getBoundingClientRect();menu.style.top=(r.bottom+4)+'px';menu.style.left=Math.max(6,Math.min(r.left,innerWidth-150))+'px'};
 /* close the tool list on a press anywhere else: capture phase, plus the page around the pop-up */
 if(drawInit.off)drawInit.off();
 var away=function(e){if(!e||!(menu.contains(e.target)||pen.contains(e.target)))menu.hidden=true},blur=function(){menu.hidden=true},docs=[document];
 try{if(parent!==window&&parent.document)docs.push(parent.document)}catch(e){}
 docs.forEach(function(d){d.addEventListener('pointerdown',away,true)});window.addEventListener('blur',blur);
 drawInit.off=function(){docs.forEach(function(d){d.removeEventListener('pointerdown',away,true)});window.removeEventListener('blur',blur)};
 /* tap a drawing to select it */
 function seg(p,a,z){var dx=z.x-a.x,dy=z.y-a.y,u=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p.x-a.x-u*dx,p.y-a.y-u*dy)}
 chart.subscribeClick(function(pr){if(!pr.point)return;var hit=-1;
  st.list.forEach(function(d,i){var a=xy(d.a),z=xy(d.b),p=pr.point;if(!a||!z)return;var c={x:z.x,y:a.y},e={x:a.x,y:z.y};
   var dist=/line/.test(d.k)?seg(p,a,z):Math.min(seg(p,a,c),seg(p,c,z),seg(p,z,e),seg(p,e,a));if(dist<12||(d.k==='rect'&&p.x>=Math.min(a.x,z.x)&&p.x<=Math.max(a.x,z.x)&&p.y>=Math.min(a.y,z.y)&&p.y<=Math.max(a.y,z.y)))hit=i});select(hit)});
/* edit the selected drawing: drag a dot to reshape it, drag the drawing to move it. Capture phase, so the chart does not pan instead */
 if(drawInit.unedit)drawInit.unedit();
 var drag=null;
 function local(e){var r=host.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
 function val(x,y){var i=ts.coordinateToLogical(x),p=series.coordinateToPrice(y);return i==null||p==null?null:{t:toTime(i),p:p}}
 function grab(p){var d=st.list[st.sel];if(!d||host.querySelector('.ck-dlayer')||p.x>ts.width()||p.y>host.clientHeight-ts.height()+axCut())return null;
  var a=xy(d.a),z=xy(d.b);if(!a||!z)return null;
  var hs=d.k==='rect'?[['a','a'],['b','b'],['a','b'],['b','a']]:[['a','a'],['b','b']],best=null,bd=18;
  hs.forEach(function(q){var n=Math.hypot(p.x-(q[0]==='a'?a:z).x,p.y-(q[1]==='a'?a:z).y);if(n<bd){bd=n;best=q}});
  if(best)return {d:d,h:best};
  var on=/line/.test(d.k)?seg(p,a,z)<14:p.x>=Math.min(a.x,z.x)-6&&p.x<=Math.max(a.x,z.x)+6&&p.y>=Math.min(a.y,z.y)-6&&p.y<=Math.max(a.y,z.y)+6;
  return on?{d:d,p:p,a:a,z:z}:null}
 function onDel(e){return e.target===del}
 function down(e){if(onDel(e)||e.button>0)return;var g=grab(local(e));if(!g)return;e.preventDefault();e.stopPropagation();drag=g;
  window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up)}
 function move(e){if(!drag)return;var p=local(e),d=drag.d;
  if(drag.h){var v=val(p.x,p.y);if(!v)return;d[drag.h[0]]={t:v.t,p:d[drag.h[0]].p};d[drag.h[1]]={t:d[drag.h[1]].t,p:v.p};if(d.k==='vline')d.a.t=d.b.t=v.t;if(d.k==='hline')d.a.p=d.b.p=v.p}
  else{var dx=p.x-drag.p.x,dy=p.y-drag.p.y,m=val(drag.a.x+dx,drag.a.y+dy),n=val(drag.z.x+dx,drag.z.y+dy);if(!m||!n)return;d.a=m;d.b=n}
  req()}
 function up(){if(drag)save();drag=null;window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up)}
 function block(e){if(onDel(e))return;var t=e.touches?e.touches[0]:e;if(drag||grab(local(t))){e.stopPropagation();if(e.cancelable)e.preventDefault()}}
 var ev=[['pointerdown',down],['mousedown',block],['touchstart',block]],opt={capture:true,passive:false};
 ev.forEach(function(v){host.addEventListener(v[0],v[1],opt)});
 drawInit.unedit=function(){up();ev.forEach(function(v){host.removeEventListener(v[0],v[1],opt)})};
 del.onclick=function(e){e.stopPropagation();if(st.sel>=0){st.list.splice(st.sel,1);save()}select(-1)};
}
/* price axis: wheel or one-finger swipe stretches / squeezes the price scale (down = squeeze, up = stretch) */
function axisZoom(el){el.style.touchAction='none';el.style.overscrollBehavior='contain';if(el.__az)return;el.__az=1;var y=null;
 function onAxis(p){if(!W||p.target.closest&&p.target.closest('button,[role=button]'))return false;var r=el.getBoundingClientRect();
  return p.clientX>=r.right-W.priceScale('right').width()&&p.clientX<=r.right&&p.clientY<r.bottom-W.timeScale().height()+axCut()}
 function scale(dy){var ps=W.priceScale('right'),v=ps.getVisibleRange();if(!v)return;
  var m=(v.from+v.to)/2,h=(v.to-v.from)/2*Math.exp(Math.max(-120,Math.min(120,dy))*.005);
  ps.setAutoScale(false);ps.setVisibleRange({from:m-h,to:m+h})}
 function eat(e){e.stopPropagation();if(e.cancelable)e.preventDefault()}
 var o={capture:true,passive:false};
 el.addEventListener('wheel',function(e){if(!onAxis(e))return;eat(e);scale(e.deltaY*(e.deltaMode?16:1))},o);
 el.addEventListener('touchstart',function(e){y=null;var t=e.touches[0];
  if(e.touches.length===1&&onAxis({target:e.target,clientX:t.clientX,clientY:t.clientY})){y=t.clientY;eat(e)}},o);
 el.addEventListener('touchmove',function(e){if(y===null)return;eat(e);var n=e.touches[0].clientY;scale(n-y);y=n},o);
 ['touchend','touchcancel'].forEach(function(k){el.addEventListener(k,function(e){if(y!==null){eat(e);y=null}},o)})}
function chart(s){if(W){try{W.remove()}catch(e){}W=null}var el=$('ck-chart');el.innerHTML='';
 if(typeof LightweightCharts==='undefined'){$('ck-note').textContent='Chart library failed to load';return}
 var cut=axCut();el.classList.toggle('ck-cut',!!cut);
 var L=LightweightCharts,lt=document.documentElement.getAttribute('data-theme')==='light',bg=lt?'#ffffff':'#0f0f0f',tx=lt?'#4b5563':'#a6a6a6',gr=lt?'rgba(0,0,0,.07)':'rgba(242,242,242,0.1)',bd=lt?'#d9dce1':'#26262a',lb=lt?'#4b5563':'#2a2a2a';
 W=L.createChart(el,{autoSize:!cut,width:el.clientWidth,height:el.clientHeight+cut,handleScroll:{mouseWheel:true,vertTouchDrag:true},handleScale:{mouseWheel:true},layout:{background:{type:'solid',color:bg},textColor:tx,attributionLogo:false,fontSize:PH.matches?9:12},grid:{vertLines:{color:gr},horzLines:{color:gr}},
  crosshair:{mode:L.CrosshairMode.Normal,vertLine:{style:L.LineStyle.Dashed,color:tx,labelBackgroundColor:lb},horzLine:{style:L.LineStyle.Dashed,color:tx,labelBackgroundColor:lb}},
  rightPriceScale:{borderColor:bd,scaleMargins:{top:.03,bottom:.19}},timeScale:{borderColor:bd,rightOffset:12,timeVisible:false}});
 if(el.__ro){el.__ro.disconnect();el.__ro=null}
 if(cut){var c=W;el.__ro=new ResizeObserver(function(){if(W===c&&el.clientWidth&&el.clientHeight)c.resize(el.clientWidth,el.clientHeight+cut)});el.__ro.observe(el)}
 axisZoom(el);buildTF();buildSet(el)}
/* grey blocks behind pre-market and after-hours candles (times are New York wall clock); same fill as the rectangle tool */
function shadeExt(chart,series,b){
 var mid=0,isExt=function(x){var m=(x.date+mid)%86400;return m<34200||m>=57600};
 function draw(target){if(!SHON)return;target.useMediaCoordinateSpace(function(o){var c=o.context,ts=chart.timeScale(),half=ts.options().barSpacing/2,from=null,to=null;
  c.fillStyle=document.documentElement.getAttribute('data-theme')==='light'?'rgba(0,0,0,.055)':'rgba(255,255,255,.055)';
  for(var i=0;i<=b.length;i++){var x=i<b.length&&isExt(b[i])?ts.timeToCoordinate(b[i].date):null;
   if(x!=null){if(from===null)from=x-half;to=x+half}else if(from!==null){c.fillRect(from,0,to-from,o.mediaSize.height);from=null}}})}
 var view={zOrder:function(){return 'bottom'},renderer:function(){return {draw:draw}}};
 series.attachPrimitive({attached:function(p){SHUP=p.requestUpdate},paneViews:function(){return [view]}})}
/* pocket pivot: close above prior close, and volume above every down day's volume in the prior 10 (green) or 5 (blue) days */
var PPV=false;try{PPV=localStorage.getItem('ckpckpvt')==='1'}catch(e){}
function ppColor(b,i){var x=b[i];if(i<11||!(x.close>b[i-1].close))return null;
 var top=function(n){var m=0;for(var j=i-n;j<i;j++)if(b[j].close<b[j-1].close)m=Math.max(m,+b[j].volume||0);return m};
 var a=top(10),f=top(5);return a&&+x.volume>a?'#00e676':f&&+x.volume>f?'#2962ff':null}
function plot(b){if(W&&W.__plotted)chart(cur);if(!W||typeof LightweightCharts==='undefined')return;W.__plotted=true;var L=LightweightCharts;
 var UP='#37a57a',DN=(getComputedStyle(document.documentElement).getPropertyValue('--red')||'').trim();DN='#c2303c';
 var intr=typeof b[0].date==='number';W.applyOptions({timeScale:{timeVisible:intr,secondsVisible:false}});
 var pop=document.documentElement.classList.contains('pop-embed'),CU=UP,CD=DN;
 var cs=curSty()==='bars'?W.addSeries(L.BarSeries,{upColor:'#089981',downColor:'#f23645',thinBars:false}):W.addSeries(L.CandlestickSeries,{upColor:'#089981',downColor:'#f23645',borderVisible:false,wickUpColor:'#089981',wickDownColor:'#f23645'});
 cs.setData(b.map(function(x){return {time:x.date,open:x.open,high:x.high,low:x.low,close:x.close}}));
 if(intr)shadeExt(W,cs,b);
 drawInit(W,cs,b,cur,$('ck-chart'));
 W.__cs=cs;W.__tf=TF;W.__sym=cur;
 var oh=$('ck-ohlc');if(!oh){oh=document.createElement('div');oh.id='ck-ohlc';oh.className='ck-ohlc';$('ck-chart').appendChild(oh)}
 var ix={};b.forEach(function(x,i){ix[x.date]=i});var f2=function(v){return v==null?'\u2014':v.toFixed(2)};
 function showO(t){var i=t!=null&&ix[t]!=null?ix[t]:b.length-1,x=b[i],pv=i>0?b[i-1]:null;if(!x){oh.innerHTML='';return}
  var c=x.close>=x.open?'pos':'neg',ch=pv?x.close-pv.close:null,cp=pv?ch/pv.close*100:null;
  oh.innerHTML='<span>O</span><b class="'+c+'">'+f2(x.open)+'</b><span>H</span><b class="'+c+'">'+f2(x.high)+'</b><span>L</span><b class="'+c+'">'+f2(x.low)+'</b><span>C</span><b class="'+c+'">'+f2(x.close)+'</b>'+(ch==null?'':'<b class="'+c+'">'+(ch>0?'+':'\u2212')+Math.abs(ch).toFixed(2)+' ('+(cp>0?'+':'\u2212')+Math.abs(cp).toFixed(2)+'%)</b>')}
 if(W.__och){try{W.unsubscribeCrosshairMove(W.__och)}catch(e){}}
 var hv=null;W.__och=function(pr){hv=pr&&pr.time!=null?pr.time:null;showO(hv)};W.__show=function(){showO(hv)};W.subscribeCrosshairMove(W.__och);showO(null);
 var vs=W.addSeries(L.HistogramSeries,{priceScaleId:'vol',priceFormat:{type:'volume'},lastValueVisible:false,priceLineVisible:false});
 W.priceScale('vol').applyOptions({scaleMargins:{top:.82,bottom:0}});
 var vb;var setVol=function(){vb=b.filter(function(x){return x.volume!=null&&+x.volume>0});
 vs.setData(vb.map(function(x){return {time:x.date,value:+x.volume,color:(TF==='1d'&&PPV&&ppColor(b,ix[x.date]))||(x.close>=x.open?'#089981':'#f23645')}}))};setVol();
 W.__va=null;if((pop||PH.matches||TB.matches||matchMedia('(min-width:1101px) and (hover:hover) and (pointer:fine)').matches)&&TF==='1d'){var vl=W.addSeries(L.LineSeries,{priceScaleId:'vol',color:'#ff9800',lineWidth:.5,priceFormat:{type:'volume'},lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false});
  W.__va=function(){var va=[],sm=0;vb.forEach(function(x,i){sm+=+x.volume;if(i>=VN)sm-=+vb[i-VN].volume;if(i>=VN-1)va.push({time:x.date,value:sm/VN})});vl.setData(va)};W.__va()}
 W.__vol=function(){setVol();if(W.__va)W.__va();W.__show()};
 MB=b;mkMA();
 rsPane(b,vs,typeof vl!=='undefined'?vl:null);
 applyExt();
 var n=b.length;W.timeScale().setVisibleLogicalRange({from:Math.max(0,n-(intr?130:170)),to:n+12});
 var rc=document.createElement('button');rc.type='button';rc.className='ck-rc';rc.title='Recenter chart';rc.setAttribute('aria-label','Recenter chart');
 rc.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M6 2v4.6h4.6"/></svg>';
 var wr=W,ho=$('ck-chart'),old=ho.querySelector('.ck-rc');if(old)old.remove();ho.appendChild(rc);
 rc.style.bottom=((W.timeScale().height()||26)-axCut()+32)+'px';
 rc.onclick=function(){if(W!==wr)return;W.priceScale('right').applyOptions({autoScale:true});headroom();W.timeScale().setVisibleLogicalRange({from:Math.max(0,n-(intr?130:170)),to:n+12});requestAnimationFrame(function(){requestAnimationFrame(function(){if(W===wr)W.priceScale('right').applyOptions({autoScale:false})})})};
 var headroom=function(){var box=ho.getBoundingClientRect(),low=30;['ck-ohlc','ck-vals'].forEach(function(id){var e=$(id);if(e&&e.offsetHeight){var y=e.getBoundingClientRect().bottom-box.top;if(y<box.height*.3)low=Math.max(low,y)}});
  var ph=ho.clientHeight-(wr.timeScale().height()||26);if(ph>0)wr.priceScale('right').applyOptions({scaleMargins:{top:Math.min(.25,(Math.max(low,38)+8)/ph),bottom:window.__pb||.19}})};
 try{headroom()}catch(e){}
 var w0=W;requestAnimationFrame(function(){requestAnimationFrame(function(){if(W===w0){try{headroom();W.priceScale('right').applyOptions({autoScale:false})}catch(e){}}})})}
/* RS vs SPY strip: Vol | RS | Both */
var PANE='vol';try{PANE=sessionStorage.getItem('ckpane')||'vol'}catch(e){}
var RSC={};
function rsLong(s){var c=RSC[s];if(c&&Date.now()-c.t<6e5)return c.p;
 var p=fetch(APPS+'?symbol='+encodeURIComponent(s)+'&days=800',{cache:'no-store',signal:AbortSignal.timeout(15000)}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(function(d){if(!d.bars||!d.bars.length)throw new Error('no bars');return d.bars});
 RSC[s]={t:Date.now(),p:p};p.catch(function(){delete RSC[s]});return p}
function rsData(b,sym,tf){
 if(tf==='1d'||tf==='1w')return Promise.all([rsLong(sym),rsLong('SPY')]).then(function(a){
  var m={};a[0].concat(DAILY).forEach(function(x){m[x.date]=x});
  var st=Object.keys(m).sort().map(function(k){return m[k]});
  return tf==='1w'?[weekly(st),weekly(a[1])]:[st,a[1]]});
 var iv=IVMAP[tf];return barsIV('SPY',iv[0],iv[1]).then(function(x){return [b,tf==='4h'?agg4h(x):x]})}
function rsCalc(st,spy,tf){var m={},o=[];spy.forEach(function(x){m[x.date]=x.close});
 st.forEach(function(x){if(m[x.date])o.push({time:x.date,value:x.close/m[x.date]*100,high:x.high})});
 var e=o.length?o[0].value:0,W1=tf==='1w',N=W1?[52,26,13]:tf==='1d'?[252,126,63]:[];
 o.forEach(function(x,i){var av;if(W1){var q=o.slice(Math.max(0,i-9),i+1);av=q.reduce(function(t,v){return t+v.value},0)/q.length}else{e+=(x.value-e)*2/22;av=e}
  x.up=x.value>=av;x.mk=null;
  N.some(function(n,k){if(i<n)return false;var r=-Infinity,h=-Infinity;for(var j=i-n;j<i;j++){r=Math.max(r,o[j].value);h=Math.max(h,o[j].high)}
   if(x.value<=r)return false;x.mk={k:k,c:x.high>h?'#0e93a8':'#9c36b5'};return true})});
 return o}
function rsMarks(chart,series,pts){var view={renderer:function(){return {draw:function(tg){tg.useMediaCoordinateSpace(function(s){var c=s.context,ts=chart.timeScale();c.save();c.lineWidth=2;
 pts.forEach(function(p){if(!p.mk)return;var x=ts.timeToCoordinate(p.time),y=series.priceToCoordinate(p.value);if(x==null||y==null)return;c.fillStyle=c.strokeStyle=p.mk.c;c.beginPath();
  if(p.mk.k===0){c.arc(x,y,3,0,7);c.fill()}else{c.moveTo(x-4,y);c.lineTo(x+4,y);if(p.mk.k===1){c.moveTo(x,y-4);c.lineTo(x,y+4)}c.stroke()}});c.restore()})}}}};
 series.attachPrimitive({paneViews:function(){return [view]}})}
function rsPane(b,vs,vl){var wr=W,sym=cur,tf=TF,ho=$('ck-chart'),ser=null,run=0;
 var old=ho.querySelector('.ck-rssw');if(old)old.remove();
 var el=document.createElement('div');el.className='ck-rssw';el.style.cssText='position:absolute;left:6px;bottom:calc(26px + (100% - 26px) * .25);z-index:6;display:flex;gap:4px;align-items:center;font:11px Inter,sans-serif;color:var(--muted)';
 var btn=[['vol','Vol'],['rs','RS'],['both','Both']].map(function(m){var x=document.createElement('button');x.type='button';x.textContent=m[1];x.onpointerdown=function(e){e.stopPropagation()};
  x.onclick=function(e){e.stopPropagation();PANE=m[0];try{sessionStorage.setItem('ckpane',PANE)}catch(_){}show()};x.m=m[0];el.appendChild(x);return x});
 var lab=document.createElement('span');el.appendChild(lab);ho.appendChild(el);
 function show(){if(W!==wr)return;var id=++run,vol=PANE==='vol'||PANE==='both',rs=PANE==='rs'||PANE==='both';
  btn.forEach(function(x){var on=x.m===PANE;x.setAttribute('aria-pressed',on);x.style.cssText='padding:2px 8px;border-radius:4px;cursor:pointer;border:1px solid var(--border);background:'+(on?'#5478e4':'var(--panel)')+';color:'+(on?'#fff':'var(--text)')});
  vs.applyOptions({visible:vol,color:'#089981'});if(vl)vl.applyOptions({visible:vol});
  window.__pb=.27;W.priceScale('right').applyOptions({scaleMargins:{top:W.priceScale('right').options().scaleMargins.top,bottom:window.__pb}});
  W.priceScale('vol').applyOptions({scaleMargins:{top:.77,bottom:0}});
  if(ser){W.removeSeries(ser);ser=null}lab.textContent='';
  if(!rs)return;
  if(sym==='SPY'){lab.textContent='RS vs SPY is flat for SPY';return}
  lab.textContent='Loading RS\u2026';
  rsData(b,sym,tf).then(function(a){if(W!==wr||id!==run)return;
   var all=rsCalc(a[0],a[1],tf),have={};b.forEach(function(x){have[x.date]=1});
   var pts=all.filter(function(p){return have[p.time]});if(!pts.length){lab.textContent='No matching SPY data';return}
   ser=W.addSeries(LightweightCharts.LineSeries,{priceScaleId:'rs',lineWidth:2,lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false});
   W.priceScale('rs').applyOptions({scaleMargins:{top:.77,bottom:.02}});
   ser.setData(pts.map(function(p,i){return {time:p.time,value:p.value,color:(pts[i+1]||p).up?'#5478e4':'#c92a4b'}}));
   rsMarks(W,ser,pts);
   var need=tf==='1w'?53:tf==='1d'?253:0;
   lab.textContent='RS vs SPY '+pts[pts.length-1].value.toFixed(2)+(all.length<need?' \u00b7 short history':'');
  }).catch(function(e){if(W===wr&&id===run)lab.textContent='RS unavailable: '+e.message})} /* hooks for the Vol / RS buttons in the drawing toolbar */
 window.__ind={
  on:function(k){return PANE===k||PANE==='both'},
  axis:function(){return (wr.timeScale().height()||26)-axCut()},
  toggle:function(k){var v=this.on('vol'),r=this.on('rs');if(k==='vol')v=!v;else r=!r;PANE=v&&r?'both':v?'vol':r?'rs':'none';try{sessionStorage.setItem('ckpane',PANE)}catch(_){}show()}};
 show()}
var FMP_KEY='';/* optional: paste a free key from financialmodelingprep.com to fill sector/industry when your Apps Script doesn't return them */
var PROF={};
function pickProf(d){var g=function(){for(var i=0;i<arguments.length;i++){var v=d[arguments[i]];if(v!=null&&v!=='')return v}return null};
 return {sector:g('sector'),industry:g('industry'),exchange:g('exchange','exchangeName'),country:g('country'),mcap:g('marketCap','mcap','market_cap'),shares:g('sharesOutstanding','shares','shares_outstanding'),desc:g('description','desc','summary')}}
var SDB=null;
function loadDB(){if(SDB)return SDB;var get=function(u){return fetch(u).then(function(r){return r.ok?r.json():[]}).catch(function(){return []})};
 SDB=Promise.all([get('data/us-stocks.json'),get('data/us-etfs.json')]).then(function(a){var m={};
  if(Array.isArray(a[1]))a[1].forEach(function(x){if(x&&x.s)m[x.s]={etf:1,sector:x.sec||x.sector||x.cat||x.category||null,industry:x.ind||x.industry||null}});
  if(Array.isArray(a[0]))a[0].forEach(function(x){if(x&&x.s)m[x.s]={sector:x.sec||x.sector||null,industry:x.ind||x.industry||null}});return m});return SDB}
function fmpProf(s,p){if(!FMP_KEY)return Promise.resolve(p);
 return fetch('https://financialmodelingprep.com/stable/profile?symbol='+encodeURIComponent(s)+'&apikey='+FMP_KEY).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(a){var r=a&&a[0];if(!r)return p;
  var q={sector:r.sector||null,industry:r.industry||null,exchange:r.exchange||null,country:r.country||null,mcap:r.marketCap||null,shares:(r.marketCap&&r.price)?r.marketCap/r.price:null,desc:r.description||null};
  PROF[s]=q;try{localStorage.setItem('ckpf_'+s,JSON.stringify({t:Date.now(),p:q}))}catch(e){}return q}).catch(function(){return p})}
function prof(s,d){var p=pickProf(d||{});if(p.sector||p.industry)return Promise.resolve(p);if(PROF[s])return Promise.resolve(PROF[s]);
 return loadDB().then(function(db){var r=db[s];if(r&&(r.sector||r.industry||r.etf)){var q=pickProf(d||{});q.sector=r.sector;q.industry=r.industry;q.type=r.etf?'ETF':null;return q}
  try{var c=JSON.parse(localStorage.getItem('ckpf_'+s));if(c&&Date.now()-c.t<864e5){PROF[s]=c.p;return c.p}}catch(e){}
  return fmpProf(s,p)})}
function bigN(n){n=+n;if(!isFinite(n)||n<=0)return null;var u=[[1e12,'T'],[1e9,'B'],[1e6,'M']];for(var i=0;i<u.length;i++)if(n>=u[i][0])return (n/u[i][0]).toFixed(2)+u[i][1];return n.toLocaleString()}
function profPanel(p){var h='',r=[['Type',p.type],['Sector',p.sector],['Industry',p.industry],['Exchange',p.exchange],['Country',p.country],['Mkt Cap',bigN(p.mcap)],['Shares',bigN(p.shares)]];h=sec('Profile')+r.map(function(x){var q=row(x[0],!x[1]?null:String(x[1]).replace(/&/g,'&amp;').replace(/</g,'&lt;'));return (x[0]==='Sector'||x[0]==='Industry')?q.replace('class="ck-r"','class="ck-r ck-plain"'):q}).join('');$('ck-prof').innerHTML=h}
function setLogo(s){var el=$('ck-logo');el.className='ck-logo';el.textContent=s.charAt(0);var im=new Image();im.alt='';
 im.onload=function(){if(cur!==s)return;el.textContent='';el.classList.add('has');el.appendChild(im)};im.onerror=function(){};
 im.src='https://logoapi.sh/ticker/'+encodeURIComponent(s)+'.svg?shape=square'}
function capLbl(n){n=+n;if(!isFinite(n)||n<=0)return null;return n<5e7?'Nano':n<3e8?'Micro':n<2e9?'Small':n<1e10?'Mid':n<2e11?'Large':'Mega'}
function info(s,d){prof(s,d).then(function(p){return p?withDesc(s,p):p}).then(function(p){if(cur!==s||!p)return;ABOUT={s:s,p:p};profPanel(p);if(!$('ck-nm').textContent)$('ck-nm').textContent=nameFor(s,p.name);var ch=$('ck-chips');ch.textContent='';
 [p.type,p.sector,p.industry,p.country,capLbl(p.mcap),p.exchange].forEach(function(t){if(!t)return;var c=document.createElement('span');c.className='ck-chip';c.textContent=t;ch.appendChild(c);if(t===p.industry){c.classList.add('ck-ind');c.title=t;var x=document.createElement('canvas').getContext('2d'),f=getComputedStyle(c);x.font=f.fontWeight+' '+f.fontSize+' '+f.fontFamily;c.style.maxWidth=Math.ceil(x.measureText('Biotechnology: Biological Products').width)+15+'px'}});
})}
function go(s){s=(s||tk.textContent).trim().toUpperCase().replace(/^\$/,'')||'QQQ';cur=s;tk.textContent=s;setLogo(s);$('ck-ttltk').textContent=s;$('ck-nm').textContent=nameFor(s);profPanel({});$('ck-chips').textContent='';
 chart(s);starSync();wlClose();if(window.liveResub)window.liveResub();$('ck-asof').textContent='Loading\u2026';$('ck-note').textContent='';
 bars(s).then(function(d){if(cur!==s)return;fill(d);LD=d;LS=s;DAILY=d.bars;drawTF();info(s,d)}).catch(function(e){if(cur!==s)return;empty('Stats unavailable');$('ck-note').textContent='Stats unavailable for '+s+' ('+e.message+')'})}
/* ---- live data for the Chart tab: same stream as the Home heat map ---- */
var LD=null,LS='',lastTick=0,QP='https://marketvibe-quotes.claudevibin.workers.dev/';
var DF=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
function today(){return DF.format(new Date())}
window.regularNow=function(){return regularNow()};
function ahPhase(){var p={};NYF.formatToParts(new Date()).forEach(function(x){p[x.type]=+x.value});var d=new Date(Date.UTC(p.year,p.month-1,p.day)).getUTCDay(),m=(p.hour%24)*60+p.minute;return d>0&&d<6&&m>=240&&m<570?'Pre-Mkt':'After Hr'}
setInterval(function(){var a=document.querySelector('#ck-ahsub .ah-p'),b=document.querySelector('#ck-ahsub .ah-d'),ph=ahPhase();if(a&&a.textContent!==ph){a.textContent=ph;b.textContent=ph==='Pre-Mkt'?'Pre-market':'Aftermarket'}},30000);
/* value line, volume boxes, phone ATR drop-down */
var VCMQ='(pointer:coarse),(max-width:700px)',VC0=matchMedia(VCMQ).matches;try{var vs0=localStorage.getItem('ckvc2');if(vs0!=null)VC0=vs0==='1'}catch(e){}
var VN=50;try{VN=+localStorage.getItem('ckvn')||50}catch(e){}
function mean(a){return a.reduce(function(s,v){return s+v},0)/a.length}
function sh(v){if(v==null||!isFinite(v))return '\u2014';var u=v>=1e9?[1e9,'B']:v>=1e6?[1e6,'M']:v>=1e3?[1e3,'K']:[1,''];return (v/u[0]).toFixed(u[0]>1?1:0)+u[1]}
function stats(){var el=$('ck-chart'),d=DAILY;if(!el||!d||!W||!W.__cs||W.__sym!==cur)return;
 var mk=function(id){var x=$(id);if(!x){x=document.createElement('div');x.id=id;el.appendChild(x)}return x},n=d.length,l=d[n-1];
 var tr=function(i){var x=d[i],p=i?d[i-1].close:x.open;return Math.max(x.high,p)-Math.min(x.low,p)};
 var atr=n>15?mean(d.slice(n-15,n-1).map(function(x,k){return tr(n-15+k)})):null;
 var sma=n>=50?mean(d.slice(-50).map(function(x){return x.close})):null;
 var f=function(k,v,suf,dp,c){return '<span>'+k+' <b class="'+(c||'')+'">'+(v==null?'\u2014':v.toFixed(dp)+suf)+'</b></span>'};
 var x=atr&&sma!=null?(l.close-sma)/atr:null,lod=atr?(l.close-l.low)/atr*100:null,rg=atr?tr(n-1)/atr*100:null;
 var html=f('ATR',atr?atr/l.close*100:null,'%',1)+f('ATRx',x,'',1,x==null?'':x<0?'g':x<4?'u':x<7?'a':'d')+f('LoD',lod,'%',0,lod==null?'':lod<=60?'u':lod<=100?'a':'d')+f('Range',rg,'%',0,rg==null?'':rg<70?'u':rg<=100?'a':'d');
 var set=function(e,s){if(e.innerHTML!==s)e.innerHTML=s};
 set(mk('ck-vals'),html);var dd=$('ck-atrdd');if(dd)set(dd,html);
 /* the live price can add today's candle before its volume arrives: keep showing the last known volume, marked Prev */
 var vi=n-1;if(!(+l.volume>0)&&n>1&&+d[n-2].volume>0)vi=n-2;
 var past=d.slice(0,vi).filter(function(y){return +y.volume>0}),v=+d[vi].volume>0?+d[vi].volume:null,pv=vi<n-1?'Prev ':'';
 var avg=function(k,fn){return past.length>=k?mean(past.slice(-k).map(fn)):null},vol=function(y){return +y.volume};
 var av=avg(VN,vol),a20=avg(20,vol),dv=avg(VN,function(y){return y.volume*y.close}),up=0,dn=0;
 for(var i=Math.max(1,n-50);i<n;i++){var q=+d[i].volume||0;if(d[i].close>d[i-1].close)up+=q;else if(d[i].close<d[i-1].close)dn+=q}
 var pc=v&&av?(v/av-1)*100:null,box=mk('ck-vbox');
 set(box,[pv+'Vol: '+sh(v)+(pc==null?'':', '+(pc>0?'+':'')+pc.toFixed(0)+'%'),'Avg Vol('+VN+'): '+sh(av),'Avg $Vol: '+(dv?'$'+sh(dv):'\u2014'),pv+'RVol(20): '+(v&&a20?(v/a20*100).toFixed(0)+'%':'\u2014'),'U/D: '+(dn?(up/dn).toFixed(2):'\u2014')].map(function(t){return '<span>'+t+'</span>'}).join('')+'<span class="vt" role="button" tabindex="0">'+(VC0?'Vol \u25b8':'\u25c2')+'</span>');box.classList.toggle('shut',VC0);if(!box.onclick){box.onclick=function(e){if(!e.target.classList.contains('vt')&&(VC0||!matchMedia(VCMQ).matches))return;e.stopPropagation();VC0=!VC0;try{localStorage.setItem('ckvc2',VC0?'1':'0')}catch(x){}stats()};box.onkeydown=function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();e.target.click()}}}
 var ab=$('ck-atrbtn'),k=[x==null?'':x<0?'g':x<4?'u':x<7?'a':'d',lod==null?'':lod<=60?'u':lod<=100?'a':'d',rg==null?'':rg<70?'u':rg<=100?'a':'d'],dot=k.indexOf('d')>=0?'d':k.indexOf('')>=0?'g':k.every(function(q){return q==='u'})?'u':'a';if(ab)set(ab,'<i class="'+dot+'"></i>ATR \u25b4');
 var cx=$('ck-cx'),emb=document.documentElement.classList.contains('pop-embed');var dk=matchMedia('(min-width:1101px) and (hover:hover) and (pointer:fine)').matches;if(emb||PH.matches||TB.matches||dk){if(!cx){cx=mk('ck-cx');cx.textContent='\u00d7';cx.setAttribute('role','button');cx.setAttribute('aria-label','Close chart');cx.onclick=function(e){e.stopPropagation();var t=null;try{t=parent.document.getElementById('hm-chart-x')}catch(_){}if(!emb){showPage(window.__ckFrom||'home');return}if(t)t.click();else window.close()}}var pw=W.priceScale('right').width()||50,th=(W.timeScale().height()||26)-axCut(),nav=!emb&&(PH.matches||TB.matches||dk)&&!(el.parentNode.classList.contains('ks-on')&&(PH.matches||TP.matches)),navL=!emb&&(PH.matches||TB.matches||dk),half=nav&&!dk?pw/2:pw;cx.style.display=dk&&!emb?'none':'';
  cx.style.width=half+'px';cx.style.height=th+'px';cx.style.right=(nav?half:0)+'px';
  [['ck-pv','<',-1,'Previous ticker'],['ck-nx','>',1,'Next ticker']].forEach(function(a){var q=$(a[0]);if(!(a[2]<0?navL:nav)){if(q)q.remove();return}
   if(!q){q=mk(a[0]);q.className='ck-nav';q.textContent=a[1];q.setAttribute('role','button');q.setAttribute('aria-label',a[3]);q.onclick=function(e){e.stopPropagation();if(window.ksStep)window.ksStep(a[2])}}
   q.style.width=(a[2]<0?34:half)+'px';q.style.height=th+'px'})}
 else['ck-cx','ck-pv','ck-nx'].forEach(function(i){var q=$(i);if(q)q.remove()});
 var top=Math.round((el.clientHeight-(W.timeScale().height()||26)+axCut())*.82-box.offsetHeight)+'px';if(box.style.top!==top)box.style.top=top;
}
window.ksStats=stats;
setInterval(function(){if(!document.hidden)stats()},1000);
(function(){var pop=$('ck-pop');if(!pop)return;var b=document.createElement('button'),dd=document.createElement('div');b.type='button';b.id='ck-atrbtn';b.textContent='ATR \u25b4';b.setAttribute('aria-expanded','false');dd.id='ck-atrdd';dd.hidden=true;pop.before(b,dd);
 var shut=function(){dd.hidden=true;b.setAttribute('aria-expanded','false')};
 b.onclick=function(e){e.stopPropagation();stats();dd.hidden=!dd.hidden;b.setAttribute('aria-expanded',String(!dd.hidden));place()};
 var place=function(){var c=$('ck-chart'),o=$('ck-ohlc');if(!PH.matches||!c||!o)return;if(dd.parentNode!==c)c.appendChild(dd);dd.style.top=(o.offsetTop+o.offsetHeight+1)+'px'};setInterval(place,500)})();
function paintAH(p,pc,ph){
 var ac=p*pc/(100+pc);
 EXTQ={s:cur,p:p,lab:ph==='pre'?'Pre':'AH'};applyExt();
 $('ck-ahpx').textContent=p.toFixed(2);
 $('ck-ahsub').innerHTML='<span class="ah-d">'+(ahPhase()==='Pre-Mkt'?'Pre-market':'Aftermarket')+'</span><span class="ah-p">'+ahPhase()+'</span><span class="ph-x"> \u00b7 live</span>';
 var e=$('ck-ahchg');e.textContent=(ac>0?'+':'')+ac.toFixed(2)+' ('+Math.abs(pc).toFixed(2)+'%)';e.className=cls(pc)}
function liveBar(p){
 var b=LD.bars,l=b[b.length-1],t=today();
 if(l.date<t){l={date:t,open:p,high:p,low:p,close:p,volume:null};b.push(l)}
 else{l.close=p;l.high=Math.max(l.high,p);l.low=Math.min(l.low,p)}
 return l}
var IB=null,IBK='',STEP={'5m':300,'15m':900,'30m':1800,'1h':3600,'4h':14400};
function liveIntra(p){ // move the last intraday candle, or open the next one
 var tf=W.__tf,st=STEP[tf];if(!st||!IB||IBK!==cur+'|'+tf||!IB.length)return;
 var n=nyShift(Math.floor(Date.now()/1000)),x=IB[IB.length-1],day=Math.floor(n/86400)*86400,t;
 if(n<x.date)return;
 if(x.date>=day)t=x.date+Math.floor((n-x.date)/st)*st;
 else{var a=n>=day+34200?day+34200:day;t=a+Math.floor((n-a)/st)*st}
 if(t>x.date){x={date:t,open:p,high:p,low:p,close:p,volume:null};IB.push(x)}
 else{x.close=p;x.high=Math.max(x.high,p);x.low=Math.min(x.low,p)}
 liveDraw(IB)}
function liveDraw(src){
 var x=src[src.length-1];
 W.__cs.update({time:x.date,open:x.open,high:x.high,low:x.low,close:x.close});
 MAS.forEach(function(m,i){var d=maSeries(src,m),q=d[d.length-1];if(q&&MSER[i]){MSER[i].s.update(q);MSER[i].last=q.value;applyMA(i)}});
 if(W.__show)W.__show()}
/* regular session = weekdays 9:30-16:00 ET (1:00 PM on early-close days) */
function regularNow(){var p={};NYF.formatToParts(new Date()).forEach(function(x){p[x.type]=+x.value});
 var wd=new Date(Date.UTC(p.year,p.month-1,p.day)).getUTCDay(),m=p.hour*60+p.minute;
 var early=['2026-12-24','2027-11-26'].indexOf(today())>=0;
 return wd>0&&wd<6&&m>=570&&m<(early?780:960)}
function redraw(){
 var l=LD.bars[LD.bars.length-1];
 fill(LD);$('ck-sub').textContent=regularNow()?'Live':'Close';
 if(!W||!W.__cs||W.__sym!==cur)return;
 applyExt();
 if(W.__tf==='1d')liveDraw(LD.bars);else if(W.__tf==='1w')liveDraw(weekly(LD.bars));else liveIntra(l.close)}
function liveTick(s,u,ph){
 if(s!==cur||LS!==s||!LD||!(u.p>0))return;
 if(ph){ // pre / after hours: move against the last regular close
  var l=LD.bars[LD.bars.length-1];
  if((ph==='post')!==(l.date===today()))return;
  paintAH(u.p,(u.p/l.close-1)*100,ph);
  if(W&&W.__cs&&W.__sym===cur&&STEP[W.__tf])liveIntra(u.p);return}
 if(Date.now()-lastTick<1000)return;lastTick=Date.now();
 liveBar(u.p);redraw()}
window.CK_LIVE={symbol:function(){return pg.hidden?null:(cur||null)},tick:liveTick};
// backup quote every 10s (same proxy the watchlists use), in case the stream is quiet
setInterval(function(){
 var s=cur;if(pg.hidden||document.hidden||LS!==s||Date.now()-lastTick<15000)return;
 var y=(typeof QMAP!=='undefined'&&QMAP[s])||s.replace(/\./g,'-');
 fetch(QP+'?symbols='+encodeURIComponent(y),{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).then(function(j){
  var q=j&&j.quotes&&j.quotes[y];if(!q||!(q.price>0)||s!==cur||LS!==s)return;
  var st=q.marketState||'';
  if(st==='REGULAR'){liveBar(q.price);redraw()}
  else if(st==='PRE'&&isFinite(q.preMarketPct)&&q.preMarketPct!=null)paintAH(q.preMarketPrice||LD.bars[LD.bars.length-1].close*(1+q.preMarketPct/100),q.preMarketPct,'pre');
  else if(q.postMarketPct!=null&&isFinite(q.postMarketPct))paintAH(q.postMarketPrice||q.price*(1+q.postMarketPct/100),q.postMarketPct,'post');
 }).catch(function(){})},10000);
// every 60s take the true open / high / low / volume of today's bar
setInterval(function(){
 var s=cur;if(pg.hidden||document.hidden||LS!==s)return;
 bars(s).then(function(d){
  if(s!==cur||LS!==s)return;var n=d.bars[d.bars.length-1],l=LD.bars[LD.bars.length-1];
  if(n.date!==today()||n.date<l.date)return;
  if(n.date>l.date)LD.bars.push(n);else{l.open=n.open;l.high=Math.max(n.high,l.high);l.low=Math.min(n.low,l.low);if(+n.volume>0)l.volume=n.volume}
  redraw()}).catch(function(){})},60000);
function show(){if(!started){started=true;go(cur||tk.textContent.trim().toUpperCase()||'QQQ')}}
tk.addEventListener('input',function(){var u=tk.textContent.toUpperCase();if(tk.textContent!==u){tk.textContent=u;var r=document.createRange(),sl=window.getSelection();r.selectNodeContents(tk);r.collapse(false);sl.removeAllRanges();sl.addRange(r)}});
tk.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();tk.blur()}});
tk.addEventListener('blur',function(){var v=tk.textContent.trim().toUpperCase()||'AAPL';if(v!==cur)go(v)});
$('ck-pop').onclick=function(){if(window.chartPop)window.chartPop.win(cur||'QQQ')};

var ABOUT={s:null,p:null};
function esc(t){return String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function tabOn(w){var a=$('ck-tab-ov'),b=$('ck-tab-about');if(a)a.classList.toggle('on',w!=='about');if(b)b.classList.toggle('on',w==='about')}
function closeAbout(){var ov=$('ck-about-ov');if(ov)ov.style.display='none';tabOn('ov')}
function drawAbout(s,p){var nm=nameFor(s,$('ck-nm').textContent),cl=capLbl(p&&p.mcap),
 rows=[['Company',nm],['Ticker',s],['Type',p&&p.type],['Sector',p&&p.sector],['Industry',p&&p.industry],['Exchange',p&&p.exchange],['Country',p&&p.country],['Market Cap',p&&bigN(p.mcap)],['Cap Size',cl?cl+' cap':null],['Shares Out',p&&bigN(p.shares)],['AUM',p&&bigN(p.aum)],['Business',p&&p.desc]].filter(function(x){return x[1]});
 var h='<table class="vw-holdtbl ck-abtbl"><tbody>'+rows.map(function(x){return '<tr><td>'+x[0]+'</td><td>'+esc(x[1])+'</td></tr>'}).join('');
 if(!(p&&p.desc))h+='<tr><td>Business</td><td>No company description available yet.</td></tr>';
 $('ck-about-body').innerHTML=h+'</tbody></table>'}
function openAbout(){var s=cur||'QQQ';$('ck-about-title').textContent=s+' \u2014 About';$('ck-about-body').innerHTML='<div class="vw-holdmsg">Loading\u2026</div>';$('ck-about-ov').style.display='flex';tabOn('about');
 (ABOUT.s===s&&ABOUT.p?Promise.resolve(ABOUT.p):prof(s,{})).then(function(p){return withDesc(s,p)}).then(function(p){if(cur!==s)return;drawAbout(s,p||{})}).catch(function(){if(cur===s)drawAbout(s,{})})}
$('ck-tab-about').onclick=openAbout;$('ck-tab-ov').onclick=closeAbout;$('ck-about-x').onclick=closeAbout;
$('ck-about-ov').addEventListener('click',function(e){if(e.target===this)closeAbout()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&$('ck-about-ov').style.display==='flex')closeAbout()});
function wlKeys(){return wOrdKeys().filter(function(k){return k!=='Earnings'&&!HITL[k]})}
function wlName(k){return (window.WN&&WN[k])||k}
function wlHas(k,t){return wdata[k].some(function(r){return r&&r[0]===t})}
var STAR=$('ck-star'),WLM=$('ck-wlm');
function starSync(){var t=cur,on=false;try{on=!!t&&wlKeys().some(function(k){return wlHas(k,t)})}catch(e){}STAR.classList.toggle('has',on)}
function wlClose(){if(WLM.hidden)return;WLM.hidden=true;STAR.setAttribute('aria-expanded','false')}
function wlDraw(err){var t=cur||'AAPL';
 WLM.innerHTML='<div class="ck-wlh">Add '+esc(t)+' to</div>'+wlKeys().map(function(k,i){var on=wlHas(k,t);return '<button type="button" class="ck-wli'+(on?' sel':'')+'"data-i="'+i+'" role="menuitemcheckbox" aria-checked="'+on+'"><i class="ck-wlb"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.3l2.4 2.4 4.6-5"/></svg></i><span>'+esc(wlName(k))+'</span></button>'}).join('')+(err?'<div class="ck-wle">'+esc(err)+'</div>':'')}
STAR.onclick=function(e){e.stopPropagation();if(!WLM.hidden){wlClose();return}wlDraw();WLM.hidden=false;STAR.setAttribute('aria-expanded','true')};
WLM.addEventListener('click',function(e){e.stopPropagation();var b=e.target.closest('.ck-wli');if(!b)return;var k=wlKeys()[+b.getAttribute('data-i')],t=cur||'AAPL',err='';if(!k)return;
 try{if(wlHas(k,t)){var L=wdata[k],i=L.findIndex(function(r){return r&&r[0]===t});if(i>=0)L.splice(i,1);wSave(k)}
  else if(wAdd(t,true,k)){wSave(k)}else err='Could not add '+t;
  if(typeof wact!=='undefined'&&wact===k)wrender()}catch(x){err='Could not update that list'}
 wlDraw(err);starSync()});
document.addEventListener('click',wlClose);
document.addEventListener('keydown',function(e){if(e.key==='Escape')wlClose()});
(function(){function out(e){var t=e.target;if(!(t&&t.closest&&t.closest('#ck-starw')))wlClose()}
 document.addEventListener('pointerdown',out,true);
 if(window.parent!==window)try{var pd=window.parent.document;pd.addEventListener('pointerdown',out,true);window.addEventListener('pagehide',function(){pd.removeEventListener('pointerdown',out,true)})}catch(e){}})();
['gsearch','hgsearch'].forEach(function(id){var el=document.getElementById(id);if(!el)return;el.addEventListener('input',function(){var a=el.selectionStart,b=el.selectionEnd,u=el.value.toUpperCase();if(u!==el.value){el.value=u;try{el.setSelectionRange(a,b)}catch(e){}}})});
(function(){var hg=document.getElementById('hgsearch');if(!hg)return;
 hg.addEventListener('keydown',function(e){if(e.key==='Escape'){hg.value='';hg.blur();return}if(e.key!=='Enter')return;var q=hg.value.trim().toUpperCase().replace(/^\$/,'');if(!q)return;
  if(!document.getElementById('pg-chart').hidden){tk.textContent=q;go(q)}else{showPage('market');window.vwSearch&&window.vwSearch(q)}hg.value='';hg.blur()})})();
function syncH(){var g=document.querySelector('#pg-chart .ck-grid');if(!g)return;var cc=g.children[0],sc=g.children[1],ce=$('ck-chart');if(!cc||!sc||!ce)return;
 /* tablet landscape: chart and volume end at the bottom of the screen */
 if(window.matchMedia('(orientation:landscape) and (pointer:coarse) and (min-width:700px) and (min-height:500px)').matches){
  if(!ce.offsetHeight)return;var top=ce.getBoundingClientRect().top;for(var p=ce.parentElement;p;p=p.parentElement)top+=p.scrollTop;
  var nt=$('ck-note'),fit=Math.max(240,Math.floor(window.innerHeight-top-(nt?nt.offsetHeight:0)-8));
  if(Math.abs(fit-ce.offsetHeight)>1)ce.style.setProperty('height',fit+'px','important');return}
 if(window.innerWidth<=1100){ce.style.height='';return}
 ce.style.removeProperty('height');
 if(!sc.offsetHeight||!cc.offsetHeight)return;var extra=cc.offsetHeight-ce.offsetHeight,t=sc.offsetHeight-extra;if(t>=240&&Math.abs(t-ce.offsetHeight)>1)ce.style.height=t+'px'}
(function(){var g=document.querySelector('#pg-chart .ck-grid');if(g&&window.ResizeObserver){var ro=new ResizeObserver(syncH);ro.observe(g.children[1]);ro.observe(pg)}window.addEventListener('resize',syncH)})();
var sp=window.showPage;window.showPage=function(p){if(p==='chart'){var was=null;try{was=localStorage.getItem('last-page')}catch(e){}if(was&&was!=='chart')window.__ckFrom=was}sp.apply(this,arguments);if(p==='chart')setTimeout(function(){show();starSync()},0);else started=false;closeAbout();wlClose()};
window.chartGo=function(s){showPage('chart');go(s)};
/* a ticker clicked in a watchlist table shows that same list beside the chart */
window.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('#wrows tr')&&wact!=='Earnings'){try{localStorage.setItem('ks-list',wact)}catch(x){}}},true);
new MutationObserver(function(){if(pg.hidden){started=false;return}if(!cur)return;if(LS===cur&&DAILY){chart(cur);drawTF()}else go(cur)}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
})();
