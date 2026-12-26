// page khulte hi dono AI model check karta hai; na hon to pehle download karwata hai
const MODELS = [
  {name: 'Background remover model', size: 178, cache: 'bg-model', url: 'https://huggingface.co/onnx-community/ISNet-ONNX/resolve/main/onnx/model.onnx'},
  {name: 'Unblur model', size: 170, cache: 'face-model', url: 'https://huggingface.co/openpixels-app/browser-models/resolve/main/gfpgan_1.4_w16.onnx'}
];
async function hasModel(m) { return !!await (await caches.open(m.cache)).match(m.url); }
async function getModel(m, progress) {
  const res = await fetch(m.url);
  if (!res.ok) throw Error('Server error ' + res.status);
  const total = +res.headers.get('content-length') || m.size * 1e6;
  let got = 0;
  const counter = new TransformStream({transform(chunk, out) { got += chunk.byteLength; progress(Math.min(1, got / total)); out.enqueue(chunk); }});
  // seedha browser storage mein likhta hai; beech mein toote to kuch save nahi hota
  await (await caches.open(m.cache)).put(m.url, new Response(res.body.pipeThrough(counter)));
}
async function modelsReady() {
  let missing;
  try { missing = []; for (const m of MODELS) if (!await hasModel(m)) missing.push(m); }
  catch (e) { return; } // is browser mein storage nahi hai; model zaroorat par download honge
  if (!missing.length) return;
  navigator.storage?.persist?.();
  return new Promise(done => {
    const box = document.createElement('div'); box.className = 'gate';
    box.innerHTML = '<div><h2><i class="fa-solid fa-cloud-arrow-down"></i> Download AI models</h2><p>This is needed only once. Keep this page open and stay connected to the internet.</p>' +
      missing.map(m => `<label>${m.name} (about ${m.size} MB) <b>0%</b><progress max="1" value="0"></progress></label>`).join('') +
      '<p class="err" hidden></p><button type="button" class="main">Download now</button><button type="button" class="alt" hidden>Continue without models</button></div>';
    document.body.append(box);
    const [start, skip] = box.querySelectorAll('button'), error = box.querySelector('.err'), rows = box.querySelectorAll('label');
    const finish = () => { box.remove(); done(); };
    skip.onclick = finish;
    start.onclick = async () => {
      start.disabled = true; start.textContent = 'Downloading…'; error.hidden = true;
      try {
        for (const [i, m] of missing.entries()) {
          const show = p => { rows[i].querySelector('b').textContent = Math.floor(p * 100) + '%'; rows[i].querySelector('progress').value = p; };
          if (!await hasModel(m)) await getModel(m, show);
          show(1);
        }
        finish();
      } catch (e) {
        error.textContent = 'Download failed: ' + e.message + '. Check the internet and free disk space, then try again.';
        error.hidden = false; skip.hidden = false; start.disabled = false; start.textContent = 'Try again';
      }
    };
  });
}
