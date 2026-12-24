// photo ko canvas banata hai (lambi side max 1600px)
async function photo(file) {
  let bm;
  try { bm = await createImageBitmap(file, {imageOrientation: 'from-image'}); }
  catch (e) { throw Error('Ye photo nahi khuli. JPG ya PNG photo chunein.'); }
  const k = Math.min(1, 1600 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
  c.width = bm.width * k; c.height = bm.height * k;
  c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
  return c;
}
// output ke (u,v) 0..1 ko photo ke 4 kono ke andar map karta hai
function mapper([p0, p1, p2, p3]) {
  const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dx3 = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, dy3 = p0.y - p1.y + p2.y - p3.y;
  const den = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
  return (u, v) => { const w = g * u + h * v + 1; return [
    ((p1.x - p0.x + g * p1.x) * u + (p3.x - p0.x + h * p3.x) * v + p0.x) / w,
    ((p1.y - p0.y + g * p1.y) * u + (p3.y - p0.y + h * p3.y) * v + p0.y) / w]; };
}
function warp(src, pts) {
  const W = 1011, H = 638, out = document.createElement('canvas'); out.width = W; out.height = H;
  const s = src.getContext('2d').getImageData(0, 0, src.width, src.height).data;
  const o = out.getContext('2d'), img = o.createImageData(W, H), map = mapper(pts);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
    let [a, b] = map(x / (W - 1), y / (H - 1));
    a = Math.max(0, Math.min(src.width - 1.001, a)); b = Math.max(0, Math.min(src.height - 1.001, b));
    const l = a | 0, t = b | 0, fx = a - l, fy = b - t, k = (t * src.width + l) * 4, r = src.width * 4;
    for (let c = 0; c < 3; c++) img.data[i + c] = (s[k + c] * (1 - fx) + s[k + 4 + c] * fx) * (1 - fy) + (s[k + r + c] * (1 - fx) + s[k + r + 4 + c] * fx) * fy;
    img.data[i + 3] = 255;
  }
  o.putImageData(img, 0, 0); return out;
}
// crop screen: cropped canvas deta hai, Cancel par null
function cropper(source, title) {
  return new Promise(done => {
    let src = source, pts, normal = false, held = -1;
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;background:#14213d;color:#fff;z-index:99;padding:10px;text-align:center;overflow:auto';
    box.innerHTML = '<b></b><p>Chaaron gol nishaan card ke kono par le jayein</p><canvas style="max-width:100%;max-height:60vh;touch-action:none"></canvas><button type="button" class="alt"></button><button type="button" class="alt">Ghumayein</button><button type="button" class="alt">Crop ho gaya</button><button type="button" class="alt">Cancel</button>';
    box.querySelector('b').textContent = title;
    const cv = box.querySelector('canvas'), g = cv.getContext('2d'), [mode, rot, ok, no] = box.querySelectorAll('button');
    const draw = () => {
      const r = cv.width / 40;
      g.drawImage(src, 0, 0); g.strokeStyle = '#00e0ff'; g.lineWidth = r / 4;
      g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.y)); g.closePath(); g.stroke();
      for (const p of pts) { g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.stroke(); }
      mode.textContent = normal ? 'Normal crop (perspective par badlein)' : 'Perspective crop (normal par badlein)';
    };
    const reset = () => {
      cv.width = src.width; cv.height = src.height;
      const a = src.width * .08, b = src.height * .08, c = src.width - a, d = src.height - b;
      pts = [{x: a, y: b}, {x: c, y: b}, {x: c, y: d}, {x: a, y: d}]; draw();
    };
    const at = e => { const r = cv.getBoundingClientRect(); return {x: Math.max(0, Math.min(cv.width, (e.clientX - r.left) * cv.width / r.width)), y: Math.max(0, Math.min(cv.height, (e.clientY - r.top) * cv.height / r.height))}; };
    cv.onpointerdown = e => { const p = at(e), d = pts.map(q => Math.hypot(q.x - p.x, q.y - p.y)); held = d.indexOf(Math.min(...d)); cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = e => {
      if (held < 0) return;
      const p = at(e); pts[held] = p;
      if (normal) { pts[held ^ 1].y = p.y; pts[3 - held].x = p.x; }
      draw();
    };
    cv.onpointerup = cv.onpointercancel = () => held = -1;
    mode.onclick = () => { normal = !normal; reset(); };
    rot.onclick = () => {
      const c = document.createElement('canvas'); c.width = src.height; c.height = src.width;
      const x = c.getContext('2d'); x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(src, 0, 0); src = c; reset();
    };
    ok.onclick = () => { box.remove(); done(warp(src, pts)); };
    no.onclick = () => { box.remove(); done(null); };
    document.body.append(box); reset();
  });
}
// page 1: A4 par asli size mein front upar, back neeche. Page 2-3: original photo (admin ke dobara crop ke liye)
async function idPdf(crops, originals) {
  const pdf = await PDFLib.PDFDocument.create(), a4 = pdf.addPage([595.28, 841.89]);
  const jpg = c => pdf.embedJpg(c.toDataURL('image/jpeg', .9));
  const w = 242.65, h = 153.07;
  for (let i = 0; i < 2; i++) a4.drawImage(await jpg(crops[i]), {x: (595.28 - w) / 2, y: 841.89 - 70 - h - i * (h + 30), width: w, height: h});
  for (const o of originals) pdf.addPage([o.width, o.height]).drawImage(await jpg(o), {x: 0, y: 0, width: o.width, height: o.height});
  return pdf.save();
}
