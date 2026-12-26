// browser jo bhi tareeke se photo khol sake, usse kholta hai (iPhone HEIC bhi)
async function decode(blob) {
  try { return await createImageBitmap(blob, {imageOrientation: 'from-image'}); } catch (e) {}
  const img = new Image(), url = URL.createObjectURL(blob);
  try { img.src = url; await img.decode(); return img; } finally { URL.revokeObjectURL(url); }
}
async function photo(file) {
  let bm;
  try { bm = await decode(file); }
  catch (e) {
    try {
      if (!window.heic2any) await new Promise((ok, no) => { const t = document.createElement('script'); t.src = 'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js'; t.onload = ok; t.onerror = no; document.head.append(t); });
      bm = await decode(await heic2any({blob: file, toType: 'image/jpeg', quality: .92}));
    } catch (x) { throw Error(`Ye photo nahi khuli (${file.name}). File kharab ho sakti hai; JPG ya PNG chunein.`); }
  }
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
  const W = src.width, H = src.height, out = canvasOf(W, H), g = out.getContext('2d');
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, W, H), d = img.data, f = (100 + o.contrast) / 100, sat = (100 + o.sat) / 100;
  const n = parseInt(o.color.slice(1), 16), target = hue(n >> 16, n >> 8 & 255, n & 255);
  for (let i = 0; i < d.length; i += 4) {
    let gray = o.mode === 'bw';
    if (o.mode === 'keep') { const h = hue(d[i], d[i + 1], d[i + 2]); gray = h === null || target === null || Math.min(Math.abs(h - target), 360 - Math.abs(h - target)) > 25; }
    const y = .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2], lift = o.bright + (y > 128 ? o.high * (y - 128) / 127 : 0);
    for (let k = 0; k < 3; k++) d[i + k] = ((gray ? y : y + (d[i + k] - y) * sat) - 128) * f + 128 + lift;
  }
  if (o.sharp) { // sirf kinare tez karta hai, kuch naya nahi banata
    const s = d.slice(), r = W * 4, a = o.sharp / 100;
    for (let i = r + 4; i < d.length - r - 4; i += 4) for (let k = i; k < i + 3; k++) d[k] = s[k] + a * (4 * s[k] - s[k - 4] - s[k + 4] - s[k - r] - s[k + r]);
  }
  g.putImageData(img, 0, 0); return out;
}
// card ke chaaron kone apne aap dhoondhta hai (OpenCV)
let cvReady;
function loadCv() {
  return cvReady ||= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/@techstark/opencv-js@4.10.0-release.1/dist/opencv.js';
    s.onload = async () => {
      let m = window.cv;
      if (m instanceof Promise) m = await m; else if (!m.Mat) await new Promise(r => m.onRuntimeInitialized = r);
      ok({m}); // wrapper: module khud "thenable" hota hai
    };
    s.onerror = () => { cvReady = null; no(Error('Auto crop load nahi hua.')); };
    document.head.append(s);
  });
}
async function findCard(src, card) {
  const {m: cv} = await loadCv(), k = 600 / Math.max(src.width, src.height), small = canvasOf(src.width * k, src.height * k);
  small.getContext('2d').drawImage(src, 0, 0, small.width, small.height);
  const img = cv.imread(small), gray = new cv.Mat(), edge = new cv.Mat(), list = new cv.MatVector(), tree = new cv.Mat(), box = cv.Mat.ones(3, 3, cv.CV_8U);
  const W = small.width, H = small.height, rgb = new cv.Mat(), hsv = new cv.Mat(), ch = new cv.MatVector(), big = cv.Mat.ones(9, 9, cv.CV_8U);
  cv.cvtColor(img, gray, cv.COLOR_RGBA2GRAY); cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0);
  cv.cvtColor(img, rgb, cv.COLOR_RGBA2RGB); cv.cvtColor(rgb, hsv, cv.COLOR_RGB2HSV); cv.split(hsv, ch);
  let best = null, score = 0;
  const scan = () => {
    cv.findContours(edge, list, tree, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);
    for (let i = 0; i < list.size(); i++) {
      const c = list.get(i), hull = new cv.Mat(), poly = new cv.Mat();
      cv.convexHull(c, hull);
      const area = cv.contourArea(hull);
      if (area > W * H * .15 && area < W * H * .95) {
        cv.approxPolyDP(hull, poly, .02 * cv.arcLength(hull, true), true);
        const r = cv.minAreaRect(hull), long = Math.max(r.size.width, r.size.height), short = Math.min(r.size.width, r.size.height);
        const pts = poly.rows === 4 ? [0, 1, 2, 3].map(j => ({x: poly.data32S[2 * j], y: poly.data32S[2 * j + 1]})) : cv.RotatedRect.points(r);
        // card ka size 85.6 x 54 (1.58) aur chaukor shape ko zyada number
        const s = area * (area / (long * short)) ** 3 * (card ? Math.max(0, 1 - Math.abs(long / short - 1.586)) : 1);
        if (s > score) { score = s; best = pts.map(p => ({x: Math.max(0, Math.min(src.width, p.x / k)), y: Math.max(0, Math.min(src.height, p.y / k))})); }
      }
      c.delete(); hull.delete(); poly.delete();
    }
  };
  if (cv.grabCut) { // pehle card ko background se alag karne ki koshish
    const mask = new cv.Mat(), bg = new cv.Mat(), fg = new cv.Mat();
    cv.grabCut(rgb, mask, new cv.Rect(W * .04 | 0, H * .04 | 0, W * .92 | 0, H * .92 | 0), bg, fg, 4, cv.GC_INIT_WITH_RECT);
    mask.copyTo(edge);
    for (let i = 0; i < edge.data.length; i++) edge.data[i] = edge.data[i] & 1 ? 255 : 0;
    cv.morphologyEx(edge, edge, cv.MORPH_CLOSE, big); cv.morphologyEx(edge, edge, cv.MORPH_OPEN, big); scan();
    [mask, bg, fg].forEach(x => x.delete());
  }
  if (score < W * H * .2) for (const [lo, hi] of [[50, 150], [20, 70]]) { cv.Canny(gray, edge, lo, hi); cv.dilate(edge, edge, box); scan(); }
  const sc = ch.get(1); // halka card, rangeen background
  if (score < W * H * .2) for (const [mat, type] of [[sc, cv.THRESH_BINARY_INV], [gray, cv.THRESH_BINARY]]) {
    cv.threshold(mat, edge, 0, 255, type + cv.THRESH_OTSU);
    cv.morphologyEx(edge, edge, cv.MORPH_CLOSE, big); cv.morphologyEx(edge, edge, cv.MORPH_OPEN, big); scan();
  }
  [img, gray, edge, list, tree, box, rgb, hsv, ch, sc, big].forEach(x => x.delete());
  if (!best) return null;
  const cx = best.reduce((t, p) => t + p.x, 0) / 4, cy = best.reduce((t, p) => t + p.y, 0) / 4;
  best.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx)); // ghadi ki disha
  const sum = best.map(p => p.x + p.y), first = sum.indexOf(Math.min(...sum));
  best = best.map((_, i) => best[(first + i) % 4]);
  const len = (i, j) => Math.hypot(best[i].x - best[j].x, best[i].y - best[j].y);
  if (card && len(0, 3) > len(0, 1) * 1.15) best.push(best.shift()); // khada card
  // thoda bahar, taaki card ka kinara na kate
  return best.map(p => ({x: Math.max(0, Math.min(src.width, cx + (p.x - cx) * 1.03)), y: Math.max(0, Math.min(src.height, cy + (p.y - cy) * 1.05))}));
}
// size: [w,h] pixel, 'a4', ya null (crop jaisa). Cancel par null
function cropper(source, title, size, admin) {
  return new Promise(done => {
    let src = source, shown, pts, normal = false, held = -1, off;
    const opt = {mode: 'orig', color: '#e11d48', bright: 0, contrast: 0, sat: 0, high: 0, sharp: 0};
    const chips = [['Original', 'orig', 0, 0, 0], ['Saaf', 'orig', 14, 22, 5], ['Roshan', 'orig', 28, 8, 0], ['Gehra rang', 'orig', 2, 20, 25], ['Black & white', 'bw', 8, 22, 0]];
    const box = document.createElement('div'); box.className = 'ed';
    box.innerHTML = '<b></b><div class="stage"><canvas></canvas></div><div class="chips" id="modes"></div><div class="adj" hidden><label>Brightness<input type="range" min="-60" max="60" value="0"></label><label>Contrast<input type="range" min="-60" max="60" value="0"></label><label>Saturation<input type="range" min="-60" max="60" value="0"></label><label>Highlight<input type="range" min="-60" max="60" value="0"></label></div><div class="row"><button type="button" class="alt" id="auto">Auto crop</button><button type="button" class="alt">✂️ Custom</button><button type="button" class="alt">Ghumayein</button><button type="button" class="alt">🎚 Adjust</button></div><div class="row"><button type="button" class="danger">Cancel</button><button type="button">✓ Ho gaya</button></div>';
    box.querySelector('b').textContent = title + ': kono ko kheench kar set karein';
    const cv = box.querySelector('.stage canvas'), g = cv.getContext('2d'), [bright, contrast, sat, high] = box.querySelectorAll('input');
    const [auto, mode, rot, rang, no, ok] = box.querySelectorAll('.row button');
    const stage = box.querySelector('.stage'), adj = box.querySelector('.adj');
    const fit = () => { // canvas ko hamesha screen ke andar rakhta hai
      const k = Math.min((stage.clientWidth - 32) / cv.width, (stage.clientHeight - 32) / cv.height);
      cv.style.width = cv.width * k + 'px'; cv.style.height = cv.height * k + 'px';
    };
    const close = v => { removeEventListener('resize', onSize); document.body.style.overflow = ''; box.remove(); done(v); };
    const onSize = () => { fit(); draw(); };
    addEventListener('resize', onSize);
    rang.hidden = !admin; rang.onclick = () => { adj.hidden = !adj.hidden; onSize(); };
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
    const mark = on => box.querySelectorAll('.chips button').forEach(x => x.className = x === on ? 'on' : 'alt');
    const chip = (where, label, on, act) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.className = on ? 'on' : 'alt';
      b.onclick = () => { act(); mark(b); paint(); };
      box.querySelector(where).append(b);
    };
    for (const [label, m, br, co, sa] of chips) chip('#modes', label, label === 'Original', () => { Object.assign(opt, {mode: m, bright: br, contrast: co, sat: sa}); bright.value = br; contrast.value = co; sat.value = sa; });
    for (const [input, key] of [[bright, 'bright'], [contrast, 'contrast'], [sat, 'sat'], [high, 'high']]) input.onchange = () => { opt[key] = +input.value; paint(); };
    const autoCrop = async () => {
      auto.textContent = 'Dhoondh raha…'; auto.disabled = ok.disabled = true;
      const at0 = src;
      try {
        const found = await findCard(src, Array.isArray(size));
        if (at0 === src && found) { pts = found; normal = false; mode.textContent = '✂️ Custom'; auto.textContent = '✓ Auto crop'; auto.className = ''; draw(); }
        else auto.textContent = 'Kone khud lagayein';
      } catch (e) { auto.textContent = 'Auto fail, khud lagayein'; }
      auto.disabled = ok.disabled = false;
    };
    auto.onclick = autoCrop;
    mode.onclick = () => {
      normal = !normal; mode.textContent = normal ? 'Normal crop' : 'Perspective'; auto.className = 'alt';
      if (normal) { const xs = pts.map(p => p.x), ys = pts.map(p => p.y), [a, c] = [Math.min(...xs), Math.max(...xs)], [b, d] = [Math.min(...ys), Math.max(...ys)]; pts = [{x: a, y: b}, {x: c, y: b}, {x: c, y: d}, {x: a, y: d}]; }
      draw();
    };
    rot.onclick = () => { const c = canvasOf(src.height, src.width), x = c.getContext('2d'); x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(src, 0, 0); src = c; reset(); auto.className = 'alt'; auto.textContent = 'Auto crop'; };
    ok.onclick = () => {
      const len = (i, j) => Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
      let w = Math.max(len(0, 1), len(3, 2)), h = Math.max(len(0, 3), len(1, 2));
      if (size === 'a4') [w, h] = w > h ? [1754, 1240] : [1240, 1754];
      else if (size) [w, h] = size;
      close(warp(shown, pts, w, h));
    };
    no.onclick = () => close(null);
    document.body.style.overflow = 'hidden'; document.body.append(box); reset(); requestAnimationFrame(onSize); if (!auto.hidden) autoCrop();
  });
}
const jpg = (pdf, c) => pdf.embedJpg(c.toDataURL('image/jpeg', .9));
const cardPx = mm => mm.map(v => Math.round(v * 300 / 25.4));
async function addOriginals(pdf, list) { for (const o of list) pdf.addPage([o.width, o.height]).drawImage(await jpg(pdf, o), {x: 0, y: 0, width: o.width, height: o.height}); return pdf.save(); }
async function pdfOf(printPages, extra) {
  const pdf = await PDFLib.PDFDocument.create();
  for (const c of printPages) pdf.addPage([595.28, 841.89]).drawImage(await jpg(pdf, c), {x: 0, y: 0, width: 595.28, height: 841.89});
  for (const o of extra) pdf.addPage([o.width, o.height]).drawImage(await jpg(pdf, o), {x: 0, y: 0, width: o.width, height: o.height});
  return pdf.save();
}
const newPage = dpi => { const c = canvasOf(8.2677 * dpi, 11.6929 * dpi), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); return c; };
// har card ek A4 page: front upar, back neeche (asli size)
function idPdf(items, mm, dpi = 200) {
  const [w, h] = mm.map(v => v / 25.4 * dpi);
  const pages = items.map(it => { const c = newPage(dpi); it.crops.forEach((img, i) => c.getContext('2d').drawImage(img, (c.width - w) / 2, dpi * .98 + i * (h + dpi * .42), w, h)); return c; });
  return pdfOf(pages, items.flatMap(it => it.originals));
}
// document A4 par; t = {s: size, r: ghumav, x, y}
function docPage(img, full, t = {s: 1, r: 0, x: 0, y: 0}, out = newPage(200)) {
  if (full && img.width > img.height) { const c = canvasOf(img.height, img.width), x = c.getContext('2d'); x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(img, 0, 0); img = c; }
  const g = out.getContext('2d'), W = out.width, H = out.height, mw = W * .973, mh = H * .981, k = Math.min(mw / img.width, mh / img.height);
  const w = full ? mw : img.width * k, h = full ? mh : img.height * k, s = t.s * (t.r % 2 ? Math.min(mw / h, mh / w) : 1);
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.save();
  g.translate(W / 2 + t.x / 100 * W, H / 2 + t.y / 100 * H); g.rotate(t.r * Math.PI / 2); g.drawImage(img, -w * s / 2, -h * s / 2, w * s, h * s); g.restore();
  return out;
}
function docPdf(items, full, dpi = 200) {
  return pdfOf(items.map(it => docPage(it.crop, full, it.t, newPage(dpi))), items.flatMap(it => [it.crop, it.original]));
}
// admin: A4 par chhota, bada, ghumana. Cancel par null
function placeOnA4(img, full, old) {
  return new Promise(done => {
    const t = {s: 1, r: 0, x: 0, y: 0, ...old}, box = document.createElement('div'); box.className = 'ed';
    const sl = (k, label, a, b, v) => `<label>${label}<input type="range" data-k="${k}" min="${a}" max="${b}" value="${v}"></label>`;
    box.innerHTML = '<b>A4 par size set karein</b><div class="stage"><canvas style="height:100%;width:100%;object-fit:contain"></canvas></div>' + sl('s', 'Chhota / Bada', 10, 130, t.s * 100) + sl('x', 'Daayein / Baayein', -40, 40, t.x) + sl('y', 'Upar / Neeche', -40, 40, t.y) + '<div class="row"><button class="danger">Cancel</button><button class="alt">Ghumayein</button><button>✓ Ho gaya</button></div>';
    const cv = box.querySelector('canvas'), page = newPage(100), [no, rot, ok] = box.querySelectorAll('button');
    cv.width = page.width; cv.height = page.height;
    const show = () => cv.getContext('2d').drawImage(docPage(img, full, t, page), 0, 0);
    box.querySelectorAll('input').forEach(i => i.oninput = () => { t[i.dataset.k] = i.dataset.k === 's' ? i.value / 100 : +i.value; show(); });
    rot.onclick = () => { t.r = (t.r + 1) % 4; show(); };
    no.onclick = () => { box.remove(); done(null); }; ok.onclick = () => { box.remove(); done(t); };
    document.body.append(box); show();
  });
}
