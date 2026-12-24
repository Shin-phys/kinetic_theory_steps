import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyFormula, put, slash, backspace, isComplete, evaluate, sameValue, formulaOf } from '../js/formula.js';
import { STEPS, PARTS, NUMBERS } from '../js/steps.js';

const judge = (n, num, den = []) => {
  const { build } = STEPS[n];
  const x = evaluate(formulaOf(num, den), PARTS);
  if (sameValue(x, build.answer)) return '正解';
  return build.wrong.find(([test]) => test(x))?.[1] ?? '共通';
};

test('並び順と約分は問わない', () => {
  assert.equal(judge(1, ['2', 'm', 'v']), '正解');
  assert.equal(judge(1, ['v', 'm', '2']), '正解');
  assert.equal(judge(1, ['4', 'm', 'v'], ['2']), '正解');
  assert.equal(judge(1, ['6', 'm', 'v'], ['3']), '正解');
  assert.equal(judge(2, ['2', 'v'], ['4', 'L']), '正解');
  assert.equal(judge(7, ['6', 'T', 'k'], ['4']), '正解');
});

test('仕様書の誤答に、決めたメッセージが返る', () => {
  const cases = [
    [1, ['m', 'v'], [], /止まった/], [1, ['m', 'v', 'v'], ['2'], /運動エネルギー/], [1, ['2', 'm', 'v', 'L'], [], /箱の長さ/],
    [2, ['v'], ['L'], /片道/], [2, ['2', 'L'], ['v'], /1往復/], [2, ['m', 'v'], ['2', 'L'], /質量/],
    [3, ['4', 'J', 'f'], [], /4倍/], [3, ['J'], [], /1回分/],
    [4, ['m', 'v', 'v'], ['L'], /速さ/], [4, ['m', 'vy', 'vy'], ['L'], /だけを変えた/],
    [5, ['m', 'vx2'], ['L'], /何個/],
    [6, ['N', 'm', 'v2'], ['6', 'V'], /6つ/], [6, ['N', 'm', 'v2'], ['2', 'V'], /奥行き/],
    [7, ['k', 'T'], ['2'], /1方向/],
  ];
  for (const [n, num, den, re] of cases) assert.match(judge(n, num, den), re, `ステップ${n} ${num}/${den}`);
});

test('どのステップも、出ているパーツだけで正解を作れる', () => {
  for (const step of STEPS.slice(1)) {
    const { parts, answer, answerParts: [num, den], partial } = step.build;
    for (const id of [...num, ...den, ...partial.flat()]) assert.ok(parts.includes(id) || NUMBERS.includes(id), id);
    assert.ok(sameValue(evaluate(formulaOf(num, den), PARTS), answer), step.title);
    const keys = parts.map((id) => PARTS[id].key);
    assert.equal(new Set(keys).size, keys.length, 'キーの重なり');
  }
});

test('「/」と「1つ消す」の動き', () => {
  let f = slash(emptyFormula());
  assert.deepEqual([f.frac, f.cursor, isComplete(f)], [true, 'den', false]);
  f = put(f, 'L');
  assert.ok(isComplete(f)); // 分子が空なら 1/L
  assert.equal(evaluate(f, PARTS).exps.L, -1);
  assert.equal(slash(f).cursor, 'num');
  f = backspace(backspace(f));
  assert.deepEqual([f.frac, f.cursor], [false, 'num']);
});
