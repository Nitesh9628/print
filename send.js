// sabhi order pages ka common hissa: print setting, upload aur OTP
const fail = m => { err.textContent = m; err.hidden = !m; if (m) scrollTo(0, 0); };
common.innerHTML = `<div class="card"><h2>Print setting</h2><div class="tiles"><label><input type="radio" name="color" value="bw" checked><span>Black &amp; white</span></label><label><input type="radio" name="color" value="color"><span>Color</span></label></div>
<label>Copies<input type="number" id="copies" value="1" min="1" max="50" required></label>
<label>File kab delete ho<select id="del"><option value="0">Print hote hi</option><option value="15">15 minute</option><option value="60" selected>1 ghanta</option><option value="360">6 ghante</option><option value="1440">24 ghante</option></select></label>
<button id="btn">Get print</button></div>`;
// build() {file, name, pages} deta hai
function order(build) {
  f.onsubmit = async ev => {
    ev.preventDefault(); fail('');
    try {
      btn.disabled = true; btn.textContent = 'Upload ho raha hai…';
      const {file, name, pages = '1'} = await build();
      if (file.size > 10 * 1048576) throw Error('File 10 MB se badi hai.');
      if (await file.slice(0, 5).text() !== '%PDF-') throw Error('Sirf PDF file chalegi.');
      const path = crypto.randomUUID() + '.pdf';
      if ((await db.storage.from('pdfs').upload(path, file, {contentType: 'application/pdf'})).error) throw Error('Upload nahi hua. Internet check karke dobara karein.');
      const r = await db.rpc('create_job', {p_path: path, p_name: name, p_color: new FormData(f).get('color'), p_pages: pages, p_copies: +copies.value, p_minutes: +del.value});
      if (r.error) throw Error('OTP nahi bana. Counter par batayein.');
      f.innerHTML = '<div class="card slip"><p>Counter par ye OTP batayein</p><div class="otp"></div><p>Screenshot le lein.</p></div>';
      f.querySelector('.otp').textContent = r.data;
    } catch (e) { fail(e.message); btn.disabled = false; btn.textContent = 'Get print'; }
  };
}
