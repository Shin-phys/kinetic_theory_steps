// ============================================================
// グラフの描画（力と時間・3方向の棒・温度・速さ2倍の内訳）
// ============================================================
import { fit } from './view-box.js';

const FONT = '"Hiragino Sans", "Noto Sans JP", "Yu Gothic UI", sans-serif';
const INK = '#24384c';
const GRID = '#d5dee7';
const DIR = ['#e2673f', '#2f9e62', '#3b7dc4']; // x, y, z

function label(g, s, x, y, { align = 'left', color = INK, size = 11.5, weight = 400 } = {}) {
  g.fillStyle = color;
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align;
  g.fillText(s, x, y);
}

function axes(g, x0, y0, x1, y1) {
  g.strokeStyle = INK;
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(x0, y1);
  g.lineTo(x0, y0);
  g.lineTo(x1, y0);
  g.stroke();
}

/** 力と時間。目盛りは分子の数によらず「平均がほぼ同じ高さ」になるように取る */
export function drawForce(canvas, { samples, scale, measured, span = 8 }) {
  const { g, w, h } = fit(canvas);
  const [x0, x1, y0, y1] = [14, w - 12, h - 20, 26];
  label(g, '右の壁が受ける力（直近0.5秒間の平均）', x0, 15, { weight: 600 });
  axes(g, x0, y0, x1, y1);
  label(g, '時間 →', x1, h - 5, { align: 'right' });
  const Y = (F) => y0 - ((y0 - y1) * F) / (scale * 3.3);
  if (samples.length > 1) {
    const end = Math.max(samples.at(-1).t, span);
    g.strokeStyle = '#2f77bd';
    g.lineWidth = 2;
    g.lineJoin = 'round';
    g.beginPath();
    for (const { t, F } of samples) {
      const x = x1 - ((x1 - x0) * (end - t)) / span;
      if (x >= x0) g.lineTo(x, Math.max(y1, Y(F)));
    }
    g.stroke();
  }
  if (measured !== undefined) {
    g.strokeStyle = '#d1700a';
    g.setLineDash([6, 4]);
    g.beginPath();
    g.moveTo(x0, Y(measured));
    g.lineTo(x1, Y(measured));
    g.stroke();
    g.setLineDash([]);
    label(g, '10秒間の平均', x1, y1 - 11, { align: 'right', color: '#a85500' });
  }
}

/** 3方向の2乗平均と、その合計 */
export function drawDirections(canvas, { x, y, z, total }) {
  const { g, w, h } = fit(canvas);
  const [x0, x1, y0, y1] = [14, w - 12, h - 20, 26];
  label(g, '速度の2乗の平均', x0, 15, { weight: 600 });
  axes(g, x0, y0, x1, y1);
  const slot = (x1 - x0) / 4;
  const bar = Math.min(54, slot * 0.6);
  const H = (q) => ((y0 - y1) * q) / (total * 1.05);
  [x, y, z].forEach((q, i) => {
    const cx = x0 + slot * (i + 0.5);
    g.fillStyle = DIR[i];
    g.fillRect(cx - bar / 2, y0 - H(q), bar, H(q));
    label(g, q.toFixed(1), cx, y0 - H(q) - 4, { align: 'center' });
    label(g, `${'xyz'[i]} 方向`, cx, h - 5, { align: 'center' });
  });
  const cx = x0 + slot * 3.5;
  let base = y0;
  [x, y, z].forEach((q, i) => {
    g.fillStyle = DIR[i];
    g.fillRect(cx - bar / 2, base - H(q), bar, H(q) - 1);
    base -= H(q);
  });
  label(g, total.toFixed(1), cx, base - 3, { align: 'center' });
  label(g, '全体', cx, h - 5, { align: 'center' });
}

/** 温度と運動エネルギーの平均 */
export function drawTemperature(canvas, { rows, line }) {
  const { g, w, h } = fit(canvas);
  const [x0, x1, y0, y1] = [34, w - 16, h - 32, 26];
  const X = (T) => x0 + ((x1 - x0) * T) / 700;
  const Y = (E) => y0 - ((y0 - y1) * E) / 15;
  label(g, '分子の運動エネルギーの平均 [10⁻²¹ J]', 10, 15, { weight: 600 });
  g.strokeStyle = GRID;
  g.lineWidth = 1;
  for (const T of [200, 400, 600]) {
    g.beginPath(); g.moveTo(X(T), y0); g.lineTo(X(T), y1); g.stroke();
    label(g, String(T), X(T), y0 + 13, { align: 'center' });
  }
  for (const E of [5, 10]) {
    g.beginPath(); g.moveTo(x0, Y(E)); g.lineTo(x1, Y(E)); g.stroke();
    label(g, String(E), x0 - 5, Y(E) + 4, { align: 'right' });
  }
  label(g, '0', x0 - 5, y0 + 13, { align: 'right' });
  axes(g, x0, y0, x1, y1);
  label(g, '絶対温度 [K]', x1, h - 4, { align: 'right' });
  if (line) {
    const top = rows.reduce((a, b) => (b.T > a.T ? b : a));
    g.strokeStyle = '#d1700a';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(X(0), Y(0));
    g.lineTo(X(top.T), Y(top.E * 1e21));
    g.stroke();
  }
  for (const r of rows) {
    g.fillStyle = '#2f77bd';
    g.beginPath();
    g.arc(X(r.T), Y(r.E * 1e21), 5, 0, Math.PI * 2);
    g.fill();
  }
}

/** 速さを2倍にしたとき、力積・回数・力がそれぞれ何倍になったか */
export function drawFactors(canvas, { slow, fast }) {
  const { g, w, h } = fit(canvas);
  label(g, '速さを2倍にすると', 14, 15, { weight: 600 });
  if (!slow || !fast) {
    label(g, '4.0 m/s と 8.0 m/s をはかると、ここに内訳が出ます。', 14, h / 2 + 6, { color: '#5b6f82' });
    return;
  }
  const items = [['1回の力積', 'J', '#5b7d9e'], ['1秒間の回数', 'n', '#5b7d9e'], ['平均の力', 'F', '#d1700a']];
  const x0 = 92;
  const unit = (w - x0 - 60) / 4;
  const step = (h - 26) / 3;
  items.forEach(([name, key, color], i) => {
    const ratio = fast[key] / slow[key];
    const y = 26 + step * i;
    const bar = Math.min(18, step - 8);
    label(g, name, x0 - 8, y + bar / 2 + 4, { align: 'right' });
    g.fillStyle = color;
    g.fillRect(x0, y, unit * ratio, bar);
    g.fillStyle = 'rgba(255, 255, 255, .8)';
    for (let k = 1; k < Math.round(ratio); k++) g.fillRect(x0 + unit * k - 1, y, 2, bar);
    label(g, `${Number(ratio.toFixed(1))}倍`, x0 + unit * ratio + 7, y + bar / 2 + 5, { weight: 700, size: 13, color });
  });
}
