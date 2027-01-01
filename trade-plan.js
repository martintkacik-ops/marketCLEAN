/* ===== Trade Plan tab ===== */
(function(){
var pg=document.getElementById('pg-trade'),box=document.getElementById('tp-ticker'),note=document.getElementById('tp-note'),W=null,cur='',started=false;
var APPS='https://script.google.com/macros/s/AKfycbzGgmh2LW7M3NVvPAitLr9mNdUJoTv9YEWIGzxw7rOR1MuNFbkSfJb0SgvN4YZekiub/exec';
pg.querySelectorAll('.tp-chk').forEach(function(b){b.onclick=function(){b.classList.toggle('on')}});
document.getElementById('tp-print').onclick=function(){window.print()};
function dark(){return document.documentElement.getAttribute('data-theme')!=='light'}
function bars(s){var c=new AbortController(),t=setTimeout(function(){c.abort()},8000);
 return fetch(APPS+'?symbol='+encodeURIComponent(s)+'&days=320',{cache:'no-store',signal:c.signal}).then(function(r){clearTimeout(t);if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}).then(function(d){if(d.error)throw new Error(d.error);if(!d.bars||!d.bars.length)throw new Error('empty response');return d.bars}).catch(function(e){clearTimeout(t);throw new Error(e.name==='AbortError'?'request timed out':e.message)})}
function sma(b,p){var o=[],s=0;for(var i=0;i<b.length;i++){s+=b[i].close;if(i>=p)s-=b[i-p].close;o.push(i>=p-1?s/p:null)}return o}
function atr(b,p){if(b.length<p+1)return null;var tr=[];for(var i=1;i<b.length;i++){var pc=b[i-1].close;tr.push(Math.max(b[i].high-b[i].low,Math.abs(b[i].high-pc),Math.abs(b[i].low-pc)))}
 var a=tr.slice(0,p).reduce(function(x,y){return x+y},0)/p;for(var j=p;j<tr.length;j++)a=(a*(p-1)+tr[j])/p;return a}
function rvol(b,n){var v=b.filter(function(x){return x.volume!=null});if(v.length<n)return null;var w=v.slice(-n),av=w.reduce(function(x,y){return x+y.volume},0)/w.length;return av?v[v.length-1].volume/av*100:null}
function ud(b,n){var w=b.filter(function(x){return x.volume!=null}).slice(-n);if(w.length<2)return null;var u=0,d=0;for(var i=1;i<w.length;i++){if(w[i].close>w[i-1].close)u+=w[i].volume;else if(w[i].close<w[i-1].close)d+=w[i].volume}return d?u/d:null}
function put(id,t){var e=document.getElementById(id);if(e)e.textContent=t}
function stats(b){if(!b){['tp-atr','tp-atr50','tp-7x','tp-rvol','tp-ud'].forEach(function(i){put(i,'')});return}
 var a=atr(b,14),l=b[b.length-1],m=sma(b,50),m50=m[m.length-1],r=rvol(b,50),u=ud(b,50);
 put('tp-atr',a!=null&&l.close?((a/l.close)*100).toFixed(2)+'% / $'+a.toFixed(2):'');
 var ax=a!=null&&m50!=null&&a!==0&&l.close?(l.close/m50-1)/(a/l.close):null;put('tp-atr50',ax!=null?(ax>=0?'+':'')+ax.toFixed(2)+' ATRx':'');
 put('tp-7x',a!=null&&m50!=null?'$'+(m50+7*a).toFixed(2):'');
 put('tp-rvol',r!=null?Math.round(r)+'%':'');put('tp-ud',u!=null?u.toFixed(2):'')}
function chart(s){var box=document.getElementById('tp-chart');box.innerHTML='';
 var fr=document.createElement('iframe'),u=new URL(location.href);u.search='?pop='+encodeURIComponent(s)+'&bare=1&t='+(dark()?'d':'l');u.hash='';
 fr.title=s+' chart';fr.src=u.href;fr.style.cssText='display:block;width:100%;height:100%;border:0';box.appendChild(fr)}
function go(){var s=box.textContent.trim().toUpperCase()||'AAPL';cur=s;chart(s);note.textContent=s+' \u00b7 loading stats\u2026';
 bars(s).then(function(b){if(cur!==s)return;stats(b);note.textContent=s+' \u00b7 as of '+b[b.length-1].date}).catch(function(e){if(cur!==s)return;stats(null);note.textContent='Stats unavailable for '+s+' ('+e.message+')'})}
function show(){if(!started){started=true;go()}}
box.addEventListener('input',function(){var u=box.textContent.toUpperCase();if(box.textContent!==u){box.textContent=u;var r=document.createRange(),s=window.getSelection();r.selectNodeContents(box);r.collapse(false);s.removeAllRanges();s.addRange(r)}});
box.addEventListener('blur',function(){if((box.textContent.trim().toUpperCase()||'AAPL')!==cur)go()});
box.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();box.blur()}});
var sp=window.showPage;window.showPage=function(p){sp.apply(this,arguments);if(p==='trade')setTimeout(show,0)};
new MutationObserver(function(){if(pg.hidden)started=false;else chart(cur||'AAPL')}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
if(!pg.hidden)show();
})();
