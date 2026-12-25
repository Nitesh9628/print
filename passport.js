const DEF = {zoom:1, angle:0, bri:0, con:0, sat:0, warm:0, turn:0, fh:1, x:0, y:0};
const SL = [['zoom','Zoom',.5,4,.01],['angle','Seedha karein',-20,20,.5],['bri','Brightness',-60,60,1],['con','Contrast',-60,60,1],['sat','Saturation',-100,100,1],['warm','Warmth',-40,40,1]];
const COL = [['','Jaisa hai'],['#ffffff','Safed'],['#1e6fd9','Neela'],['#8fd0f5','Aasmani'],['#d62828','Laal'],['#d9d9d9','Grey']];
// 30 x 39 mm photo (600x780 px)
function paint(p, cv = canvasOf(600, 780)) {
  const x = cv.getContext('2d', {willReadFrequently: true}), e = p.e, src = p.cut || p.src;
  const odd = e.turn % 2, s = Math.max(600 / (odd ? src.height : src.width), 780 / (odd ? src.width : src.height)) * e.zoom;
  x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, 600, 780); x.save();
  x.translate(300 + e.x, 390 + e.y); x.rotate(e.angle * Math.PI / 180); x.scale(e.fh, 1); x.rotate(e.turn * Math.PI / 2);
  x.drawImage(src, -src.width * s / 2, -src.height * s / 2, src.width * s, src.height * s); x.restore();
  if (e.bri || e.con || e.sat || e.warm) {
    const im = x.getImageData(0, 0, 600, 780), d = im.data, c = (100 + e.con) / 100, sat = (100 + e.sat) / 100;
    for (let i = 0; i < d.length; i += 4) {
      const l = .299 * d[i] + .587 * d[i+1] + .114 * d[i+2], f = v => (l + (v - l) * sat - 128) * c + 128 + e.bri;
      const r = f(d[i]) + e.warm, g = f(d[i+1]), b = f(d[i+2]) - e.warm; d[i] = r; d[i+1] = g; d[i+2] = b;
    }
    x.putImageData(im, 0, 0);
  }
  x.globalCompositeOperation = 'destination-over'; x.fillStyle = (p.cut && p.bg) || '#fff'; x.fillRect(0, 0, 600, 780);
  x.globalCompositeOperation = 'source-over';
  return cv;
}
// A4 sheets (300 dpi), 5 mm margin
function makeSheets(people, o) {
  const K = 300 / 25.4, cols = Math.floor((200 + o.gap) / (30 + o.gap)), rows = Math.floor((287 + o.gap) / (39 + o.gap)), sheets = [];
  let n = 0, ctx;
  for (const p of people) {
    const img = paint(p), w = 30 * K, h = 39 * K;
    for (let i = 0; i < p.copies; i++, n++) {
      if (n % (cols * rows) === 0) { const s = canvasOf(2480, 3508); ctx = s.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 2480, 3508); sheets.push(s); }
      const k = n % (cols * rows), x = (5 + (k % cols) * (30 + o.gap)) * K, y = (5 + Math.floor(k / cols) * (39 + o.gap)) * K;
      ctx.drawImage(img, x, y, w, h);
      const lines = [p.name, p.date].filter(Boolean), lh = h * .085;
      if (lines.length) {
        ctx.fillStyle = '#fff'; ctx.fillRect(x, y + h - lh * lines.length - 6, w, lh * lines.length + 6);
        ctx.fillStyle = '#000'; ctx.textAlign = 'center'; ctx.font = 'bold ' + lh * .85 + 'px sans-serif';
        lines.forEach((t, j) => ctx.fillText(t, x + w / 2, y + h - lh * (lines.length - j - .8) - 4, w * .94));
      }
      const b = o.border * K;
      if (b) { ctx.strokeStyle = '#000'; ctx.lineWidth = b; ctx.strokeRect(x + b / 2, y + b / 2, w - b, h - b); }
    }
  }
  return sheets;
}
// crop / adjust screen
function editPhoto(p, done) {
  const old = {...p.e}, box = document.createElement('div'); box.className = 'ed';
  box.innerHTML = '<b>Photo khiskayein, chehra beech mein rakhein</b><div class="stage"><canvas width="600" height="780" style="height:100%;width:100%;object-fit:contain"></canvas></div><div class="adj" style="max-height:32vh">' +
    SL.map(([k, t, a, b, c]) => `<label>${t}<input type="range" data-k="${k}" min="${a}" max="${b}" step="${c}"></label>`).join('') +
    '</div><div class="row"><button class="alt">Ghumayein</button><button class="alt">Flip</button><button class="alt">Reset</button></div><div class="row"><button class="danger">Cancel</button><button>✓ Ho gaya</button></div>';
  document.body.append(box);
  const cv = box.querySelector('canvas'), [turn, flip, reset, no, ok] = box.querySelectorAll('button');
  let last, wait;
  const show = () => { paint(p, cv); const g = cv.getContext('2d'); g.strokeStyle = '#facc15'; g.lineWidth = 3; g.setLineDash([10, 8]); g.beginPath(); g.ellipse(300, 340, 170, 230, 0, 0, 7); g.stroke(); g.setLineDash([]); };
  const redraw = () => { cancelAnimationFrame(wait); wait = requestAnimationFrame(show); };
  const sync = () => { box.querySelectorAll('[data-k]').forEach(i => i.value = p.e[i.dataset.k]); redraw(); };
  box.querySelectorAll('[data-k]').forEach(i => i.oninput = () => { p.e[i.dataset.k] = +i.value; redraw(); });
  cv.onpointerdown = e => { last = e; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (!last) return; const r = cv.getBoundingClientRect(), k = Math.min(r.width / 600, r.height / 780); p.e.x += (e.clientX - last.clientX) / k; p.e.y += (e.clientY - last.clientY) / k; last = e; redraw(); };
  cv.onpointerup = cv.onpointercancel = () => last = null;
  turn.onclick = () => { p.e.turn = (p.e.turn + 1) % 4; redraw(); };
  flip.onclick = () => { p.e.fh *= -1; redraw(); };
  reset.onclick = () => { p.e = {...DEF}; sync(); };
  const close = () => { box.remove(); done(); };
  no.onclick = () => { p.e = old; close(); }; ok.onclick = close;
  sync();
}
const swatches = (p, done) => {
  const d = document.createElement('div'); d.className = 'row'; d.style.flexWrap = 'wrap';
  for (const [c, n] of COL) { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.style.cssText = `width:auto;flex:1;background:${c || '#e0e7ff'};color:${c === '#1e6fd9' || c === '#d62828' ? '#fff' : '#111'};border:3px solid ${p.bg === c ? '#7c3aed' : '#cbd5f5'}`; b.onclick = () => { p.bg = c; done(); }; d.append(b); }
  const own = document.createElement('input'); own.type = 'color'; own.value = p.bg || '#ffffff'; own.title = 'Custom rang'; own.onchange = () => { p.bg = own.value; done(); }; d.append(own);
  return d;
};
