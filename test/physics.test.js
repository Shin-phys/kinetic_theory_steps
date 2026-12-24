import test from 'node:test';
import assert from 'node:assert/strict';
import { fold, hits, impulseOnWall, makeGas, meanSquares, forceOnWall, pressure, K_B, M_HE } from '../js/physics.js';

const near = (a, b, rel) => assert.ok(Math.abs(a / b - 1) <= rel, `${a} と ${b} の差が ${rel * 100}% をこえる`);

test('位置は箱の中で折り返す', () => {
  assert.equal(fold(0.5, 2), 0.5);
  assert.equal(fold(3, 2), 1);
  assert.equal(fold(4.5, 2), 0.5);
});

test('ステップ1〜4：10秒間の平均の力が m vx²/L と一致する', () => {
  for (const v of [4, 8, 12]) {
    for (const L of [1, 2]) {
      near(impulseOnWall(0.1, 0, v, 0, 10, L) / 10, (0.1 * v * v) / L, 1e-12);
      assert.equal(hits(0, v, 0, 1, L), v / (2 * L)); // 1秒間の回数は整数
    }
  }
});

test('ステップ5：1000個の力が理論値の±1%に入る', () => {
  const gas = makeGas({ N: 1000, L: 2, vrms: 4, seed: 10 });
  near(forceOnWall(gas, 0.1, 0, 10), (1000 * 0.1 * meanSquares(gas).x) / 2, 0.01);
});

test('ステップ6：1000個なら3方向がほぼ等しい（入れかえても）', () => {
  for (let seed = 10; seed < 40; seed++) {
    const q = meanSquares(makeGas({ N: 1000, L: 2, vrms: 4, seed }));
    near(q.total, 16, 1e-9);
    for (const a of ['x', 'y', 'z']) assert.ok(Math.abs(q[a] / q.total - 1 / 3) < 0.05, `種${seed} ${a} ${q[a] / q.total}`);
  }
  assert.ok(Math.abs(meanSquares(makeGas({ N: 1000, L: 2, vrms: 4, seed: 10 })).x / 16 - 1 / 3) < 0.03);
});

test('ステップ7：圧力から求めた温度が m〈v²〉/3k と一致する', () => {
  for (const u of [1000, 1400, 1700, 2000]) {
    const gas = makeGas({ N: 1000, L: 2, vrms: u, seed: 10 });
    const T = (pressure(gas, M_HE, 0, 10 / 350) * 8) / (1000 * K_B);
    near(T, (M_HE * u * u) / (3 * K_B), 0.01);
  }
});

test('終了画面の値：300 K の2乗平均速度', () => {
  const vrms = (M) => Math.sqrt((3 * 8.314 * 300) / M);
  near(vrms(4.003e-3), 1370, 0.005);
  near(vrms(28.01e-3), 520, 0.01);
});
