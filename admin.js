pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
const cards = new Map(), files = new Map();
const say = t => { msg.textContent = t; msg.hidden = !t; };
const el = (tag, text, cls) => { const x = document.createElement(tag); x.textContent = text || ''; if (cls) x.className = cls; return x; };

// file ek hi baar download hoti hai, phir selected pages nikalte hain
function load(j) {
  if (!files.has(j.otp)) files.set(j.otp, (async () => {
    const d = await db.storage.from('pdfs').download(j.path);
    if (d.error) throw Error('File nahi khuli.');
    const src = await PDFLib.PDFDocument.load(await d.data.arrayBuffer()), n = src.getPageCount(), pick = [];
    for (const part of j.pages === 'all' ? ['1-' + n] : j.pages.split(',')) {
      const [a, b = a] = part.split('-').map(Number);
      if (a < 1 || b > n || a > b) throw Error(`Pages ${part} galat hai, file mein ${n} pages hain.`);
      for (let i = a; i <= b; i++) pick.push(i - 1);
    }
    const out = await PDFLib.PDFDocument.create();
    (await out.copyPages(src, pick)).forEach(p => out.addPage(p));
    return {total: n, selected: pick.length, bytes: await out.save()};
  })());
  return files.get(j.otp);
}
async function draw(bytes, scale, each) {
  const doc = await pdfjsLib.getDocument({data: bytes.slice(), isEvalSupported: false}).promise;
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i), v = page.getViewport({scale}), c = document.createElement('canvas');
    c.width = v.width; c.height = v.height;
    await page.render({canvasContext: c.getContext('2d'), viewport: v, intent: scale > 2 ? 'print' : 'display'}).promise;
    each(c);
  }
  await doc.destroy();
}
async function printJob(j) {
  const f = await load(j), imgs = [];
  say('Print taiyaar ho raha hai…');
  await draw(f.bytes, /^(ID-card|Document)/.test(j.name) ? 4 : 2.5, c => imgs.push(c.toDataURL('image/jpeg', .92)));
  sheet.replaceChildren();
  for (let k = 0; k < j.copies; k++) for (const s of imgs) { const im = new Image(); im.src = s; sheet.append(im); }
  await Promise.all([...sheet.children].map(im => im.decode()));
  say(''); window.print();
}
// poori screen wala PDF viewer
async function openViewer(j) {
  const f = await load(j), box = document.createElement('div'); box.className = 'vw';
  box.innerHTML = '<header><b></b><button>−</button><button>+</button><button>🖨 Print</button><button>⬇ Download</button><button class="x">✕ Close</button></header><div class="pages"></div>';
  box.querySelector('b').textContent = `OTP ${j.otp} | ${j.name}`;
  const [minus, plus, pr, dl, x] = box.querySelectorAll('button'), pages = box.querySelector('.pages');
  let zoom = 1;
  const size = () => pages.querySelectorAll('canvas').forEach(c => c.style.width = Math.min(850, pages.clientWidth - 32) * zoom + 'px');
  const key = e => { if (e.key === 'Escape') close(); };
  const close = () => { removeEventListener('keydown', key); document.body.style.overflow = ''; box.remove(); };
  minus.onclick = () => { zoom = Math.max(.5, zoom - .25); size(); };
  plus.onclick = () => { zoom = Math.min(3, zoom + .25); size(); };
  pr.onclick = () => printJob(j).catch(e => say(e.message));
  dl.onclick = () => download(j).catch(e => say(e.message));
  x.onclick = close; addEventListener('keydown', key);
  document.body.style.overflow = 'hidden'; document.body.append(box);
  await draw(f.bytes, 2, c => { pages.append(c); size(); });
}
async function download(j) {
  const out = await PDFLib.PDFDocument.create(), src = await PDFLib.PDFDocument.load((await load(j)).bytes);
  for (let k = 0; k < j.copies; k++) (await out.copyPages(src, src.getPageIndices())).forEach(p => out.addPage(p));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([await out.save()], {type: 'application/pdf'}));
  a.download = `print-${j.otp}.pdf`; document.body.append(a); a.click(); a.remove();
}
function card(j) {
  const [fileName, method, payer] = String(j.name).split('|');
  j.name = fileName;
  const passport = fileName === 'Passport-photos.pdf', due = el('h2', passport ? '💵 Payment: offline (counter par)' : 'Bill gin rahe hain…');
  const box = el('div', '', 'card job'), info = el('p', 'Pages gin rahe hain…'), view = el('div', '', 'view'), row = el('div', '', 'row');
  const btn = (parent, label, fn, cls) => {
    const b = el('button', label, cls); parent.append(b);
    b.onclick = async () => { b.disabled = true; say(''); try { await fn(); } catch (e) { say(e.message); } b.disabled = false; };
  };
  box.append(el('b', j.otp, 'big'), el('div', j.name),
    el('div', `${j.color === 'color' ? '🎨 COLOR' : '⚫ BLACK & WHITE'} | Copies: ${j.copies}`, 'tag'), due, info);
  btn(box, '👁 View (poori screen)', () => openViewer(j), 'alt');
  const isId = j.name.startsWith('ID-card'), full = j.name !== 'Document-fit.pdf';
  const size = (j.name.match(/([\d.]+)x([\d.]+)/) || [0, 85.6, 54]).slice(1).map(Number);
  if (isId || j.name.startsWith('Document')) {
    const N = +j.pages.split('-').pop(), fresh = j.name.startsWith('Documents');
    let state, source;
    const load2 = () => state ||= (async () => {
      const d = await db.storage.from('pdfs').download(j.path);
      if (d.error) throw Error('File nahi khuli.');
      const pg = [];
      source = new Uint8Array(await d.data.arrayBuffer());
      await draw(source, 1, c => pg.push(c));
      return Array.from({length: N}, (_, i) => isId
        ? {originals: [pg[N + 2 * i], pg[N + 2 * i + 1]], crops: null}
        : fresh ? {crop: pg[N + 2 * i], original: pg[N + 2 * i + 1]} : {crop: pg[N], original: pg[N]});
    })().catch(e => { state = null; throw e; });
    const rebuild = async items => {
      // jo ID card edit nahi hue unka page jaisa tha waisa rehta hai
      let made;
      if (isId) { // jo card edit nahi hue, unka page bina quality ghate copy hota hai
        const out = await PDFLib.PDFDocument.create(), old = await PDFLib.PDFDocument.load(source.slice());
        for (let i = 0; i < N; i++) {
          const it = items[i];
          const from = it.crops ? await PDFLib.PDFDocument.load(await idPdf([it], size, 300)) : old;
          out.addPage((await out.copyPages(from, [it.crops ? 0 : i]))[0]);
        }
        made = await out.save();
      } else made = await pdfOf(items.map(it => docPage(it.crop, full, it.t, newPage(300))), []);
      files.set(j.otp, Promise.resolve({total: N, selected: N, bytes: made}));
      await openViewer(j);
    };
    for (let i = 0; i < N; i++) {
      const no = N > 1 ? ` ${i + 1}` : '';
      if (!isId) btn(box, '📐 A4 size / Rotate' + no, async () => {
        const items = await load2(), t = await placeOnA4(items[i].crop, full, items[i].t);
        if (t) { items[i].t = t; await rebuild(items); }
      }, 'alt');
      btn(box, 'Crop / Rang edit' + no, async () => {
        const items = await load2(), it = items[i];
        if (isId) {
          const a = await cropper(it.originals[0], 'Front side', cardPx(size), true); if (!a) return;
          const z = await cropper(it.originals[1], 'Back side', cardPx(size), true); if (!z) return;
          it.crops = [a, z];
        } else {
          const a = await cropper(it.original, 'Document', full ? 'a4' : null, true); if (!a) return;
          it.crop = a;
        }
        await rebuild(items);
      }, 'alt');
    }
  }
  box.append(view, row);
  btn(row, '🖨 Print', () => printJob(j));
  btn(row, '⬇ Download', () => download(j));
  btn(box, j.after_print ? 'Print ho gaya (file delete)' : 'Delete', async () => {
    if (box.dataset.sure) { await remove([j]); await refresh(); }
    else { box.dataset.sure = 1; say('Pakka delete karna hai? Wahi button dobara dabayein.'); }
  }, 'danger');
  if (passport) {
    row.remove();
    const a = el('a', '🛂 Passport editor kholein (print yahan se)');
    a.href = 'passport-admin.html?otp=' + j.otp;
    a.style.cssText = 'display:block;margin-top:10px;padding:13px;border-radius:8px;text-align:center;font-weight:700;background:#1d4ed8;color:#fff;text-decoration:none';
    view.before(a);
  }
  if (!passport) load(j).then(f => {
    const bill = f.selected * j.copies * (j.color === 'color' ? 10 : 5);
    due.textContent = method === 'ONLINE' ? `📱 ONLINE ₹${bill} | Payment kiya: ${payer || 'naam nahi diya'} (PhonePe mein check karein)` : `💵 CASH lena hai: ₹${bill}`;
  }).catch(() => due.textContent = 'Bill nahi bana');
  load(j).then(f => info.textContent = `Print: ${j.pages === 'all' ? 'sabhi pages' : 'page ' + j.pages} (${f.selected} of ${f.total}) | Total sheets side: ${f.selected * j.copies}`)
    .catch(e => info.textContent = e.message);
  return box;
}
async function remove(rows) {
  if (!rows.length) return;
  const s = await db.storage.from('pdfs').remove(rows.map(r => r.path));
  if (s.error) throw Error('File delete nahi hui.');
  await db.from('jobs').delete().in('otp', rows.map(r => r.otp));
}
async function orphans() { // bina OTP wali adhoori uploads hatayein
  const jobs = await db.from('jobs').select('path'), all = await db.storage.from('pdfs').list('', {limit: 1000});
  if (jobs.error || all.error) return;
  const used = new Set(jobs.data.map(r => r.path));
  const old = all.data.filter(x => !used.has(x.name) && Date.now() - new Date(x.created_at) > 3600000).map(x => x.name);
  if (old.length) await db.storage.from('pdfs').remove(old);
}
function filter() { for (const [code, c] of cards) c.hidden = !code.includes(search.value.trim()); }
async function refresh() {
  const r = await db.from('jobs').select().order('expires');
  if (r.error) return say('List load nahi hui: ' + r.error.message);
  const live = r.data.filter(j => new Date(j.expires) > new Date());
  await remove(r.data.filter(j => !live.includes(j))).catch(e => say(e.message));
  const codes = new Set(live.map(j => j.otp));
  for (const [code, c] of cards) if (!codes.has(code)) { c.remove(); cards.delete(code); files.delete(code); }
  for (const j of live) if (!cards.has(j.otp)) { const c = card(j); cards.set(j.otp, c); list.prepend(c); }
  count.textContent = live.length ? `${live.length} file pending` : 'Abhi koi file nahi hai.';
  const color = live.filter(j => j.color === 'color').length;
  [live.length, color, live.length - color, live.reduce((t, j) => t + j.copies, 0)].forEach((v, i) => document.getElementById('n' + i).textContent = v);
  filter();
}
function show(on) { login.hidden = on; panel.hidden = !on; logout.hidden = !on; if (on) { orphans(); refresh(); setInterval(refresh, 10000); } }
search.oninput = filter;
shopname.textContent = SHOP;
logout.onclick = async () => { logout.disabled = true; await db.auth.signOut({scope: 'local'}); location.reload(); };
db.auth.getSession().then(r => show(!!r.data.session));
login.onsubmit = async e => {
  e.preventDefault();
  const r = await db.auth.signInWithPassword({email: user.value.trim().toLowerCase().replace(/[^a-z0-9]/g, '') + '@example.com', password: pass.value});
  say(r.error ? 'Login galat hai.' : ''); if (!r.error) show(true);
};
