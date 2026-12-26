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
  try { p.cut = await BG.run(p.src); if (!p.bg) p.bg = '#ffffff'; bst.textContent = 'Background hat gaya.'; render(); }
  catch (e) { say(e.message); }
}
rem.onclick = () => removeBg(active);
modelFile.onchange = async () => BG.model(await modelFile.files[0].arrayBuffer());
function render() {
  list.innerHTML = '';
  people.forEach((p, i) => {
    const d = document.createElement('div'); d.className = 'card';
    d.innerHTML = `<h2>Person ${i + 1}</h2><canvas width="600" height="780" style="width:160px;border:1px solid #999"></canvas><div class="row"><button class="alt">Crop / Correction</button><button>AI background hatayein</button></div><div class="row"><button class="alt">Original download</button><button class="alt">Original par wapas</button></div><label>Bahar se background hata kar photo yahan dalein<input type="file" accept="image/*"></label><label>Background rang</label><div class="sw"></div><label>Kitni photo<input type="number" min="0" max="36" value="${p.copies}"></label><label>Naam<input></label><label>Date<input></label>`;
    const [edit, ai, down, back] = d.querySelectorAll('button'), [up, num, name, date] = d.querySelectorAll('input');
    paint(p, d.querySelector('canvas')); name.value = p.name; date.value = p.date;
    d.querySelector('.sw').append(swatches(p, render));
    edit.onclick = () => editPhoto(p, render); ai.onclick = () => removeBg(p); back.onclick = () => { p.cut = null; p.src = p.orig || p.src; render(); };
    const del = document.createElement('button'); del.className = 'danger'; del.textContent = 'Is photo ko hatayein'; del.onclick = () => { people.splice(i, 1); render(); }; d.append(del);
    down.onclick = () => { const a = document.createElement('a'); a.href = p.src.toDataURL('image/jpeg', .95); a.download = `person-${i + 1}.jpg`; a.click(); };
    up.onchange = async () => { try { p.cut = await photo(up.files[0]); render(); } catch (e) { say(e.message); } };
    num.onchange = () => { p.copies = Math.max(0, Math.min(36, Math.floor(num.value) || 0)); preview(); };
    name.onchange = () => { p.name = name.value; preview(); }; date.onchange = () => { p.date = date.value; preview(); };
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
