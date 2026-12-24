// ============================================================
// 式の入力と正誤の判定（画面には触らない）
//
// 式は「分子に置いたパーツ」と「分母に置いたパーツ」の並び。
// 判定では、係数（分数）と各文字の指数に直して比べるので、
// 並び順や約分の有無は問わない。
// ============================================================

export const emptyFormula = () => ({ num: [], den: [], frac: false, cursor: 'num' });

export const formulaOf = (num, den = []) => ({
  num: [...num], den: [...den], frac: den.length > 0, cursor: den.length > 0 ? 'den' : 'num',
});

export const MAX_PARTS = 8; // 分子・分母それぞれに置ける数

export function put(f, id) {
  if (f[f.cursor].length >= MAX_PARTS) return f;
  return { ...f, [f.cursor]: [...f[f.cursor], id] };
}

/** 「/」：1回目で分数になり分母へ。もう一度押すと分子と分母を行き来する */
export function slash(f) {
  if (!f.frac) return { ...f, frac: true, cursor: 'den' };
  return { ...f, cursor: f.cursor === 'num' ? 'den' : 'num' };
}

export const moveTo = (f, cursor) => (cursor === 'den' && !f.frac ? f : { ...f, cursor });

/** 1つ消す。分母が空のときは分数をやめて分子へ戻る */
export function backspace(f) {
  if (f.cursor === 'den' && f.den.length === 0) return { ...f, frac: false, cursor: 'num' };
  return { ...f, [f.cursor]: f[f.cursor].slice(0, -1) };
}

/** 判定できる形になっているか */
export const isComplete = (f) => (f.frac ? f.den.length > 0 : f.num.length > 0);

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/** 値を作る：value(1, 2, { m: 1, v: 2 }) は (1/2)mv² */
export function value(n, d, exps) {
  const g = gcd(n, d);
  const e = {};
  for (const [key, p] of Object.entries(exps)) if (p !== 0) e[key] = p;
  return { n: n / g, d: d / g, exps: e };
}

/** 式を値に直す。parts は { id: { n, d, exps } } の一覧 */
export function evaluate(f, parts) {
  let n = 1;
  let d = 1;
  const exps = {};
  const take = (id, sign) => {
    const part = parts[id];
    if (sign > 0) { n *= part.n; d *= part.d; } else { n *= part.d; d *= part.n; }
    for (const [key, p] of Object.entries(part.exps)) exps[key] = (exps[key] ?? 0) + sign * p;
  };
  f.num.forEach((id) => take(id, 1));
  f.den.forEach((id) => take(id, -1));
  return value(n, d, exps);
}

/** 文字の部分だけが同じか（係数は問わない） */
export function sameLetters(a, b) {
  const keys = new Set([...Object.keys(a.exps), ...Object.keys(b.exps)]);
  return [...keys].every((key) => (a.exps[key] ?? 0) === (b.exps[key] ?? 0));
}

export const sameValue = (a, b) => a.n === b.n && a.d === b.d && sameLetters(a, b);
