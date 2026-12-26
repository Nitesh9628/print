// background hatane wale AI worker ka code
const workerTag = document.createElement('script');
workerTag.id = 'workerCode'; workerTag.type = "text/js-worker";
workerTag.textContent = "\nconst CDN = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';\nconst MODEL = 'https://huggingface.co/onnx-community/ISNet-ONNX/resolve/main/onnx/model.onnx';\nimportScripts(CDN + 'ort.webgpu.min.js');\nort.env.wasm.wasmPaths = CDN;\nort.env.wasm.numThreads = 1;\nlet session = null, bytes = null, useGpu = true;\n\nasync function download() {\n  let cache = null;\n  try {\n    cache = await caches.open('bg-model');\n    const hit = await cache.match(MODEL);\n    if (hit) return new Uint8Array(await hit.arrayBuffer());\n  } catch (e) {}\n  const res = await fetch(MODEL);\n  if (!res.ok) throw new Error('Model download fail: ' + res.status);\n  const total = +res.headers.get('content-length') || 178e6;\n  const reader = res.body.getReader(), parts = [];\n  let got = 0;\n  for (;;) {\n    const { done, value } = await reader.read();\n    if (done) break;\n    parts.push(value); got += value.length;\n    postMessage({ progress: Math.min(1, got / total) });\n  }\n  const blob = new Blob(parts);\n  try { if (cache) await cache.put(MODEL, new Response(blob)); } catch (e) {}\n  return new Uint8Array(await blob.arrayBuffer());\n}\n\nasync function createSession() {\n  if (useGpu) {\n    try {\n      if (!navigator.gpu || !(await navigator.gpu.requestAdapter())) throw 0;\n      return await ort.InferenceSession.create(bytes, { executionProviders: ['webgpu'] });\n    } catch (e) { useGpu = false; }\n  }\n  return ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] });\n}\n\nasync function run(input) {\n  if (!session) session = await createSession();\n  const feeds = { [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, 1024, 1024]) };\n  const out = await session.run(feeds);\n  return out[session.outputNames[0]].data;\n}\n\nonmessage = async ({ data }) => {\n  try {\n    if (data.model) { bytes = new Uint8Array(data.model); session = null; postMessage({ modelReady: true }); return; }\n    if (!bytes) bytes = await download();\n    postMessage({ status: 'Background hata rahe hain...' });\n    let mask;\n    try { mask = await run(data.input.slice()); }\n    catch (e) {\n      if (!useGpu) throw e;\n      useGpu = false; session = null;      // GPU fail -> CPU\n      mask = await run(data.input.slice());\n    }\n    const copy = new Float32Array(mask);\n    postMessage({ mask: copy, gpu: useGpu }, [copy.buffer]);\n  } catch (e) {\n    postMessage({ error: String(e.message || e), noModel: !bytes });\n  }\n};\n";
document.body.append(workerTag);

pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
let people = [], sheets = [], active;
const say = t => { msg.textContent = t; msg.hidden = !t; };
const preview = () => { sheets = makeSheets(people, {border: +border.value, gap: +gap.value}); prev.replaceChildren(...sheets); };
border.onchange = gap.onchange = preview;
async function removeBg(p) {
  active = p; say('');
  Ring.set('Background hata rahe hain…');
  let downloading = false;
  const watch = setInterval(() => {
    if (!bpr.hidden) { downloading = true; Ring.set('AI model download ho raha hai', bpr.value); }
    else if (downloading) { downloading = false; Ring.set('Background hata rahe hain…'); }
  }, 300);
  try { p.cut = await BG.run(p.src); p.cutOrig = null; p.sharp = 0; if (!p.bg) p.bg = '#ffffff'; bst.textContent = 'Background hat gaya.'; render(); Ring.done(); }
  catch (e) { Ring.hide(); say(e.message); }
  finally { clearInterval(watch); }
}
rem.onclick = () => removeBg(active);
modelFile.onchange = async () => BG.model(await modelFile.files[0].arrayBuffer());
// repair.html ko poori screen par kholta hai aur result wapas leta hai
function repair(p) {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;z-index:50;background:#0f172a;display:flex;flex-direction:column';
  box.innerHTML = '<div class="row" style="padding:0 8px 8px"><button class="danger">Band karein</button><button>✓ Passport mein lagayein</button></div><iframe src="repair.html" title="Face clean" style="flex:1;border:0;width:100%;background:#fff"></iframe>';
  const [no, use] = box.querySelectorAll('button'), frame = box.querySelector('iframe');
  frame.onload = () => p.src.toBlob(b => {
    const w = frame.contentWindow, dt = new w.DataTransfer(), input = w.document.getElementById('file');
    dt.items.add(new w.File([b], 'photo.jpg', {type: 'image/jpeg'}));
    input.files = dt.files; input.dispatchEvent(new w.Event('change'));
  }, 'image/jpeg', .95);
  no.onclick = () => box.remove();
  use.onclick = () => {
    const w = frame.contentWindow;
    if (w.document.getElementById('res').hidden) return alert('Pehle clean poora hone dein.');
    w.eval('showOld = false; render()');
    const c = w.document.getElementById('out'), copy = canvasOf(c.width, c.height);
    copy.getContext('2d').drawImage(c, 0, 0);
    if (!confirm('Chehra customer ke asli chehre jaisa hi hai? Alag lage to Cancel dabayein.')) return;
    p.orig0 = p.orig0 || p.orig || p.src; p.orig = p.src = copy; p.cut = p.cutOrig = null; p.sharp = 0; box.remove(); render();
  };
  document.body.append(box);
}
function render() {
  list.innerHTML = '';
  people.forEach((p, i) => {
    const d = document.createElement('div'); d.className = 'card';
    d.innerHTML = `<h2><i class="fa-solid fa-user"></i> Person ${i + 1}</h2><canvas width="600" height="780" style="width:160px;border:1px solid #999"></canvas><div class="row"><button class="alt"><i class="fa-solid fa-crop-simple"></i> Crop / Correction</button><button><i class="fa-solid fa-wand-magic-sparkles"></i> AI background hatayein</button></div><div class="row"><button class="alt"><i class="fa-solid fa-download"></i> Original download</button><button class="alt"><i class="fa-solid fa-rotate-left"></i> Original par wapas</button></div><label>Bahar se background hata kar photo yahan dalein<input type="file" accept="image/*"></label><label>Background rang</label><div class="sw"></div><label>Kitni photo<input type="number" min="0" max="36" value="${p.copies}"></label><label>Naam<input></label><label>Date<input></label>`;
    const [edit, ai, down, back] = d.querySelectorAll('button'), [up, num, name, date] = d.querySelectorAll('input');
    paint(p, d.querySelector('canvas')); name.value = p.name; date.value = p.date;
    d.querySelector('.sw').append(swatches(p, render));
    edit.onclick = () => editPhoto(p, render); ai.onclick = () => removeBg(p); back.onclick = () => { p.cut = p.cutOrig = null; p.sharp = 0; p.src = p.orig0 || p.orig || p.src; p.orig = p.orig0 = null; render(); };
    const del = document.createElement('button'); del.className = 'danger'; del.innerHTML = '<i class="fa-solid fa-trash"></i> Is photo ko hatayein'; del.onclick = () => { people.splice(i, 1); render(); }; d.append(del);
    down.onclick = () => { const a = document.createElement('a'); a.href = p.src.toDataURL('image/jpeg', .95); a.download = `person-${i + 1}.jpg`; a.click(); };
    up.onchange = async () => { try { p.cut = await photo(up.files[0]); p.cutOrig = null; p.sharp = 0; render(); } catch (e) { say(e.message); } };
    num.onchange = () => { p.copies = Math.max(0, Math.min(36, Math.floor(num.value) || 0)); preview(); };
    name.onchange = () => { p.name = name.value; preview(); }; date.onchange = () => { p.date = date.value; preview(); };
    // sirf kinare tez karta hai, chehra naya nahi banata
    const blur = document.createElement('label'); blur.textContent = 'Dhundhlapan kam karein (sharp)';
    const range = document.createElement('input'); range.type = 'range'; range.min = 0; range.max = 150; range.value = p.sharp || 0;
    range.onchange = () => {
      p.sharp = +range.value;
      const sharpen = img => adjust(img, {mode: 'orig', color: '#000000', bright: 0, contrast: 0, sat: 0, high: 0, sharp: p.sharp});
      p.orig = p.orig || p.src; p.src = sharpen(p.orig);
      if (p.cut) { p.cutOrig = p.cutOrig || p.cut; p.cut = sharpen(p.cutOrig); }
      render();
    };
    blur.append(range); d.querySelector('.row').before(blur);
    // ek click: roshni/contrast barabar aur halka sharp, chehre mein kuch naya nahi
    const auto = document.createElement('button'); auto.textContent = '✨ Auto सुधार';
    auto.onclick = () => {
      const x = (p.orig || p.src).getContext('2d'), px = x.getImageData(0, 0, p.src.width, p.src.height).data, hist = new Array(256).fill(0);
      for (let k = 0; k < px.length; k += 4) hist[Math.round(.3 * px[k] + .59 * px[k + 1] + .11 * px[k + 2])]++;
      const at = part => { let sum = 0, v = 0; while (v < 255 && (sum += hist[v]) < part * px.length / 4) v++; return v; };
      const lo = at(.01), hi = at(.99);
      p.e.con = Math.round(Math.max(0, Math.min(30, (220 / Math.max(1, hi - lo) - 1) * 100)));
      p.e.bri = Math.round(Math.max(-30, Math.min(30, 128 - (lo + hi) / 2)));
      range.value = 40; range.onchange();
    };
    blur.after(auto);
    const clean = document.createElement('button'); clean.className = 'alt'; clean.innerHTML = '<i class="fa-solid fa-face-smile"></i> Face clean karein (AI)';
    clean.onclick = () => repair(p); blur.before(clean);
    list.append(d);
  });
  preview();
}
print.onclick = async () => {
  sheet.replaceChildren(...sheets.map(s => { const im = new Image(); im.src = s.toDataURL('image/jpeg', .95); return im; }));
  await Promise.all([...sheet.children].map(im => im.decode())); window.print();
};
dl.onclick = async () => {
  const pdf = await PDFLib.PDFDocument.create();
  for (const s of sheets) pdf.addPage([595.28, 841.89]).drawImage(await jpg(pdf, s), {x: 0, y: 0, width: 595.28, height: 841.89});
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([await pdf.save()], {type: 'application/pdf'})); a.download = 'passport-photos.pdf'; a.click();
};
pick.onchange = async () => {
  say('');
  for (const file of [...pick.files]) {
    try {
      const p = {src: await photo(file), e: {...DEF}, copies: 6, bg: '#ffffff', name: '', date: ''};
      people.push(p);
      await new Promise(done => editPhoto(p, done));
      render();
    } catch (e) { say(e.message); }
  }
  pick.value = '';
};
db.auth.getSession().then(r => { if (r.data.session) { start.hidden = false; preview(); } else say('Pehle admin panel mein login karein.'); });
