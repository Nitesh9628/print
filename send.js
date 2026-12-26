// sabhi order pages ka common hissa: print setting, upload aur OTP
const fail = m => { err.textContent = m; err.hidden = !m; if (m) scrollTo(0, 0); };
common.innerHTML = `<div class="card"><h2>Print setting</h2><div class="tiles"><label><input type="radio" name="color" value="bw" checked><span>Black &amp; white</span></label><label><input type="radio" name="color" value="color"><span>Color</span></label></div>
<label>Copies<input type="number" id="copies" value="1" min="1" max="50" required></label>
<label>File kab delete ho<select id="del"><option value="0">Print hote hi</option><option value="15">15 minute</option><option value="60" selected>1 ghanta</option><option value="360">6 ghante</option><option value="1440">24 ghante</option></select></label>
<button id="btn">Get print</button></div>`;
// ---------- payment ----------
const RATE = {bw: 5, color: 10}, UPI = '9628238452.wallet@phonepe', PAYEE = 'Nitesh Kumar';
const lib = (url, ready) => ready() ? Promise.resolve() : new Promise((ok, no) => { const t = document.createElement('script'); t.src = url; t.onload = ok; t.onerror = () => no(Error('Internet check karke page dobara kholein.')); document.head.append(t); });
btn.insertAdjacentHTML('beforebegin', `<h2 id="bill"></h2><label>Payment kaise karenge</label><div class="tiles"><label><input type="radio" name="pay" value="CASH" checked><span>💵 Cash (counter par)</span></label><label><input type="radio" name="pay" value="ONLINE"><span>📱 Online UPI</span></label></div>
<div id="upi" hidden style="text-align:center"><div id="qr" style="background:#fff;padding:14px;width:248px;margin:12px auto"></div><b></b><p>${PAYEE}<br>${UPI}</p><a id="paylink" style="font-weight:800">UPI app se pay karein</a><label>Jiske naam se online payment kiya hai, uska naam likhein<input id="payer" maxlength="30" autocomplete="name"></label></div>`);
let pdfPages = null, amount = 0, turn = 0;
// PDF page par chune hue pages ginta hai; document aur ID card hamesha 1 page
async function countPages() {
  const input = document.getElementById('file');
  if (!input) return window.pageCount ? pageCount() : 1;
  const list = input.files;
  if (!list.length) return 0;
  if (!pdfPages || pdfPages.list !== list) {
    await lib('https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js', () => window.PDFLib);
    try {
      let file = list[0], n = 0;
      const all = list.length > 1 ? await PDFLib.PDFDocument.create() : null;
      for (const x of list) {
        const src = await PDFLib.PDFDocument.load(await x.arrayBuffer(), {ignoreEncryption: !all});
        n += src.getPageCount();
        if (all) (await all.copyPages(src, src.getPageIndices())).forEach(pg => all.addPage(pg));
      }
      if (all) file = new Blob([await all.save()], {type: 'application/pdf'});
      pdfPages = {list, n, file, name: list.length > 1 ? `${list.length}-PDF-files.pdf` : list[0].name};
    } catch (e) { throw Error('PDF nahi khuli. Password wali file ko alag se bhejein.'); }
  }
  const p = document.getElementById('pages').value.replace(/\s/g, ''), n = pdfPages.n;
  if (!p) return n;
  if (!/^\d+(-\d+)?(,\d+(-\d+)?)*$/.test(p)) throw Error('Pages aise likhein: 1-3,5');
  return p.split(',').reduce((t, part) => {
    const [a, b = a] = part.split('-').map(Number);
    if (a < 1 || b > n || a > b) throw Error(`File mein ${n} pages hain, "${part}" galat hai.`);
    return t + b - a + 1;
  }, 0);
}
async function refreshBill() {
  const me = ++turn, data = new FormData(f), color = data.get('color'), online = data.get('pay') === 'ONLINE';
  upi.hidden = !online;
  try {
    const n = await countPages(), c = Math.max(1, Math.min(50, Math.floor(copies.value) || 1));
    if (me !== turn) return;
    amount = n * c * RATE[color];
    bill.textContent = n ? `Bill: ₹${amount} (${n} page × ${c} copy × ₹${RATE[color]})` : `B&W ₹${RATE.bw}, Color ₹${RATE.color} per page`;
    fail('');
    if (online && amount) {
      const link = `upi://pay?pa=${UPI}&pn=${encodeURIComponent(PAYEE)}&am=${amount}.00&cu=INR`;
      await lib('https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js', () => window.QRCode);
      if (me !== turn) return;
      qr.innerHTML = ''; new QRCode(qr, {text: link, width: 220, height: 220});
      paylink.href = link; upi.querySelector('b').textContent = `₹${amount} pay karein`;
    } else { qr.innerHTML = ''; paylink.removeAttribute('href'); upi.querySelector('b').textContent = 'Pehle file chunein'; }
  } catch (e) { if (me === turn) { amount = 0; bill.textContent = 'Bill nahi bana'; qr.innerHTML = ''; paylink.removeAttribute('href'); fail(e.message); } }
}
// build() {file, name, pages} deta hai
function order(build) {
  f.addEventListener('change', refreshBill); copies.addEventListener('input', refreshBill); refreshBill();
  f.onsubmit = async ev => {
    ev.preventDefault(); fail('');
    try {
      btn.disabled = true; btn.textContent = 'Upload ho raha hai…';
      const {file, name, pages = '1'} = await build();
      const method = new FormData(f).get('pay'), ref = method === 'ONLINE' ? payer.value.replace(/\|/g, ' ').trim() : '';
      await refreshBill();
      if (!amount) throw Error('Bill nahi bana, file dobara chunein.');
      if (method === 'ONLINE' && ref.length < 2) throw Error('Pehle payment karein, phir payment karne wale ka naam likhein.');
      const total = amount;
      if (file.size > 10 * 1048576) throw Error('File 10 MB se badi hai.');
      if (await file.slice(0, 5).text() !== '%PDF-') throw Error('Sirf PDF file chalegi.');
      const path = crypto.randomUUID() + '.pdf';
      if ((await db.storage.from('pdfs').upload(path, file, {contentType: 'application/pdf'})).error) throw Error('Upload nahi hua. Internet check karke dobara karein.');
      const r = await db.rpc('create_job', {p_path: path, p_name: `${name.replace(/\|/g, ' ').slice(0, 80)}|${method}|${ref}`, p_color: new FormData(f).get('color'), p_pages: pages, p_copies: +copies.value, p_minutes: +del.value});
      if (r.error) throw Error('OTP nahi bana. Counter par batayein.');
      window.saveOtp?.(r.data, +del.value);
      f.innerHTML = '<div class="card slip"><p>Counter par ye OTP batayein</p><div class="otp"></div><h2 class="due"></h2><p>Screenshot le lein.</p></div>';
      f.querySelector('.due').textContent = method === 'CASH' ? `₹${total} counter par cash dein` : `₹${total} online. Counter par payment dikhayein.`;
      f.querySelector('.otp').textContent = r.data;
    } catch (e) { fail(e.message); btn.disabled = false; btn.textContent = 'Get print'; }
  };
}
