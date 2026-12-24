async function photo(file) {
  let bm;
  try { bm = await createImageBitmap(file, {imageOrientation: 'from-image'}); }
  catch (e) { throw Error('Ye photo nahi khuli. JPG ya PNG chunein.'); }
  const k = Math.min(1, 1600 / Math.max(bm.width, bm.height)), c = canvasOf(bm.width * k, bm.height * k);
  c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
  return c;
}
function canvasOf(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function mapper([p0, p1, p2, p3]) {
  const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dx3 = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, dy3 = p0.y - p1.y + p2.y - p3.y;
  const den = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
  return (u, v) => { const w = g * u + h * v + 1; return [
    ((p1.x - p0.x + g * p1.x) * u + (p3.x - p0.x + h * p3.x) * v + p0.x) / w,
    ((p1.y - p0.y + g * p1.y) * u + (p3.y - p0.y + h * p3.y) * v + p0.y) / w]; };
}
function warp(src, pts, W, H) {
  const out = canvasOf(W, H), o = out.getContext('2d'), img = o.createImageData(out.width, out.height), map = mapper(pts);
  const s = src.getContext('2d').getImageData(0, 0, src.width, src.height).data;
  for (let y = 0, i = 0; y < out.height; y++) for (let x = 0; x < out.width; x++, i += 4) {
    const [a, b] = map(x / (out.width - 1), y / (out.height - 1));
    const k = (Math.max(0, Math.min(src.height - 1, Math.round(b))) * src.width + Math.max(0, Math.min(src.width - 1, Math.round(a)))) * 4;
    img.data.set([s[k], s[k + 1], s[k + 2], 255], i);
  }
  o.putImageData(img, 0, 0); return out;
}
function hue(r, g, b) {
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  if (d < 30) return null; // grey, kala, safed
  const h = max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}
function adjust(src, o) {
  const out = canvasOf(src.width, src.height), g = out.getContext('2d');
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, out.width, out.height), d = img.data;
  const f = (100 + o.contrast + (o.mode === 'scan' ? 70 : 0)) / 100, lift = o.bright + (o.mode === 'scan' ? 20 : 0);
  const n = parseInt(o.color.slice(1), 16), target = hue(n >> 16, n >> 8 & 255, n & 255);
  for (let i = 0; i < d.length; i += 4) {
    let gray = o.mode === 'bw' || o.mode === 'scan';
    if (o.mode === 'keep') { const h = hue(d[i], d[i + 1], d[i + 2]); gray = h === null || target === null || Math.min(Math.abs(h - target), 360 - Math.abs(h - target)) > 30; }
    const y = .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2];
    for (let c = 0; c < 3; c++) d[i + c] = ((gray ? y : d[i + c]) - 128) * f + 128 + lift;
  }
  g.putImageData(img, 0, 0); return out;
}
// size: [w,h] pixel, 'a4', ya null (crop jaisa). Cancel par null
function cropper(source, title, size) {
  return new Promise(done => {
    let src = source, shown, pts, normal = false, held = -1, off;
    const opt = {mode: 'orig', color: '#e11d48', bright: 0, contrast: 0};
    const chips = [['Original', 'orig'], ['Black & white', 'bw'], ['Saaf scan', 'scan'], ['Sirf red', 'keep', '#e11d48'], ['Sirf blue', 'keep', '#2563eb'], ['Sirf green', 'keep', '#16a34a'], ['Sirf yellow', 'keep', '#eab308']];
    const box = document.createElement('div'); box.className = 'ed';
    box.innerHTML = '<b></b><div class="stage"><canvas></canvas></div><div class="adj" hidden><div class="chips" id="modes"></div><label>Custom rang <input type="color" value="#e11d48"></label><label>Brightness<input type="range" min="-60" max="60" value="0"></label><label>Contrast<input type="range" min="-60" max="60" value="0"></label></div><div class="row"><button type="button" class="alt">Perspective</button><button type="button" class="alt">Ghumayein</button><button type="button" class="alt">🎨 Rang</button></div><div class="row"><button type="button" class="danger">Cancel</button><button type="button">✓ Ho gaya</button></div>';
    box.querySelector('b').textContent = title + ': kono ko kheench kar set karein';
    const cv = box.querySelector('.stage canvas'), g = cv.getContext('2d'), [color, bright, contrast] = box.querySelectorAll('input');
    const [mode, rot, rang, no, ok] = box.querySelectorAll('.row button');
    const stage = box.querySelector('.stage'), adj = box.querySelector('.adj');
    const fit = () => { // canvas ko hamesha screen ke andar rakhta hai
      const k = Math.min((stage.clientWidth - 32) / cv.width, (stage.clientHeight - 32) / cv.height);
      cv.style.width = cv.width * k + 'px'; cv.style.height = cv.height * k + 'px';
    };
    const close = v => { removeEventListener('resize', onSize); document.body.style.overflow = ''; box.remove(); done(v); };
    const onSize = () => { fit(); draw(); };
    addEventListener('resize', onSize);
    rang.onclick = () => { adj.hidden = !adj.hidden; onSize(); };
    const draw = () => {
      const px = cv.width / (cv.getBoundingClientRect().width || 300);
      g.drawImage(shown, 0, 0); g.strokeStyle = '#facc15'; g.lineWidth = 3 * px;
      g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.y)); g.closePath(); g.stroke();
      for (const p of pts) { g.beginPath(); g.arc(p.x, p.y, 14 * px, 0, 7); g.fillStyle = '#facc1566'; g.fill(); g.stroke(); }
      if (held < 0) return;
      const p = pts[held], r = 55 * px, cx = p.x < cv.width / 2 ? cv.width - r : r; // zoom
      g.save(); g.beginPath(); g.arc(cx, r, r, 0, 7); g.clip(); g.fillStyle = '#000'; g.fill();
      g.drawImage(shown, p.x - r / 2.5, p.y - r / 2.5, r / 1.25, r / 1.25, cx - r, 0, 2 * r, 2 * r);
      g.fillStyle = '#ec4899'; g.fillRect(cx - 9 * px, r - px, 18 * px, 2 * px); g.fillRect(cx - px, r - 9 * px, 2 * px, 18 * px); g.restore();
    };
    const paint = () => { shown = adjust(src, opt); draw(); };
    const reset = () => {
      cv.width = src.width; cv.height = src.height;
      const a = src.width * .08, b = src.height * .08, c = src.width - a, d = src.height - b;
      pts = [{x: a, y: b}, {x: c, y: b}, {x: c, y: d}, {x: a, y: d}]; fit(); paint();
    };
    const at = e => { const r = cv.getBoundingClientRect(); return {x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height}; };
    cv.onpointerdown = e => { const p = at(e), d = pts.map(q => Math.hypot(q.x - p.x, q.y - p.y)); held = d.indexOf(Math.min(...d)); off = {x: pts[held].x - p.x, y: pts[held].y - p.y}; cv.setPointerCapture(e.pointerId); draw(); };
    cv.onpointermove = e => {
      if (held < 0) return;
      const p = at(e), q = {x: Math.max(0, Math.min(cv.width, p.x + off.x)), y: Math.max(0, Math.min(cv.height, p.y + off.y))};
      pts[held] = q;
      if (normal) { pts[held ^ 1].y = q.y; pts[3 - held].x = q.x; }
      draw();
    };
    cv.onpointerup = cv.onpointercancel = () => { held = -1; draw(); };
    for (const [label, m, c] of chips) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.className = m === 'orig' ? 'on' : 'alt';
      b.onclick = () => { opt.mode = m; if (c) opt.color = color.value = c; box.querySelectorAll('.chips button').forEach(x => x.className = x === b ? 'on' : 'alt'); paint(); };
      box.querySelector('#modes').append(b);
    }
    color.onchange = () => { opt.mode = 'keep'; opt.color = color.value; box.querySelectorAll('.chips button').forEach(x => x.className = 'alt'); paint(); };
    bright.onchange = () => { opt.bright = +bright.value; paint(); };
    contrast.onchange = () => { opt.contrast = +contrast.value; paint(); };
    mode.onclick = () => {
      normal = !normal; mode.textContent = normal ? 'Normal crop' : 'Perspective';
      if (normal) { const xs = pts.map(p => p.x), ys = pts.map(p => p.y), [a, c] = [Math.min(...xs), Math.max(...xs)], [b, d] = [Math.min(...ys), Math.max(...ys)]; pts = [{x: a, y: b}, {x: c, y: b}, {x: c, y: d}, {x: a, y: d}]; }
      draw();
    };
    rot.onclick = () => { const c = canvasOf(src.height, src.width), x = c.getContext('2d'); x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(src, 0, 0); src = c; reset(); };
    ok.onclick = () => {
      const len = (i, j) => Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
      let w = Math.max(len(0, 1), len(3, 2)), h = Math.max(len(0, 3), len(1, 2));
      if (size === 'a4') [w, h] = w > h ? [1754, 1240] : [1240, 1754];
      else if (size) [w, h] = size;
      close(warp(shown, pts, w, h));
    };
    no.onclick = () => close(null);
    document.body.style.overflow = 'hidden'; document.body.append(box); reset(); requestAnimationFrame(onSize);
  });
}
const jpg = (pdf, c) => pdf.embedJpg(c.toDataURL('image/jpeg', .9));
async function addOriginals(pdf, list) { for (const o of list) pdf.addPage([o.width, o.height]).drawImage(await jpg(pdf, o), {x: 0, y: 0, width: o.width, height: o.height}); return pdf.save(); }
// page 1 print hota hai, baaki pages original photo hain (admin edit ke liye)
const cardPx = mm => mm.map(v => Math.round(v * 300 / 25.4));
async function idPdf(crops, originals, mm) {
  const pdf = await PDFLib.PDFDocument.create(), a4 = pdf.addPage([595.28, 841.89]), [w, h] = mm.map(v => v * 72 / 25.4);
  for (let i = 0; i < 2; i++) a4.drawImage(await jpg(pdf, crops[i]), {x: (595.28 - w) / 2, y: 841.89 - 70 - h - i * (h + 30), width: w, height: h});
  return addOriginals(pdf, originals);
}
async function docPdf(crop, original, full) {
  if (full && crop.width > crop.height) { const r = canvasOf(crop.height, crop.width), x = r.getContext('2d'); x.translate(r.width, 0); x.rotate(Math.PI / 2); x.drawImage(crop, 0, 0); crop = r; }
  const pdf = await PDFLib.PDFDocument.create(), a4 = pdf.addPage([595.28, 841.89]);
  const k = Math.min(555 / crop.width, 802 / crop.height), w = full ? 579 : crop.width * k, h = full ? 826 : crop.height * k;
  a4.drawImage(await jpg(pdf, crop), {x: (595.28 - w) / 2, y: (841.89 - h) / 2, width: w, height: h});
  return addOriginals(pdf, [original]);
}
