// Script injected into the previewed mockup iframe. It runs inside the (sandboxed,
// opaque-origin) iframe and talks to the parent via postMessage only.
// Parent → iframe: {__host:true, t:'init'|'mode'|'comments', ...}
// iframe → parent: {__mockup:true, t:'ready'|'pick'|'pin', ...}
export const INJECT = `(function(){
  var MODE=false, COMMENTS=[], pins=[];
  function send(m){ m.__mockup=true; try{ parent.postMessage(m,'*'); }catch(e){} }
  function sel(el){
    if(!el||el===document.body||el===document.documentElement) return 'body';
    if(el.id && /^[a-zA-Z][\\w-]*$/.test(el.id)) return '#'+el.id;
    var parts=[], n=el;
    while(n && n.nodeType===1 && n!==document.body){
      var seg=n.tagName.toLowerCase(), par=n.parentElement;
      if(par){
        var same=[]; for(var i=0;i<par.children.length;i++){ if(par.children[i].tagName===n.tagName) same.push(par.children[i]); }
        if(same.length>1){ seg += ':nth-of-type('+(same.indexOf(n)+1)+')'; }
      }
      parts.unshift(seg); n=n.parentElement;
    }
    return parts.join(' > ');
  }
  function label(el){
    var tag=(el.tagName||'').toLowerCase();
    var txt=(el.textContent||'').replace(/\\s+/g,' ').trim().slice(0,40);
    return txt ? tag+' · "'+txt+'"' : '<'+tag+'>';
  }
  var hl=document.createElement('div');
  hl.setAttribute('data-mk','hl');
  hl.style.cssText='position:fixed;pointer-events:none;z-index:2147483646;border:2px solid #F1556C;background:rgba(241,85,108,0.12);display:none;border-radius:4px;box-sizing:border-box';
  function mountHl(){ if(document.body && hl.parentNode!==document.body) document.body.appendChild(hl); }
  function clearPins(){ for(var i=0;i<pins.length;i++){ if(pins[i].parentNode) pins[i].parentNode.removeChild(pins[i]); } pins=[]; }
  function drawPins(){
    clearPins(); if(!document.body) return;
    for(var i=0;i<COMMENTS.length;i++){
      var c=COMMENTS[i], el=null;
      try{ el=document.querySelector(c.selector); }catch(e){}
      if(!el) continue;
      var r=el.getBoundingClientRect();
      var pin=document.createElement('div');
      pin.setAttribute('data-mk','pin'); pin.__pin=true; pin.__id=c.id; pin.textContent=c.seq;
      pin.style.cssText='position:fixed;z-index:2147483647;left:'+r.left+'px;top:'+r.top+'px;transform:translate(-50%,-50%);width:22px;height:22px;border-radius:50% 50% 50% 0;background:'+(c.status==='resolved'?'#94A3B8':'#F1556C')+';color:#fff;font:700 11px sans-serif;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,0.35);border:2px solid #fff';
      document.body.appendChild(pin); pins.push(pin);
    }
  }
  function isMk(el){ return el && el.getAttribute && el.getAttribute('data-mk'); }
  document.addEventListener('mousemove', function(e){
    if(!MODE){ hl.style.display='none'; return; }
    var el=e.target; if(isMk(el)) return;
    var r=el.getBoundingClientRect(); mountHl();
    hl.style.display='block'; hl.style.left=r.left+'px'; hl.style.top=r.top+'px'; hl.style.width=r.width+'px'; hl.style.height=r.height+'px';
  }, true);
  document.addEventListener('click', function(e){
    var el=e.target;
    if(el && el.__pin){ e.preventDefault(); e.stopPropagation(); send({t:'pin', id:el.__id}); return; }
    if(!MODE) return;
    e.preventDefault(); e.stopPropagation(); hl.style.display='none';
    send({t:'pick', selector:sel(el), label:label(el)});
  }, true);
  window.addEventListener('scroll', drawPins, true);
  window.addEventListener('resize', drawPins);
  setInterval(drawPins, 500);
  window.addEventListener('message', function(e){
    var d=e.data; if(!d || !d.__host) return;
    if(d.t==='init'){ MODE=!!d.mode; COMMENTS=d.comments||[]; mountHl(); drawPins(); }
    else if(d.t==='mode'){ MODE=!!d.mode; if(!MODE) hl.style.display='none'; }
    else if(d.t==='comments'){ COMMENTS=d.comments||[]; drawPins(); }
  });
  function ready(){ mountHl(); send({t:'ready'}); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();`;

/** Wrap raw mockup HTML with the injected reviewer script for iframe srcDoc.
 * Insert the script as early as possible (after <head>/<html>) so unbalanced
 * user markup (unclosed <script>/<style>/<textarea>/<!--) can't swallow it. */
export function buildSrcDoc(html: string): string {
  const tag = "<scr" + "ipt>" + INJECT + "</scr" + "ipt>";
  const src = html || "";
  const head = src.match(/<head[^>]*>/i);
  if (head) return src.replace(head[0], head[0] + "\n" + tag);
  const htmlTag = src.match(/<html[^>]*>/i);
  if (htmlTag) return src.replace(htmlTag[0], htmlTag[0] + "\n" + tag);
  return tag + "\n" + src;
}

export const SAMPLE_HTML = `<!doctype html>
<html lang="th">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>ตัวอย่าง Mockup</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:-apple-system,"Segoe UI","Noto Sans Thai",sans-serif;color:#1f2430;background:#fff;line-height:1.6}
  header{background:#0ea5e9;color:#fff;padding:16px 28px;display:flex;align-items:center;justify-content:space-between}
  header .logo{font-weight:700;font-size:20px}
  nav a{color:#fff;margin-left:18px;text-decoration:none;opacity:.9}
  .hero{padding:64px 28px;text-align:center;background:#f0f9ff}
  .hero h1{font-size:34px;margin-bottom:12px}
  .hero p{color:#475569;max-width:560px;margin:0 auto 24px}
  .btn{display:inline-block;background:#0ea5e9;color:#fff;padding:12px 26px;border-radius:8px;text-decoration:none;font-weight:600;border:none;cursor:pointer;font-size:15px}
  .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:18px;padding:48px 28px;max-width:980px;margin:0 auto}
  .card{border:1px solid #e2e8f0;border-radius:12px;padding:22px}
  .card h3{margin-bottom:8px}
  .card p{color:#64748b;font-size:14px}
  footer{background:#0f172a;color:#94a3b8;text-align:center;padding:24px;font-size:14px}
</style>
</head>
<body>
  <header>
    <div class="logo">MyApp</div>
    <nav><a href="#">หน้าแรก</a><a href="#">ฟีเจอร์</a><a href="#">ราคา</a><a href="#">ติดต่อ</a></nav>
  </header>
  <section class="hero">
    <h1>ยินดีต้อนรับสู่ MyApp</h1>
    <p>เครื่องมือจัดการงานที่ช่วยให้ทีมของคุณทำงานได้เร็วขึ้น ลองคอมเมนต์ที่องค์ประกอบใดก็ได้แล้วให้ AI ปรับให้</p>
    <button class="btn">เริ่มต้นใช้งานฟรี</button>
  </section>
  <section class="cards">
    <div class="card"><h3>รวดเร็ว</h3><p>โหลดไว ใช้งานลื่นไหลทุกอุปกรณ์</p></div>
    <div class="card"><h3>ปลอดภัย</h3><p>ข้อมูลเข้ารหัสและสำรองอัตโนมัติ</p></div>
    <div class="card"><h3>ทำงานเป็นทีม</h3><p>แชร์และทำงานร่วมกันแบบเรียลไทม์</p></div>
  </section>
  <footer>© 2026 MyApp · สร้างด้วย Mockup Studio</footer>
</body>
</html>`;
