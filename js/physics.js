// ============================================================
// 物理の計算（画面には触らない）
//
// 分子は大きさのない点。壁とは弾性衝突し、分子どうしは衝突しない。
// 位置は「折り返す前の道のり」φ = φ0 + |v|t から直接求めるので、
// 時間がたっても誤差がたまらない。
//   φ が L, 3L, 5L … を通る瞬間 → 正の側の壁（右の壁）に当たる
//   φ が 2L, 4L …     を通る瞬間 → 負の側の壁に当たる
// ============================================================

export const K_B = 1.380649e-23; // ボルツマン定数 J/K
export const M_HE = 6.6465e-27; // ヘリウム原子の質量 kg

const mod = (a, b) => ((a % b) + b) % b;

/** 道のり φ を箱の中の位置 0〜L に折り返す */
export function fold(phi, L) {
  const p = mod(phi, 2 * L);
  return p < L ? p : 2 * L - p;
}

/** 進む向き（+1 / −1） */
export const heading = (phi, L) => (mod(phi, 2 * L) < L ? 1 : -1);

/** 時刻 t0〜t1 に、位置 at の壁（L なら右、0 なら左）へ当たった回数 */
export function hits(phi0, speed, t0, t1, L, at = L) {
  const n = (t) => Math.floor((phi0 + speed * t - at) / (2 * L));
  return n(t1) - n(t0);
}

/** 右の壁に最後に当たってからの時間。まだ当たっていなければ Infinity */
export function sinceHit(phi0, speed, t, L) {
  if (speed === 0) return Infinity;
  const tau = mod(phi0 + speed * t - L, 2 * L) / speed;
  return tau <= t ? tau : Infinity;
}

/** 分子1個が時刻 t0〜t1 に右の壁へ与えた力積の合計（1回ごとに運動量の変化を足す） */
export function impulseOnWall(m, phi0, speed, t0, t1, L) {
  const before = m * speed;
  const after = -m * speed;
  return hits(phi0, speed, t0, t1, L) * (before - after);
}

/** 種を決めると、いつも同じ並びになる乱数 */
export function randomFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * N 個の分子を1辺 L の立方体に入れる。
 * 速さはマクスウェル分布、向きは一様。2乗平均速度がちょうど vrms になるようにそろえる。
 */
export function makeGas({ N, L, vrms, seed = 1 }) {
  const rand = randomFrom(seed);
  const normal = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
  const v = [0, 1, 2].map(() => new Float64Array(N));
  let sum = 0;
  for (let i = 0; i < N; i++) {
    for (let a = 0; a < 3; a++) {
      v[a][i] = normal();
      sum += v[a][i] ** 2;
    }
  }
  const scale = vrms / Math.sqrt(sum / N);
  const phi0 = [0, 1, 2].map(() => new Float64Array(N));
  const speed = [0, 1, 2].map(() => new Float64Array(N));
  for (let i = 0; i < N; i++) {
    for (let a = 0; a < 3; a++) {
      const start = rand() * L;
      phi0[a][i] = v[a][i] >= 0 ? start : 2 * L - start;
      speed[a][i] = Math.abs(v[a][i]) * scale;
    }
  }
  return { N, L, phi0, speed };
}

/** 各方向の速度の2乗の平均と、その合計 */
export function meanSquares(gas) {
  const [x, y, z] = gas.speed.map((s) => s.reduce((acc, u) => acc + u * u, 0) / gas.N);
  return { x, y, z, total: x + y + z };
}

/** 右の壁が時刻 t0〜t1 に受けた平均の力（力積の合計 ÷ 時間） */
export function forceOnWall(gas, m, t0, t1) {
  let J = 0;
  for (let i = 0; i < gas.N; i++) {
    J += impulseOnWall(m, gas.phi0[0][i], gas.speed[0][i], t0, t1, gas.L);
  }
  return J / (t1 - t0);
}

/** 6つの壁で平均した圧力 */
export function pressure(gas, m, t0, t1) {
  let J = 0;
  for (let a = 0; a < 3; a++) {
    for (let i = 0; i < gas.N; i++) {
      const s = gas.speed[a][i];
      const p = gas.phi0[a][i];
      J += 2 * m * s * (hits(p, s, t0, t1, gas.L, gas.L) + hits(p, s, t0, t1, gas.L, 0));
    }
  }
  return J / (6 * gas.L ** 2 * (t1 - t0));
}
