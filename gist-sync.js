/* ===== Gist sync: keeps watchlist names, tickers, pins and columns the same on every device ===== */
(function(){
  var CFG='mp-sync-cfg', TS='mp-sync-ts', DIRTY='mp-sync-dirty', FILE='settings.json';
  var SKIP=/^(mp-sync|mp-theme$|mp-pop-panel$|mm-csv-)/, SYNC=/^(mp-|vw-|ck(ma|sh$|ext$|vn$|style))/;
  var ls=window.localStorage, rawSet=Storage.prototype.setItem, rawDel=Storage.prototype.removeItem;
  var ready=false, timer=null, busy=false;
  function cfg(){try{return JSON.parse(ls.getItem(CFG)||'null')}catch(e){return null}}
  function ok(k){return SYNC.test(k)&&!SKIP.test(k)}
  function snap(){var d={};for(var i=0;i<ls.length;i++){var k=ls.key(i);if(ok(k))d[k]=ls.getItem(k)}return d}
  function mark(){if(!ready||!cfg())return;rawSet.call(ls,DIRTY,'1');clearTimeout(timer);timer=setTimeout(push,1500);ui('saving')}
  Storage.prototype.setItem=function(k,v){rawSet.call(this,k,v);if(this===ls&&ok(k))mark()};
  Storage.prototype.removeItem=function(k){rawDel.call(this,k);if(this===ls&&ok(k))mark()};
  function api(path,opt){var c=cfg();opt=opt||{};opt.headers={'Authorization':'Bearer '+c.token,'Accept':'application/vnd.github+json','Content-Type':'application/json'};
    return fetch('https://api.github.com'+path,opt).then(function(r){if(!r.ok)throw new Error('GitHub '+r.status);return r.json()})}
  window.rtkGist={ready:function(){var c=cfg();return !!(c&&c.id&&c.token)},
    read:function(){return api('/gists/'+cfg().id,{cache:'no-store'}).then(function(g){var f=g.files&&g.files['recent.json'];try{return f?JSON.parse(f.content):[]}catch(e){return []}})},
    write:function(l){return api('/gists/'+cfg().id,{method:'PATCH',body:JSON.stringify({files:{'recent.json':{content:JSON.stringify(l)}}})})}};
  function body(){var t=Date.now();return {t:t,json:JSON.stringify({updated:t,data:snap()})}}
  function push(){var c=cfg();if(!c||!c.id||busy)return;busy=true;var b=body(),f={};f[FILE]={content:b.json};
    api('/gists/'+c.id,{method:'PATCH',body:JSON.stringify({files:f})}).then(function(){rawSet.call(ls,TS,String(b.t));rawDel.call(ls,DIRTY);ui('ok')}).catch(function(){ui('err')}).then(function(){busy=false})}
  function pull(){var c=cfg();if(!c||!c.id){ready=true;ui('off');return Promise.resolve()}ui('saving');
    return api('/gists/'+c.id).then(function(g){var fl=g.files&&g.files[FILE],rem=null;try{rem=fl&&JSON.parse(fl.content)}catch(e){}
      var lt=+ls.getItem(TS)||0,dirty=ls.getItem(DIRTY)==='1';
      if(rem&&rem.updated>lt&&!dirty){
        var cur=snap();Object.keys(cur).forEach(function(k){if(!(k in rem.data)&&!/^ck/.test(k))rawDel.call(ls,k)});
        Object.keys(rem.data).forEach(function(k){if(ok(k))rawSet.call(ls,k,rem.data[k])});
        rawSet.call(ls,TS,String(rem.updated));ui('ok');
        if(JSON.stringify(cur)!==JSON.stringify(snap())){location.reload();return}
      } else if(dirty||!rem){ready=true;push();return}
      ui('ok')}).catch(function(){ui('err')}).then(function(){ready=true})}
  var COL={ok:'#22a06b',saving:'#e2a400',err:'#d64545',off:'#7a828e'},TIP={ok:'Synced',saving:'Syncing…',err:'Sync error, tap to fix',off:'Sync not set up'};
  function ui(s){document.documentElement.setAttribute('data-sync',s);Array.prototype.forEach.call(document.querySelectorAll('.syb'),function(b){b.title=TIP[s];b.setAttribute('aria-label',TIP[s])})}
  /* cloud button beside every ticker search field */
  function addSync(){['gsearch','hgsearch','hsearch','search','wsearch','hm-search'].forEach(function(id){
    var el=document.getElementById(id);if(!el||el.getAttribute('data-syb'))return;el.setAttribute('data-syb','1');
    var box=el.closest('.sbox');if(!box){box=document.createElement('span');el.parentNode.insertBefore(box,el);box.appendChild(el);el.placeholder='Search\u2026'}
    box.classList.add('sybox');
    var b=document.createElement('button');b.type='button';b.className='syb';b.title=TIP[document.documentElement.getAttribute('data-sync')||'off'];b.setAttribute('aria-label',b.title);
    b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11a8 8 0 0 1 13.700-4.600L20 8.700M20 3.700v5h-5M20 13a8 8 0 0 1-13.700 4.600L4 15.300M4 20.300v-5h5"/></svg>';
    b.onclick=function(e){e.preventDefault();e.stopPropagation();dlg()};box.appendChild(b)})}
  function dlg(){var c=cfg()||{},o=document.createElement('div');
    o.style.cssText='position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px';
    o.innerHTML='<div style="background:var(--panel,#1b1f27);color:var(--text,#e6e8ec);border:1px solid var(--border,#333);border-radius:10px;padding:18px;max-width:420px;width:100%;font:14px system-ui,sans-serif">'
    +'<h3 style="margin:0 0 8px">Sync settings</h3><p style="margin:0 0 10px;color:var(--muted,#9aa3af);font-size:13px">Paste a GitHub token that has the Gists permission. Leave Gist ID empty on your first device and a private one is created. On other devices, paste the same token and Gist ID.</p>'
    +'<input id="sy-t" type="password" placeholder="GitHub token" style="width:100%;box-sizing:border-box;margin-bottom:8px;padding:8px">'
    +'<input id="sy-i" placeholder="Gist ID (empty = create new)" style="width:100%;box-sizing:border-box;margin-bottom:8px;padding:8px">'
    +'<div id="sy-m" style="min-height:18px;font-size:13px;margin-bottom:8px"></div>'
    +'<div style="display:flex;gap:8px;justify-content:flex-end"><button id="sy-d" type="button">Disconnect</button><button id="sy-c" type="button">Close</button><button id="sy-s" type="button">Save and sync</button></div></div>';
    document.body.appendChild(o);var T=o.querySelector('#sy-t'),I=o.querySelector('#sy-i'),M=o.querySelector('#sy-m');T.value=c.token||'';I.value=c.id||'';
    function msg(t){M.textContent=t}
    o.querySelector('#sy-c').onclick=function(){o.remove()};
    o.querySelector('#sy-d').onclick=function(){rawDel.call(ls,CFG);rawDel.call(ls,TS);rawDel.call(ls,DIRTY);ui('off');o.remove()};
    o.querySelector('#sy-s').onclick=function(){var t=T.value.trim(),id=I.value.trim();if(!t){msg('Enter a token');return}
      rawSet.call(ls,CFG,JSON.stringify({token:t,id:id}));msg('Working…');
      if(id){rawDel.call(ls,TS);rawDel.call(ls,DIRTY);pull().then(function(){msg('Done');setTimeout(function(){o.remove()},600)});return}
      var f={};f[FILE]={content:body().json};
      api('/gists',{method:'POST',body:JSON.stringify({description:'Market dashboard settings',public:false,files:f})}).then(function(g){
        rawSet.call(ls,CFG,JSON.stringify({token:t,id:g.id}));rawSet.call(ls,TS,String(Date.now()));rawDel.call(ls,DIRTY);I.value=g.id;ready=true;ui('ok');
        msg('Created. Copy this Gist ID for your other devices.')}).catch(function(){rawDel.call(ls,CFG);ui('err');msg('Failed. Check the token has the Gists permission.')})}}
  ui('off');var watch=function(){addSync();new MutationObserver(addSync).observe(document.body,{childList:true,subtree:true})};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch);else watch();
  pull();
  document.addEventListener('visibilitychange',function(){if(!document.hidden&&ready&&cfg()&&ls.getItem(DIRTY)!=='1')pull()});
})();
