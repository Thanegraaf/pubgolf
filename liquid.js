// Het glas. Eén canvas met golven, schuim, bubbels en ijs. Kantelen of tikken laat het klotsen.
const Liq = (() => {
  const c = document.querySelector("#liq"), x = c.getContext("2d"), N = 44, calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const kind = { vaasje: { foam: 46 }, speciaal: { foam: 34 }, cassis: { ice: 3 }, guinness: { foam: 58 }, wijn: {}, cola: { foam: 9, ice: 3 }, aperol: { ice: 4 } };
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  let gen = 0, W = 0, H = 0, d = null, base = null, y = 0, tw = null, h = new Float32Array(N + 1), v = new Float32Array(N + 1), slope = 0, aim = 0, hot = 0, raf = 0, last = 0, bub = [], ice = [], col = {};
  const air = () => document.querySelector("#air").offsetHeight;
  function size() { const r = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; c.width = W * r; c.height = H * r; x.setTransform(r, 0, 0, r, 0, 0); if (d && !tw) { if (y > 0) y = air(); draw(0) } }
  function pick(k) {
    d = kind[k]; col = { body: css("--d-" + k), foam: css("--d-" + k + "-foam"), shine: css("--shine") };
    bub = Array.from({ length: k === "wijn" ? 0 : 26 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 1.5 + Math.random() * 3.5, s: .4 + Math.random() }));
    ice = Array.from({ length: d.ice || 0 }, (_, i) => ({ x: W * (.16 + i * .72 / Math.max(1, d.ice - 1)), z: 44 + Math.random() * 18, a: Math.random() * 1.2 }));
  }
  const sy = px => { const f = Math.max(0, Math.min(N - .001, px / W * N)), i = f | 0; return y + (h[i] * (1 - f + i) + h[i + 1] * (f - i)) + (px / W - .5) * slope * W };
  function splash(px, p) { const i = Math.round(px / W * N); for (let j = -4; j <= 4; j++) if (v[i + j] !== undefined) v[i + j] += p * Math.cos(j / 4 * 1.5); hot = 120 }
  function step() {
    const ds = (aim - slope) * .07; slope += ds;
    for (let i = 0; i <= N; i++) v[i] += -.018 * h[i] - .022 * v[i] + ds * (i / N - .5) * W * -.12;
    for (let k = 0; k < 3; k++) { for (let i = 0; i <= N; i++) { const a = h[i - 1] ?? h[i], b = h[i + 1] ?? h[i]; v[i] += (a + b - 2 * h[i]) * .055 } for (let i = 0; i <= N; i++) h[i] = Math.max(-40, Math.min(40, h[i] + v[i] * .33)) }
    if (hot > 0) hot--;
  }
  function draw(t) {
    x.clearRect(0, 0, W, H); if (base) { x.fillStyle = base; x.fillRect(0, 0, W, H) } if (!d) return;
    const top = px => sy(px) + (calm ? 0 : Math.sin(px / 70 + t / 900) * 2.4 + Math.sin(px / 31 - t / 700) * 1.2);
    x.beginPath(); x.moveTo(0, H + 5); for (let i = 0; i <= N; i++) x.lineTo(i / N * W, top(i / N * W)); x.lineTo(W, H + 5); x.closePath(); x.fillStyle = col.body; x.fill();
    x.fillStyle = col.shine;
    for (const b of bub) { if (!calm) { b.y -= b.s * (hot ? 2.4 : 1); b.x += Math.sin(t / 400 + b.r * 9) * .25 } const s = top(b.x) + (d.foam || 0) + 8; if (b.y < s) { b.y = H + 10; b.x = Math.random() * W } if (b.y > s) { x.beginPath(); x.arc(b.x, b.y, b.r, 0, 7); x.fill() } }
    for (const q of ice) { x.save(); x.translate(q.x, top(q.x) + q.z * .3); x.rotate(q.a + slope + (calm ? 0 : Math.sin(t / 1100 + q.x) * .09)); x.beginPath(); x.roundRect ? x.roundRect(-q.z / 2, -q.z / 2, q.z, q.z, 10) : x.rect(-q.z / 2, -q.z / 2, q.z, q.z); x.fillStyle = col.shine; x.fill(); x.lineWidth = 3; x.strokeStyle = col.shine; x.stroke(); x.restore() }
    if (d.foam) {
      const f = d.foam; x.fillStyle = col.foam; x.beginPath(); x.moveTo(0, top(0) - f * .22); for (let i = 1; i <= N; i++) x.lineTo(i / N * W, top(i / N * W) - f * .22); for (let i = N; i >= 0; i--) x.lineTo(i / N * W, top(i / N * W) + f * .66); x.closePath(); x.fill();
      const n = Math.ceil(W / (f * .62)); for (let i = 0; i <= n; i++) { const px = i / n * W, r = f * (.3 + .13 * Math.sin(i * 2.7)); x.beginPath(); x.arc(px, top(px) + f * .62, r, 0, 7); x.fill(); x.beginPath(); x.arc(px + 9, top(px) - f * .18, r * .72, 0, 7); x.fill() }
    }
  }
  function frame(t) {
    raf = d ? requestAnimationFrame(frame) : 0; if (t - last < (tw || hot || Math.abs(aim - slope) > .004 ? 14 : 32)) return; last = t;
    if (tw) { tw.t0 ??= t; const u = Math.min(1, (t - tw.t0) / tw.ms), e = tw.e(u); y = tw.a + (tw.b - tw.a) * e; if (u === 1) { const r = tw.done; tw = null; r() } }
    step(); draw(t); if (!d) x.clearRect(0, 0, W, H);
  }
  const run = () => { if (calm) draw(0); else if (!raf) raf = requestAnimationFrame(frame) };
  const io = u => u < .5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2;
  function to(b, ms, e = io) { if (tw) { tw.done(); tw = null } if (calm) { y = b; draw(0); return Promise.resolve() } run(); return new Promise(done => { tw = { a: y, b, ms, e, done } }) }
  const lvl = f => f === "over" ? -90 : air();
  function off() { gen++; if (tw) { const r = tw.done; tw = null; r() } d = base = null; x.clearRect(0, 0, W, H) }
  async function pour(k, f = "glas", ms = 1100) { gen++; if (tw) { const r = tw.done; tw = null; r() } pick(k); y = H + 60; const g = gen; await to(lvl(f), ms, u => 1 - (1 - u) ** 3); if (g === gen) splash(W * .3, 7) }
  function set(k, f = "glas") { gen++; if (tw) { const r = tw.done; tw = null; r() } base = null; pick(k); y = lvl(f); run() }
  async function drain(n) { // n slokken
    if (!d) return; const g = ++gen, a = y, z = H + 90, one = n === 1;
    for (let i = 1; i <= n; i++) { aim = i % 2 ? .16 : -.16; navigator.vibrate?.(25); await to(a + (z - a) * i / n, one ? 1300 : 480); aim = 0; splash(W * (i % 2 ? .7 : .3), 9); if (i < n && !calm) await new Promise(r => setTimeout(r, 190)); if (g !== gen) return }
    off();
  }
  addEventListener("resize", size); size();
  addEventListener("pointerdown", e => { if (d && !calm) splash(e.clientX, 9) });
  const listen = () => addEventListener("deviceorientation", e => { if (e.gamma != null && !tw) aim = Math.max(-.32, Math.min(.32, -Math.tan(Math.max(-60, Math.min(60, e.gamma)) * Math.PI / 180) * .38)) });
  // iPhone vraagt hiervoor toestemming, en alleen na een tik.
  let asked = false;
  function tilt() { if (asked || calm) return; asked = true; const D = window.DeviceOrientationEvent; if (!D) return; if (D.requestPermission) D.requestPermission().then(r => r === "granted" && listen()).catch(() => {}); else listen() }
  return { pour, set, drain, off, tilt, asks: !calm && !!window.DeviceOrientationEvent?.requestPermission, base: k => base = k && css("--d-" + k), live: () => !!d };
})();
