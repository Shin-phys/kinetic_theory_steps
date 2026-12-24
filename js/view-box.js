// ============================================================
// 箱と分子の描画
// ============================================================
import { fold, heading, sinceHit, randomFrom } from './physics.js';

const C = {
  line: '#5d7690', faint: '#2c4258', text: '#c9d8e6', ball: '#8fd3ff', wall: '#9db4c9',
  flash: '255, 183, 60', vx: '#ff8a65', vy: '#7fdca4', trail: 'rgba(143, 211, 255, .55)',
};
const FONT = '"Hiragino Sans", "Noto Sans JP", "Yu Gothic UI", sans-serif';
const FLASH = 0.22; // 壁が光って消えるまでの目安（画面上の秒）
const MAX_DRAW = 300; // 描く分子の数の上限

/** canvas を画面の細かさに合わせ、CSS の px で描けるようにする */
export function fit(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const { clientWidth: w, clientHeight: h } = canvas;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  return { g, w, h };
}

function arrow(g, x1, y1, x2, y2, color, width = 3) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 2) return;
  const a = Math.atan2(y2 - y1, x2 - x1);
  const head = Math.min(10, len * 0.6);
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2 - Math.cos(a) * head * 0.8, y2 - Math.sin(a) * head * 0.8);
  g.stroke();
  g.beginPath();
  g.moveTo(x2, y2);
  g.lineTo(x2 - head * Math.cos(a - 0.45), y2 - head * Math.sin(a - 0.45));
  g.lineTo(x2 - head * Math.cos(a + 0.45), y2 - head * Math.sin(a + 0.45));
  g.fill();
}

function text(g, s, x, y, { color = C.text, size = 12, align = 'left', weight = 400 } = {}) {
  g.fillStyle = color;
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align;
  g.fillText(s, x, y);
}

function dot(g, x, y, r, color) {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

export function createBoxView(canvas) {
  let yaw = -0.5;
  let pitch = 0.32;
  let drag = null;
  let balloon = null;

  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    yaw += (e.clientX - drag.x) * 0.01;
    if (e.pointerType === 'mouse') pitch = Math.max(-1.2, Math.min(1.2, pitch + (e.clientY - drag.y) * 0.01));
    drag = { x: e.clientX, y: e.clientY };
  });
  for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => { drag = null; });

  /** 右の壁。glow は 0〜1 */
  function wall(g, x, top, bottom, glow) {
    if (glow > 0.02) {
      const grad = g.createLinearGradient(x - 70, 0, x, 0);
      grad.addColorStop(0, `rgba(${C.flash}, 0)`);
      grad.addColorStop(1, `rgba(${C.flash}, ${0.55 * glow})`);
      g.fillStyle = grad;
      g.fillRect(x - 70, top, 70, bottom - top);
    }
    g.fillStyle = C.wall;
    g.fillRect(x, top, 8, bottom - top);
    g.fillStyle = `rgba(${C.flash}, ${glow})`;
    g.fillRect(x, top, 8, bottom - top);
  }

  function frame(g, left, right, top, bottom) {
    g.strokeStyle = C.line;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(right, top);
    g.lineTo(left, top);
    g.lineTo(left, bottom);
    g.lineTo(right, bottom);
    g.stroke();
  }

  /** 箱の長さ L の寸法線 */
  function dimension(g, left, right, y) {
    const mid = (left + right) / 2;
    g.lineWidth = 1;
    arrow(g, mid - 12, y, left, y, C.line, 1.5);
    arrow(g, mid + 12, y, right, y, C.line, 1.5);
    g.font = `italic 17px "Times New Roman", serif`;
    g.fillStyle = C.text;
    g.textAlign = 'center';
    g.fillText('L', mid, y + 5);
  }

  function drawSingle({ g, w, h }, s) {
    const { v, L } = s.params;
    const right = w - 26;
    const px = (w - 52) / 2; // 1 m あたりの長さ
    const left = right - L * px;
    const top = s.once ? 66 : h < 150 ? 12 : 40; // 式を組む画面では図が低いので、上の余白をつめる
    const bottom = h - 36;
    const mid = (top + bottom) / 2;
    const r = 11;
    const place = (x) => left + r + ((right - left - 2 * r) * x) / L; // 球の表面が壁に触れるように

    const tau = sinceHit(0, v, s.t, L);
    wall(g, right, top, bottom, Math.exp(-tau / s.rate / FLASH));
    frame(g, left, right, top, bottom);
    dimension(g, left, right, bottom + 18);

    if (s.trail && Number.isFinite(tau)) {
      const d = tau * v;
      g.strokeStyle = C.trail;
      g.lineWidth = 2;
      g.setLineDash([5, 4]);
      g.beginPath();
      g.moveTo(place(L), mid - 20);
      g.lineTo(place(L - Math.min(d, L)), mid - 20);
      if (d > L) {
        g.lineTo(place(0), mid + 20);
        g.lineTo(place(d - L), mid + 20);
      }
      g.stroke();
      g.setLineDash([]);
    }

    const x = place(fold(v * s.t, L));
    const dir = s.moving ? heading(v * s.t, L) : 0;
    if (dir) arrow(g, x, mid, x + dir * (14 + v * 4), mid, C.vx, 3);
    dot(g, x, mid, r, C.ball);

    if (s.once) { // ステップ1：衝突の前後の運動量を矢印で残す
      const len = v * 9;
      const x1 = 126;
      if (s.t > 0) {
        text(g, '衝突前の運動量', 26, 24);
        arrow(g, x1, 20, x1 + len, 20, C.vx, 4);
      }
      if (Number.isFinite(tau)) {
        text(g, '衝突後の運動量', 26, 48);
        arrow(g, x1 + len, 44, x1, 44, C.vx, 4);
      }
    } else if (s.clock) {
      text(g, `${s.t.toFixed(s.t < 2 ? 2 : 1)} 秒`, 14, 26, { size: 15, weight: 600 });
    }
  }

  function drawOblique({ g, w, h }, s) {
    const { vx, vy } = s.params;
    const L = 2;
    const top = 40;
    const bottom = h - 30;
    const px = Math.min((w - 52) / L, (bottom - top) / 1);
    const H = (bottom - top) / px; // 箱の縦の長さ [m]
    const right = (w + L * px) / 2;
    const left = right - L * px;
    const r = 9;
    const X = (x) => left + r + ((right - left - 2 * r) * x) / L;
    const Y = (y) => top + r + ((bottom - top - 2 * r) * y) / H;

    const tau = sinceHit(0, vx, s.t, L);
    wall(g, right, top, bottom, Math.exp(-tau / s.rate / FLASH));
    frame(g, left, right, top, bottom);

    const phiY = H * 0.45 + vy * s.t;
    const at = (t) => [X(fold(vx * t, L)), Y(fold(H * 0.45 + vy * t, H))];
    g.strokeStyle = C.trail;
    g.lineWidth = 1.5;
    g.beginPath();
    const span = Math.min(s.t, 0.7);
    for (let i = 0; i <= 240; i++) g.lineTo(...at(s.t - span + (span * i) / 240));
    g.stroke();

    const [x, y] = at(s.t);
    const k = 5;
    const dx = heading(vx * s.t, L) * vx * k;
    const dy = heading(phiY, H) * vy * k;
    g.setLineDash([3, 3]);
    g.strokeStyle = C.line;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x + dx, y);
    g.lineTo(x + dx, y + dy);
    g.lineTo(x, y + dy);
    g.stroke();
    g.setLineDash([]);
    arrow(g, x, y, x + dx, y + dy, '#ffffff', 2.5);
    arrow(g, x, y, x + dx, y, C.vx, 3);
    arrow(g, x, y, x, y + dy, C.vy, 3);
    dot(g, x, y, r, C.ball);

    text(g, '■ 壁に垂直', w - 26, 24, { color: C.vx, align: 'right' });
    text(g, '■ 壁に平行', w - 106, 24, { color: C.vy, align: 'right' });
    if (s.clock) text(g, `${s.t.toFixed(1)} 秒`, 14, 26, { size: 15, weight: 600 });
  }

  function drawGas({ g, w, h }, s) {
    const { gas, t } = s;
    const { L } = gas;
    const size = Math.min(w * 0.33, h * 0.275);
    const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
    const D = 6;
    const project = (x, y, z) => { // −1〜1 の座標を画面へ
      const x1 = x * cy + z * sy;
      const z1 = -x * sy + z * cy;
      const y2 = y * cp - z1 * sp;
      const z2 = y * sp + z1 * cp;
      const f = D / (D - z2);
      return [w / 2 + x1 * size * f, h / 2 + 6 - y2 * size * f, z2];
    };
    const unit = (a, i, time) => (2 * fold(gas.phi0[a][i] + gas.speed[a][i] * time, L)) / L - 1;

    const corner = (i) => project(i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1);
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(corner);
    const edges = [];
    for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) edges.push([i, i | b]);
    edges.sort(([a, b], [c, d]) => corners[a][2] + corners[b][2] - corners[c][2] - corners[d][2]);
    const edge = ([a, b], color) => {
      g.strokeStyle = color;
      g.beginPath();
      g.moveTo(corners[a][0], corners[a][1]);
      g.lineTo(corners[b][0], corners[b][1]);
      g.stroke();
    };
    g.lineWidth = 1.5;
    edges.slice(0, 6).forEach((e) => edge(e, C.faint));

    const n = Math.min(gas.N, MAX_DRAW);
    const life = FLASH * s.rate;
    const spots = [];
    const points = [];
    for (let i = 0; i < n; i++) {
      const tau = sinceHit(gas.phi0[0][i], gas.speed[0][i], t, L);
      const hot = Math.exp(-tau / life);
      if (hot > 0.05) spots.push([...project(1, unit(1, i, t - tau), unit(2, i, t - tau)), hot]);
      points.push([...project(unit(0, i, t), unit(1, i, t), unit(2, i, t)), hot]);
    }

    // 右の壁（x = L の面）
    const face = [1, 3, 7, 5].map((i) => corners[i]);
    const glow = Math.min(0.42, spots.reduce((a, p) => a + p[3], 0) * (n > 20 ? 0.02 : 0.2));
    g.beginPath();
    face.forEach(([x, y]) => g.lineTo(x, y));
    g.closePath();
    g.fillStyle = 'rgba(157, 180, 201, .16)';
    g.fill();
    g.fillStyle = `rgba(${C.flash}, ${glow})`;
    g.fill();
    const spotSize = n > 200 ? 5 : n > 20 ? 7 : 13;
    for (const [x, y, , a] of spots) dot(g, x, y, spotSize, `rgba(${C.flash}, ${0.75 * a})`);

    const r = n > 200 ? 2 : n > 20 ? 3 : 5;
    points.sort((a, b) => a[2] - b[2]);
    for (const [x, y, z] of points) {
      g.globalAlpha = 0.55 + 0.25 * (z + 0.8);
      dot(g, x, y, r * (1 + z * 0.15), C.ball);
    }
    g.globalAlpha = 1;
    edges.slice(6).forEach((e) => edge(e, C.line));

    const [lx, ly] = [0, 1].map((a) => face.reduce((acc, p) => acc + p[a], 0) / 4);
    const top = Math.min(...face.map((p) => p[1]));
    text(g, '右の壁', lx, Math.min(top - 8, ly), { align: 'center' });
    if (s.clock) text(g, `${s.clockScale ? (t * s.clockScale).toFixed(1) : t.toFixed(1)} 秒`, 14, 26, { size: 15, weight: 600 });
    if (gas.N > MAX_DRAW) text(g, `${gas.N}個のうち${MAX_DRAW}個を表示`, 12, h - 8, { size: 10.5, color: C.wall });
  }

  function drawBalloon({ g, w, h }, s) {
    const R = Math.min(w, h) * 0.38;
    if (!balloon) {
      const rand = randomFrom(3);
      balloon = Array.from({ length: 46 }, () => {
        const [a, q, b] = [rand() * 7, Math.sqrt(rand()) * 0.9, rand() * 7];
        const u = 0.5 + rand() * 0.9;
        return { x: q * Math.cos(a), y: q * Math.sin(a), vx: u * Math.cos(b), vy: u * Math.sin(b), hot: 0, hx: 0, hy: 0 };
      });
    }
    const cx = w / 2;
    const cy = h / 2 - 6;
    g.fillStyle = s.open ? 'rgba(232, 93, 93, .14)' : '#d9545a';
    g.strokeStyle = '#e8777a';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, cy, R + 4, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath(); // 結び目とひも
    g.moveTo(cx, cy + R + 4);
    g.lineTo(cx - 6, cy + R + 13);
    g.lineTo(cx + 6, cy + R + 13);
    g.closePath();
    g.fillStyle = '#d9545a';
    g.fill();
    if (!s.open) {
      g.fillStyle = 'rgba(255, 255, 255, .35)';
      g.beginPath();
      g.ellipse(cx - R * 0.42, cy - R * 0.45, R * 0.12, R * 0.22, 0.7, 0, Math.PI * 2);
      g.fill();
      return;
    }
    for (const p of balloon) {
      p.x += p.vx * s.dt;
      p.y += p.vy * s.dt;
      p.hot *= Math.exp(-s.dt / FLASH);
      const d = Math.hypot(p.x, p.y);
      const out = (p.vx * p.x + p.vy * p.y) / d;
      if (d >= 0.97 && out > 0) {
        p.vx -= (2 * out * p.x) / d;
        p.vy -= (2 * out * p.y) / d;
        Object.assign(p, { hot: 1, hx: p.x / d, hy: p.y / d });
      }
      if (p.hot > 0.05) dot(g, cx + p.hx * R, cy + p.hy * R, 9, `rgba(${C.flash}, ${p.hot})`);
      dot(g, cx + p.x * R, cy + p.y * R, 4, C.ball);
    }
  }

  return {
    draw(s) {
      const view = fit(canvas);
      canvas.classList.toggle('turnable', s.scene === 'gas');
      if (s.scene === 'single') drawSingle(view, s);
      else if (s.scene === 'oblique') drawOblique(view, s);
      else if (s.scene === 'gas') drawGas(view, s);
      else drawBalloon(view, s);
    },
  };
}
