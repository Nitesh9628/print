// गोल percentage animation. asli % na ho to andaza (95% tak) dikhata hai
const Ring = (() => {
  let box, timer, shown = 0;
  const css = `.rg{position:fixed;inset:0;z-index:200;display:grid;place-items:center;background:#0b1020cc;backdrop-filter:blur(4px);color:#fff;font:700 1rem system-ui;text-align:center}
.rg .c{width:170px;height:170px;margin:0 auto 16px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#22d3ee,#a855f7 calc(var(--p)*.5%),#ec4899 calc(var(--p)*1%),#ffffff1f 0);animation:rgp 1.4s ease-in-out infinite;position:relative}
.rg .c::before{content:"";position:absolute;inset:-12px;border-radius:50%;border:3px solid transparent;border-top-color:#22d3ee;border-bottom-color:#ec4899;animation:rgs 1.6s linear infinite}
.rg .c b{width:136px;height:136px;border-radius:50%;background:#0f172a;display:grid;place-items:center;font-size:2.4rem}.rg small{display:block;opacity:.7;font-weight:400}
@keyframes rgs{to{transform:rotate(360deg)}}@keyframes rgp{50%{box-shadow:0 0 34px #a855f7aa}}`;
  const paint = () => { box.querySelector('.c').style.setProperty('--p', shown); box.querySelector('b').textContent = Math.floor(shown) + '%'; };
  function set(label, part) {
    if (!box) {
      if (!document.getElementById('rgcss')) { const s = document.createElement('style'); s.id = 'rgcss'; s.textContent = css; document.head.append(s); }
      box = document.createElement('div'); box.className = 'rg'; box.innerHTML = '<div><div class="c"><b></b></div><span></span><small></small></div>'; document.body.append(box); shown = 0;
    }
    box.querySelector('span').textContent = label;
    box.querySelector('small').textContent = part === undefined ? (document.documentElement.lang === 'en' ? 'estimated progress' : 'estimated progress') : 'download';
    clearInterval(timer);
    if (part === undefined) timer = setInterval(() => { shown += (95 - shown) * .025; paint(); }, 250);
    else shown = part * 100;
    paint();
  }
  function hide() { clearInterval(timer); box?.remove(); box = null; }
  function done() { if (!box) return; clearInterval(timer); shown = 100; paint(); const b = box; setTimeout(() => { if (box === b) hide(); }, 700); }
  return {set, done, hide};
})();
