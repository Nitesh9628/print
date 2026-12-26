// ग्राहक के phone में OTP सेव रखता है (file के हटने के समय तक)
function readOtps() {
  try { return JSON.parse(localStorage.getItem('myOtps') || '[]').filter(o => o.until > Date.now()); }
  catch (e) { return []; }
}
function writeOtps(list) { try { localStorage.setItem('myOtps', JSON.stringify(list)); return true; } catch (e) { return false; } }
function saveOtp(otp, minutes) {
  return writeOtps([{otp, what: document.querySelector('h1').textContent, until: Date.now() + (minutes || 1440) * 60000}, ...readOtps()].slice(0, 10));
}
function showOtps(box) {
  const list = readOtps(); box.replaceChildren();
  if (!list.length) return;
  const card = document.createElement('div'); card.className = 'card';
  const h = document.createElement('h2'); h.textContent = '🔑 आपके OTP'; card.append(h);
  for (const o of list) {
    const row = document.createElement('div'); row.className = 'slip'; row.style.cssText = 'border-radius:14px;padding:8px;margin-bottom:10px';
    const b = document.createElement('div'); b.className = 'otp'; b.style.fontSize = '2rem'; b.textContent = o.otp;
    const s = document.createElement('small'); s.textContent = `${o.what} • ${new Date(o.until).toLocaleString('hi-IN', {day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'})} तक`;
    const x = document.createElement('button'); x.className = 'alt'; x.textContent = 'हटाएँ';
    x.onclick = () => { writeOtps(readOtps().filter(z => z.otp !== o.otp)); showOtps(box); };
    row.append(b, s, x); card.append(row);
  }
  box.append(card);
}
