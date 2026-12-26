// background hatane wale AI worker ka code
const workerTag = document.createElement('script');
workerTag.id = 'workerCode'; workerTag.type = "text/js-worker";
workerTag.textContent = "\nconst CDN = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';\nconst MODEL = 'https://huggingface.co/onnx-community/ISNet-ONNX/resolve/main/onnx/model.onnx';\nimportScripts(CDN + 'ort.webgpu.min.js');\nort.env.wasm.wasmPaths = CDN;\nort.env.wasm.numThreads = 1;\nlet session = null, bytes = null, useGpu = true;\n\nasync function download() {\n  let cache = null;\n  try {\n    cache = await caches.open('bg-model');\n    const hit = await cache.match(MODEL);\n    if (hit) return new Uint8Array(await hit.arrayBuffer());\n  } catch (e) {}\n  const res = await fetch(MODEL);\n  if (!res.ok) throw new Error('Model download fail: ' + res.status);\n  const total = +res.headers.get('content-length') || 178e6;\n  const reader = res.body.getReader(), parts = [];\n  let got = 0;\n  for (;;) {\n    const { done, value } = await reader.read();\n    if (done) break;\n    parts.push(value); got += value.length;\n    postMessage({ progress: Math.min(1, got / total) });\n  }\n  const blob = new Blob(parts);\n  try { if (cache) await cache.put(MODEL, new Response(blob)); } catch (e) {}\n  return new Uint8Array(await blob.arrayBuffer());\n}\n\nasync function createSession() {\n  if (useGpu) {\n    try {\n      if (!navigator.gpu || !(await navigator.gpu.requestAdapter())) throw 0;\n      return await ort.InferenceSession.create(bytes, { executionProviders: ['webgpu'] });\n    } catch (e) { useGpu = false; }\n  }\n  return ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] });\n}\n\nasync function run(input) {\n  if (!session) session = await createSession();\n  const feeds = { [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, 1024, 1024]) };\n  const out = await session.run(feeds);\n  return out[session.outputNames[0]].data;\n}\n\nonmessage = async ({ data }) => {\n  try {\n    if (data.model) { bytes = new Uint8Array(data.model); session = null; postMessage({ modelReady: true }); return; }\n    if (!bytes) bytes = await download();\n    postMessage({ status: 'Background hata rahe hain...' });\n    let mask;\n    try { mask = await run(data.input.slice()); }\n    catch (e) {\n      if (!useGpu) throw e;\n      useGpu = false; session = null;      // GPU fail -> CPU\n      mask = await run(data.input.slice());\n    }\n    const copy = new Float32Array(mask);\n    postMessage({ mask: copy, gpu: useGpu }, [copy.buffer]);\n  } catch (e) {\n    postMessage({ error: String(e.message || e), noModel: !bytes });\n  }\n};\n";
document.body.append(workerTag);

let people = [], sheets = [], cur = 0, busy = false, repairFrame, detector;
const EDITOR_EN = {'Photo khiskayein, chehra beech mein rakhein':'Drag the photo and keep the face in the centre','Seedha karein':'Straighten','Ghumayein':'Rotate','Ho gaya':'Done'};
const say = t => { msg.textContent = t; msg.hidden = !t; };
const preview = () => { sheets = makeSheets(people, {border: +border.value, gap: +gap.value}); prev.replaceChildren(...sheets); total.textContent = sheets.length ? `${people.reduce((t, p) => t + p.copies, 0)} photos on ${sheets.length} page(s)` : 'No photos yet'; };
border.oninput = gap.oninput = preview;
function openEditor(p) {
  return new Promise(done => {
    editPhoto(p, done);
    const walk = document.createTreeWalker(document.querySelector('.ed'), NodeFilter.SHOW_TEXT);
    for (let t; (t = walk.nextNode());) for (const [a, b] of Object.entries(EDITOR_EN)) t.nodeValue = t.nodeValue.replace(a, b);
  });
}
async function removeBg(p) {
  say(''); Ring.set('Removing background…');
  let downloading = false;
  const watch = setInterval(() => {
    if (!bpr.hidden) { downloading = true; Ring.set('Downloading AI model', bpr.value); }
    else if (downloading) { downloading = false; Ring.set('Removing background…'); }
  }, 300);
  try { p.cut = await BG.run(p.src); p.cutOrig = null; p.sharp = 0; if (!p.bg) p.bg = '#ffffff'; render(); Ring.done(); }
  catch (e) { Ring.hide(); say('Background removal failed. Check your internet connection.'); }
  finally { clearInterval(watch); }
}
rem.onclick = () => people[cur] && removeBg(people[cur]);
modelFile.onchange = async () => BG.model(await modelFile.files[0].arrayBuffer());

// eyes and mouth are found automatically; if that fails, tap them yourself
async function findFace(img) {
  try {
    if (!detector) {
      const base = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
      const v = await import(base + '/vision_bundle.mjs');
      detector = await v.FaceDetector.createFromOptions(await v.FilesetResolver.forVisionTasks(base + '/wasm'), {baseOptions: {modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite'}, runningMode: 'IMAGE'});
    }
    const k = detector.detect(img).detections[0].keypoints;
    const eyes = [k[0], k[1]].sort((a, b) => a.x - b.x);
    return [eyes[0], eyes[1], k[3]].map(q => [q.x, q.y]);
  } catch (e) { return null; }
}
function tapFace(img) {
  return new Promise(done => {
    const box = document.createElement('div'), cv = canvasOf(img.width, img.height), pts = [];
    box.className = 'ed';
    box.innerHTML = '<b></b><div class="stage"></div><button class="danger">Cancel</button>';
    const title = box.querySelector('b'), ask = () => title.textContent = 'Tap the ' + ['eye on the left', 'eye on the right', 'middle of the lips'][pts.length];
    cv.getContext('2d').drawImage(img, 0, 0); cv.style.cssText = 'max-width:100%;max-height:100%;cursor:crosshair';
    box.querySelector('.stage').append(cv);
    cv.onclick = e => {
      const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, g = cv.getContext('2d');
      pts.push([x, y]); g.fillStyle = '#22d3ee'; g.beginPath(); g.arc(x * cv.width, y * cv.height, cv.width / 90, 0, 7); g.fill();
      if (pts.length === 3) { box.remove(); done(pts); } else ask();
    };
    box.querySelector('button').onclick = () => { box.remove(); done(null); };
    document.body.append(box); ask();
  });
}
// repair.html runs hidden in the background, so the admin stays on this page
function loadRepair() {
  return repairFrame ||= new Promise((ok, no) => {
    const f = document.createElement('iframe');
    f.src = 'repair.html'; f.tabIndex = -1; f.style.cssText = 'position:fixed;left:-9999px;top:0;width:500px;height:700px';
    f.onload = () => {
      const w = f.contentWindow;
      if (!w.document.getElementById('file')) { repairFrame = null; f.remove(); return no(Error('repair.html was not found. Upload it to the same folder.')); }
      for (const name of ['strip', 'step']) { const old = w[name]; w[name] = (t, p) => { old(t, p); if (busy && (name === 'step' || p !== undefined)) Ring.set(p === undefined ? 'Unblurring photo…' : 'Downloading AI model (170 MB)', p); }; }
      ok(w);
    };
    document.body.append(f);
  });
}
async function unblur(p) {
  say('');
  const points = await findFace(p.src) || await tapFace(p.src);
  if (!points) return;
  busy = true; Ring.set('Unblurring photo…');
  try {
    const w = await loadRepair(), $w = id => w.document.getElementById(id), dt = new w.DataTransfer();
    const blob = await new Promise(r => p.src.toBlob(r, 'image/jpeg', .95));
    w.eval('src = null');
    dt.items.add(new w.File([blob], 'photo.jpg', {type: 'image/jpeg'}));
    $w('file').files = dt.files; $w('file').dispatchEvent(new w.Event('change'));
    for (let i = 0; !w.eval('src && src.width'); i++) { if (i > 100) throw Error('Could not read the photo.'); await new Promise(r => setTimeout(r, 100)); }
    $w('res').hidden = true; $w('msg').textContent = '';
    w.eval(`pts = ${JSON.stringify(points)}.map(q => [q[0] * src.width, q[1] * src.height])`);
    await $w('run').onclick();
    if ($w('res').hidden) throw Error('Unblur failed. Check the internet connection and try again.');
    $w('warm').value = 0; $w('sat').value = 0; $w('mix').value = 80;
    w.eval('showOld = false; render()');
    const out = $w('out'), copy = canvasOf(out.width, out.height);
    copy.getContext('2d').drawImage(out, 0, 0);
    p.orig0 = p.orig0 || p.orig || p.src; p.orig = p.src = copy; p.cut = p.cutOrig = null; p.sharp = 0;
    render(); Ring.done(); say('Done. Check that the face still looks like the person. If not, press Revert.');
  } catch (e) { Ring.hide(); say(e.message); }
  busy = false;
}

function autoEnhance(p) {
  const px = p.src.getContext('2d').getImageData(0, 0, p.src.width, p.src.height).data, hist = new Array(256).fill(0);
  for (let k = 0; k < px.length; k += 4) hist[Math.round(.3 * px[k] + .59 * px[k + 1] + .11 * px[k + 2])]++;
  const at = part => { let sum = 0, v = 0; while (v < 255 && (sum += hist[v]) < part * px.length / 4) v++; return v; };
  const lo = at(.01), hi = at(.99);
  p.e.con = Math.round(Math.max(0, Math.min(30, (220 / Math.max(1, hi - lo) - 1) * 100)));
  p.e.bri = Math.round(Math.max(-30, Math.min(30, 128 - (lo + hi) / 2)));
  render();
}
function sharpen(p, value) {
  p.sharp = value;
  const run = img => adjust(img, {mode: 'orig', color: '#000000', bright: 0, contrast: 0, sat: 0, high: 0, sharp: value});
  p.orig = p.orig || p.src; p.src = run(p.orig);
  if (p.cut) { p.cutOrig = p.cutOrig || p.cut; p.cut = run(p.cutOrig); }
  render();
}
const BGS = [['', 'As it is'], ['#ffffff', 'White'], ['#1e6fd9', 'Blue'], ['#8fd0f5', 'Sky blue'], ['#d62828', 'Red'], ['#d9d9d9', 'Grey'], ['#1b7f4b', 'Green']];
function render() {
  cur = Math.max(0, Math.min(cur, people.length - 1));
  const p = people[cur];
  work.hidden = !p; empty.hidden = !!p;
  thumbs.replaceChildren(...people.map((q, i) => {
    const c = paint(q); c.className = i === cur ? 'on' : ''; c.title = 'Person ' + (i + 1); c.onclick = () => { cur = i; render(); };
    return c;
  }));
  preview();
  if (!p) return;
  paint(p, big);
  swatch.replaceChildren(...BGS.map(([c, label]) => {
    const b = document.createElement('button'); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label);
    b.className = (c ? '' : 'none') + ((p.bg || '') === c ? ' on' : ''); b.style.background = c;
    b.onclick = () => { p.bg = c; render(); }; return b;
  }));
  const own = document.createElement('input'); own.type = 'color'; own.title = 'Custom colour'; own.value = p.bg || '#ffffff'; own.onchange = () => { p.bg = own.value; render(); };
  swatch.append(own);
  copies.value = p.copies; pname.value = p.name; pdate.value = p.date; sharp.value = p.sharp || 0;
}
const on = (id, fn) => document.getElementById(id).onclick = () => people[cur] && fn(people[cur]);
on('crop', p => openEditor(p).then(render));
on('bgr', removeBg);
on('fix', unblur);
on('auto', autoEnhance);
on('down', p => { const a = document.createElement('a'); a.href = p.src.toDataURL('image/jpeg', .95); a.download = `person-${cur + 1}.jpg`; a.click(); });
on('back', p => { p.cut = p.cutOrig = null; p.sharp = 0; p.src = p.orig0 || p.orig || p.src; p.orig = p.orig0 = null; p.e = {...DEF}; say(''); render(); });
on('del', () => { people.splice(cur, 1); render(); });
sharp.onchange = () => sharpen(people[cur], +sharp.value);
upl.onchange = async () => { try { const p = people[cur]; p.cut = await photo(upl.files[0]); p.cutOrig = null; p.sharp = 0; render(); } catch (e) { say('Could not open that photo.'); } upl.value = ''; };
copies.onchange = () => { people[cur].copies = Math.max(0, Math.min(36, Math.floor(copies.value) || 0)); render(); };
pname.onchange = () => { people[cur].name = pname.value; render(); };
pdate.onchange = () => { people[cur].date = pdate.value; render(); };
pick.onchange = async () => {
  say('');
  for (const file of [...pick.files]) {
    try {
      const p = {src: await photo(file), e: {...DEF}, copies: 6, bg: '#ffffff', name: '', date: ''};
      people.push(p); cur = people.length - 1;
      await openEditor(p); render();
    } catch (e) { say(`Could not open ${file.name}. Use a JPG or PNG photo.`); }
  }
  pick.value = '';
};
print.onclick = async () => {
  if (!sheets.length) return say('Add a photo first.');
  sheet.replaceChildren(...sheets.map(s => { const im = new Image(); im.src = s.toDataURL('image/jpeg', .95); return im; }));
  await Promise.all([...sheet.children].map(im => im.decode())); window.print();
};
dl.onclick = async () => {
  if (!sheets.length) return say('Add a photo first.');
  const pdf = await PDFLib.PDFDocument.create();
  for (const s of sheets) pdf.addPage([595.28, 841.89]).drawImage(await jpg(pdf, s), {x: 0, y: 0, width: 595.28, height: 841.89});
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([await pdf.save()], {type: 'application/pdf'})); a.download = 'passport-photos.pdf'; a.click();
};
// passport-admin.html?otp=... : customer ka order isi editor mein khulta hai
async function loadOrder() {
  const code = new URLSearchParams(location.search).get('otp');
  if (!code) return;
  Ring.set('Opening customer order…');
  try {
    const r = await db.from('jobs').select().eq('otp', code).maybeSingle();
    if (!r.data) throw Error('Order not found. It may have been deleted or expired.');
    const f = await db.storage.from('pdfs').download(r.data.path);
    if (f.error) throw Error('Could not open the order file.');
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const bytes = new Uint8Array(await f.data.arrayBuffer()), info = JSON.parse((await PDFLib.PDFDocument.load(bytes.slice(), {updateMetadata: false})).getSubject());
    const doc = await pdfjsLib.getDocument({data: bytes, isEvalSupported: false}).promise;
    for (let i = 0; i < info.people.length; i++) {
      const page = await doc.getPage(info.n + i + 1), v = page.getViewport({scale: 1}), c = canvasOf(v.width, v.height);
      await page.render({canvasContext: c.getContext('2d'), viewport: v}).promise;
      const q = info.people[i];
      people.push({src: c, e: {...DEF, ...q.e}, copies: +q.copies || 0, bg: /^#[0-9a-f]{6}$/i.test(q.bg) ? q.bg : '', name: String(q.name || ''), date: String(q.date || '')});
    }
    border.value = info.opt.border; gap.value = info.opt.gap; cur = 0; render(); Ring.done();
  } catch (e) { Ring.hide(); say(e.message); }
}
db.auth.getSession().then(async r => { if (r.data.session) { await modelsReady(); app.hidden = false; render(); await loadOrder(); } else say('Please log in on the admin panel first.'); });
