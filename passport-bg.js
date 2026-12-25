const $ = id => document.getElementById(id);
const BG=(()=>{
const S=1024;
function pixels(src, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high';
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  x.drawImage(src, 0, 0, w, h);
  return x.getImageData(0, 0, w, h).data;
}

// fast box average, radius r
function box(s, w, h, r) {
  const mid = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const o = y * w; let sum = 0;
    for (let x = 0; x <= Math.min(r, w - 1); x++) sum += s[o + x];
    for (let x = 0; x < w; x++) {
      mid[o + x] = sum / (Math.min(w - 1, x + r) - Math.max(0, x - r) + 1);
      if (x + r + 1 < w) sum += s[o + x + r + 1];
      if (x - r >= 0) sum -= s[o + x - r];
    }
  }
  const sum = new Float64Array(w);
  for (let y = 0; y <= Math.min(r, h - 1); y++) for (let x = 0; x < w; x++) sum[x] += mid[y * w + x];
  for (let y = 0; y < h; y++) {
    const n = Math.min(h - 1, y + r) - Math.max(0, y - r) + 1;
    for (let x = 0; x < w; x++) out[y * w + x] = sum[x] / n;
    if (y + r + 1 < h) for (let x = 0; x < w; x++) sum[x] += mid[(y + r + 1) * w + x];
    if (y - r >= 0) for (let x = 0; x < w; x++) sum[x] -= mid[(y - r) * w + x];
  }
  return out;
}
const mul = (a, b) => a.map((v, i) => v * b[i]);
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;

// bilinear sample coordinates
function axis(n, m) {
  const lo = new Int32Array(n), hi = new Int32Array(n), t = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const c = Math.min(m - 1, Math.max(0, (i + 0.5) * m / n - 0.5));
    lo[i] = c | 0; hi[i] = Math.min(m - 1, lo[i] + 1); t[i] = c - lo[i];
  }
  return { lo, hi, t };
}

// edge refinement (guided filter) + removal of old background colour
function refine(full, W, H, low, w, h, mask) {
  const r = 6, N = w * h;
  const I = [0, 1, 2].map(c => Float32Array.from({ length: N }, (_, i) => low[i * 4 + c] / 255));
  const mp = box(mask, w, h, r);
  const mi = I.map(p => box(p, w, h, r));
  const cov = I.map((p, c) => box(mul(p, mask), w, h, r).map((v, i) => v - mi[c][i] * mp[i]));
  const V = [[0,0],[0,1],[0,2],[1,1],[1,2],[2,2]].map(([i, j]) =>
    box(mul(I[i], I[j]), w, h, r).map((v, n) => v - mi[i][n] * mi[j][n]));
  const a = [0, 1, 2].map(() => new Float32Array(N)), b = new Float32Array(N);
  for (let n = 0; n < N; n++) {
    const s00 = V[0][n] + 1e-4, s01 = V[1][n], s02 = V[2][n], s11 = V[3][n] + 1e-4, s12 = V[4][n], s22 = V[5][n] + 1e-4;
    const c00 = s11*s22 - s12*s12, c01 = s02*s12 - s01*s22, c02 = s01*s12 - s02*s11;
    const c11 = s00*s22 - s02*s02, c12 = s01*s02 - s00*s12, c22 = s00*s11 - s01*s01;
    const det = s00*c00 + s01*c01 + s02*c02, inv = det > 1e-20 ? 1 / det : 0;
    const x = cov[0][n], y = cov[1][n], z = cov[2][n];
    a[0][n] = (c00*x + c01*y + c02*z) * inv;
    a[1][n] = (c01*x + c11*y + c12*z) * inv;
    a[2][n] = (c02*x + c12*y + c22*z) * inv;
    b[n] = mp[n] - a[0][n]*mi[0][n] - a[1][n]*mi[1][n] - a[2][n]*mi[2][n];
  }
  const am = a.map(p => box(p, w, h, r)), bm = box(b, w, h, r);

  // foreground / background colour estimate (blur fusion) at low size
  const alow = mask.slice(), ia = alow.map(v => 1 - v);
  let F = I, B = I;
  for (const rad of [30, 3]) {
    const sa = box(alow, w, h, rad), sb = box(ia, w, h, rad);
    const nf = [], nb = [];
    for (let c = 0; c < 3; c++) {
      const f = box(mul(F[c], alow), w, h, rad), g = box(mul(B[c], ia), w, h, rad);
      nf[c] = new Float32Array(N); nb[c] = new Float32Array(N);
      for (let n = 0; n < N; n++) {
        const fc = f[n] / (sa[n] + 1e-5), bc = g[n] / (sb[n] + 1e-5), al = alow[n];
        nf[c][n] = clamp(fc + al * (I[c][n] - al * fc - (1 - al) * bc));
        nb[c][n] = clamp(bc);
      }
    }
    F = nf; B = nb;
  }

  const X = axis(W, w), Y = axis(H, h);
  const out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) {
    const r0 = Y.lo[y] * w, r1 = Y.hi[y] * w, ty = Y.t[y];
    for (let x = 0; x < W; x++) {
      const x0 = X.lo[x], x1 = X.hi[x], tx = X.t[x], p = (y * W + x) * 4;
      const at = q => (q[r0+x0]*(1-tx) + q[r0+x1]*tx)*(1-ty) + (q[r1+x0]*(1-tx) + q[r1+x1]*tx)*ty;
      let m = at(mask);
      if (m > 0.02 && m < 0.98) {
        const g = at(bm) + (at(am[0])*full[p] + at(am[1])*full[p+1] + at(am[2])*full[p+2]) / 255;
        m = 0.5 * m + 0.5 * clamp(g);
      }
      m = clamp((m - 0.01) / 0.98);
      for (let c = 0; c < 3; c++) {
        let v = full[p + c] / 255;
        if (m > 0 && m < 0.98) {
          const f = at(F[c]), k = at(B[c]);
          v = clamp(f + m * (v - m * f - (1 - m) * k));
        }
        out[p + c] = v * 255;
      }
      out[p + 3] = m * 255;
    }
  }
  return out;
}

let worker=null,chain=Promise.resolve(),noModel=false;
const getWorker=()=>worker||(worker=new Worker(URL.createObjectURL(new Blob([$('workerCode').textContent],{type:'text/javascript'}))));
function infer(input){return new Promise((res,rej)=>{const w=getWorker();
  w.onerror=()=>{worker=null;rej(new Error('Library load nahi hui, internet check karein'));};
  w.onmessage=({data})=>{
    if(data.progress!==undefined){$('bpr').hidden=data.progress>=1;$('bpr').value=data.progress;$('bst').textContent='Model download: '+Math.round(data.progress*100)+'%';}
    else if(data.status)$('bst').textContent=data.status;
    else if(data.mask)res(data.mask);
    else if(data.error){if(data.noModel)$('manual').hidden=false;rej(new Error(data.error));}
  };
  w.postMessage({input});});}
async function cutout(cv){
  const W=cv.width,H=cv.height,full=pixels(cv,W,H),sq=pixels(cv,S,S),input=new Float32Array(3*S*S);
  for(let i=0;i<S*S;i++)for(let c=0;c<3;c++)input[c*S*S+i]=sq[i*4+c]/255-.5;
  const mask=await infer(input);
  if(mask.some(v=>v<-.01||v>1.01))for(let i=0;i<mask.length;i++)mask[i]=1/(1+Math.exp(-mask[i]));
  const X=axis(W,S),Y=axis(H,S),small=new Float32Array(W*H);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const a=Y.lo[y]*S,b=Y.hi[y]*S,x0=X.lo[x],x1=X.hi[x],tx=X.t[x],ty=Y.t[y];
    small[y*W+x]=clamp((mask[a+x0]*(1-tx)+mask[a+x1]*tx)*(1-ty)+(mask[b+x0]*(1-tx)+mask[b+x1]*tx)*ty);}
  const o=document.createElement('canvas');o.width=W;o.height=H;
  o.getContext('2d').putImageData(new ImageData(refine(full,W,H,full,W,H,small),W,H),0,0);
  return o;
}
return {run:cv=>{const job=chain.then(()=>cutout(cv));chain=job.catch(()=>{});return job;},
  model:buf=>{const w=getWorker();w.onmessage=()=>{$('manual').hidden=true;$('rem').click();};w.postMessage({model:buf},[buf]);}};
})();
