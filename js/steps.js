// ============================================================
// ステップの内容（問い・選択肢・パーツ・正解・誤答へのメッセージ）
// 文言を直すときは、このファイルだけを編集すればよい。
// ============================================================
import { value, sameLetters } from './formula.js';
import {
  K_B, M_HE, makeGas, meanSquares, forceOnWall, impulseOnWall, hits, pressure,
} from './physics.js';

/** 平均の書き方。'bracket' は〈v²〉、'bar' は教科書に多い上線 */
export const MEAN_STYLE = 'bracket';

// ---- 数式の部品（HTML） ----
const V = (s) => `<var>${s}</var>`;
const sq = '<sup>2</sup>';
const vx = `${V('v')}<sub>${V('x')}</sub>`;
const vy = `${V('v')}<sub>${V('y')}</sub>`;
const vz = `${V('v')}<sub>${V('z')}</sub>`;
const mean = (s) => (MEAN_STYLE === 'bar'
  ? `<span class="mean-bar">${s}</span>` : `<span class="mean"><i>〈</i>${s}<i>〉</i></span>`);
const frac = (a, b) => `<span class="frac"><span>${a}</span><span>${b}</span></span>`;
const eq = (s) => `<span class="eq">${s}</span>`;
const v2 = mean(V('v') + sq);
const vx2 = mean(vx + sq);
const vy2 = mean(vy + sq);
const vz2 = mean(vz + sq);

// ---- 式のパーツ ----
const letter = (id, html, key = id, name = id) => [id, { html, key, name, n: 1, d: 1, exps: { [id]: 1 } }];
const number = (n) => [String(n), { html: String(n), key: String(n), name: String(n), n, d: 1, exps: {}, digit: true }];

export const NUMBERS = ['1', '2', '3', '4', '6']; // 全ステップ共通
export const PARTS = Object.fromEntries([
  ...[1, 2, 3, 4, 6].map(number),
  letter('m', V('m')),
  letter('v', V('v')),
  letter('L', V('L'), 'l'),
  letter('N', V('N'), 'n'),
  letter('V', V('V'), 'w', '体積V'),
  letter('k', V('k')),
  letter('T', V('T'), 't'),
  letter('vx', vx, 'x', 'vx'),
  letter('vy', vy, 'y', 'vy'),
  letter('vx2', vx2, 'x', 'vxの2乗の平均'),
  letter('v2', v2, 'v', 'vの2乗の平均'),
  ['J', { html: `2${V('m')}${V('v')}`, key: 'm', name: '1回の力積2mv', n: 2, d: 1, exps: { m: 1, v: 1 }, block: true }],
  ['f', { html: frac(V('v'), `2${V('L')}`), key: 'v', name: '1秒間の回数v/2L', n: 1, d: 2, exps: { v: 1, L: -1 }, block: true }],
]);

// ---- 誤答を見分けるための道具 ----
const is = (n, d, exps) => (x) => {
  const y = value(n, d, exps);
  return x.n === y.n && x.d === y.d && sameLetters(x, y);
};
const letters = (exps) => (x) => sameLetters(x, value(1, 1, exps));
const has = (key) => (x) => Boolean(x.exps[key]);
const lacks = (key) => (x) => !x.exps[key];

export const COMMON_WRONG = {
  coefficient: '文字の組み合わせは合っています。数字を見直してみましょう。',
  letters: '文字の組み合わせがちがうようです。何を変えると、測定値がどう変わりましたか？',
};

// ---- 数値の表示 ----
const sig = (x, n = 2) => {
  if (x === 0) return '0';
  const digits = Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(Number(x.toPrecision(n))))));
  return Number(x.toPrecision(n)).toFixed(digits);
};
const minus = (s) => s.replace('-', '−');

// ---- 模型の値 ----
export const BALL_MASS = 0.1; // kg
export const BOX = 2; // m（ステップ4以降の箱の1辺）
const MEASURE = 10; // s（力を測る時間）
const SEED = 10; // 乱数の種。全員が同じ結果になる
export const FORCE_WINDOW = 0.5; // s（力のグラフで平均する時間）

const speeds = (label, options) => ({ label, unit: 'm/s', options: options.map((x) => [x, sig(x)]) });
const boxLength = { label: `箱の長さ ${V('L')}`, unit: 'm', options: [[1, '1.0'], [2, '2.0']] };
const count = (options) => ({ label: `分子の数 ${V('N')}`, unit: '個', options: options.map((x) => [x, String(x)]) });

const distinct = (rows, key) => new Set(rows.map((r) => r[key])).size;
/** key だけが違い、same が同じ2行を探す */
const pair = (rows, key, same) => {
  for (const a of rows) for (const b of rows) if (a[key] < b[key] && a[same] === b[same]) return [a, b];
  return null;
};

export const STEPS = [
  // ---------------------------------------------------------- 0
  {
    title: '風船の中',
    scene: 'balloon',
    intro: {
      question: '風船は、なぜふくらんだままなのだろう？',
      lead: 'ゴムはいつも縮もうとしています。それでもつぶれないのは、内側から何かが押しているからです。',
      button: '風船の中をのぞく',
      after: `飛び回る分子が、内側から壁をたたき続けています。1回1回は小さな衝撃でも、数が多いので、壁を押し続ける力になります。これが気体の<b>圧力</b>です。`,
      next: `分子の質量 ${V('m')} や速さ ${V('v')} から、圧力を表す式を自分で組み立ててみましょう。まずは分子1個からです。`,
    },
  },
  // ---------------------------------------------------------- 1
  {
    title: '1回の衝突',
    scene: 'single',
    rate: 0.5,
    note: `分子1個を、質量 ${V('m')} = 0.10 kg の球に置きかえて考えます。`,
    predict: {
      question: '球が壁に当たり、同じ速さではね返った。壁が受ける力積は、球が壁で止まった場合とくらべて？',
      choices: ['行きと帰りで打ち消し合い、0になる', '同じ', '2倍'],
      answer: 2,
    },
    controls: { v: speeds(`速さ ${V('v')}`, [4, 8, 12]), L: boxLength },
    initial: { v: 4, L: 2 },
    task: '速さや箱の長さを変えて、2回以上ぶつけてみよう。',
    action: { label: '球をぶつける', time: (p) => (2 * p.L) / p.v },
    measure: (p) => ({ v: p.v, L: p.L, J: impulseOnWall(BALL_MASS, 0, p.v, 0, (2 * p.L) / p.v, p.L) }),
    columns: [
      [`${V('v')} [m/s]`, (r) => sig(r.v)],
      [`${V('L')} [m]`, (r) => sig(r.L)],
      ['衝突前の<br>運動量', (r) => `＋${sig(BALL_MASS * r.v)}`],
      ['衝突後の<br>運動量', (r) => `−${sig(BALL_MASS * r.v)}`],
      ['壁が受けた<br>力積 [N·s]', (r) => sig(r.J)],
    ],
    ready: (rows) => distinct(rows, 'v') >= 2,
    notReady: '速さのちがう場合もぶつけてみよう。',
    result: () => '壁で止まるなら、運動量の変化は「衝突前の運動量」の分だけです。はね返ると向きが反対になるので、変化はその<b>2倍</b>になります。',
    build: {
      lead: `球の運動量は、右向きを正として ${eq(`＋${V('m')}${V('v')}`)} から ${eq(`−${V('m')}${V('v')}`)} に変わりました。壁は、その反作用を受けます。`,
      figure: 'momentum',
      lhs: '1回の力積 =',
      parts: ['m', 'v', 'L'],
      answer: value(2, 1, { m: 1, v: 1 }),
      answerHtml: `2${V('m')}${V('v')}`,
      answerParts: [['2', 'm', 'v'], []],
      partial: [['m', 'v'], []],
      hint: '「＋1 から −1 まで」は、いくつ分の変化でしょう？ 表の「衝突前の運動量」と「力積」もくらべてみましょう。',
      wrong: [
        [is(1, 1, { m: 1, v: 1 }), '壁で止まったときの力積です。はね返る分は、どうなりますか？'],
        [is(1, 2, { m: 1, v: 2 }), '運動エネルギーの式です。今ほしいのは、運動量の変化です。'],
        [has('L'), '箱の長さを変えると、1回の衝撃は変わりましたか？'],
        [letters({ m: 1, v: 2 }), `${V('v')} を2倍にしたとき、力積は何倍になりましたか？`],
        [lacks('m'), '質量が大きい球なら、衝撃も大きくなるはずです。'],
      ],
    },
    done: {
      shelf: ['1回の力積', `2${V('m')}${V('v')}`],
      text: `球の運動量の変化は ${eq(`−${V('m')}${V('v')} − ${V('m')}${V('v')} = −2${V('m')}${V('v')}`)}。壁が受ける力積はその反作用なので、<b>＋2${V('m')}${V('v')}</b> です。`,
    },
  },
  // ---------------------------------------------------------- 2
  {
    title: '1秒間の回数',
    scene: 'single',
    trail: true,
    rate: 0.25,
    predict: {
      question: '右の壁に当たる回数を、いちばん増やせるのは？',
      choices: ['球を速くして、箱を長くする', '球を速くして、箱を短くする', '球を遅くして、箱を短くする'],
      answer: 1,
    },
    controls: { v: speeds(`速さ ${V('v')}`, [4, 8, 12]), L: boxLength },
    initial: { v: 4, L: 2 },
    task: '1秒間に、右の壁は何回光るだろう？ 速さと箱の長さを変えて、3通り以上数えよう。',
    action: { label: '1秒間 数える（4倍スロー）', time: () => 1, hold: true, ask: '右の壁は何回光りましたか？' },
    measure: (p) => ({ v: p.v, L: p.L, n: hits(0, p.v, 0, 1, p.L) }),
    askKey: 'n',
    columns: [
      [`${V('v')} [m/s]`, (r) => sig(r.v)],
      [`${V('L')} [m]`, (r) => sig(r.L)],
      ['1秒間の回数', (r) => `${r.n} 回`],
    ],
    ready: (rows) => rows.length >= 3 && Boolean(pair(rows, 'v', 'L')) && Boolean(pair(rows, 'L', 'v')),
    notReady: '「速さだけを変えた場合」と「箱の長さだけを変えた場合」の両方を調べよう。',
    result: () => '速いほど早くもどり、箱が短いほど近くでもどります。だから、<b>速くして、箱を短くする</b>と回数がいちばん増えます。',
    build: {
      lead: `1秒間に進む道のりは ${V('v')} です。その中に、「右の壁から出て、また右の壁にもどる道のり」がいくつ入るでしょう？`,
      lhs: '1秒間の回数 =',
      parts: ['m', 'v', 'L'],
      answer: value(1, 2, { v: 1, L: -1 }),
      answerHtml: frac(V('v'), `2${V('L')}`),
      answerParts: [['v'], ['2', 'L']],
      partial: [['v'], ['L']],
      hint: `図に残った線をたどってみましょう。右の壁を出て、左の壁ではね返り、右の壁にもどるまでに、${V('L')} をいくつ分進んでいますか？`,
      wrong: [
        [is(1, 1, { v: 1, L: -1 }), '片道で1回と数えています。次に同じ壁に当たるまでに進む道のりは？'],
        [is(2, 1, { v: -1, L: 1 }), '1往復にかかる時間です。1秒間の回数にするには？'],
        [letters({ v: -1, L: 1 }), `${V('v')} を大きくすると、回数は増えましたか？ 減りましたか？`],
        [has('m'), '質量は、当たる回数に関係するでしょうか？'],
        [letters({ v: 1, L: 1 }), '箱を長くすると、回数は増えましたか？ 減りましたか？'],
      ],
    },
    done: {
      shelf: ['1秒間の回数', frac(V('v'), `2${V('L')}`)],
      text: `同じ壁にもどるまでの道のりは、往復で <b>2${V('L')}</b>。1秒間に ${V('v')} だけ進むので、回数は ${eq(`${V('v')} ÷ 2${V('L')}`)} です。`,
    },
  },
  // ---------------------------------------------------------- 3
  {
    title: '速さと力',
    scene: 'single',
    rate: 1,
    graph: 'factors',
    predict: {
      question: '球の速さを2倍にすると、壁が受ける平均の力は何倍になるだろう？',
      choices: ['2倍', '4倍', '8倍'],
      answer: 1,
    },
    controls: { v: speeds(`速さ ${V('v')}`, [4, 8, 12]), L: boxLength },
    initial: { v: 4, L: 2 },
    task: '箱の長さは変えずに、速さ 4.0 m/s と 8.0 m/s の力をはかってくらべよう。',
    action: { label: '10秒間の平均の力をはかる', time: () => MEASURE, rate: 4 },
    measure: (p) => ({
      v: p.v,
      L: p.L,
      J: impulseOnWall(BALL_MASS, 0, p.v, 0, (2 * p.L) / p.v, p.L),
      n: hits(0, p.v, 0, MEASURE, p.L) / MEASURE,
      F: impulseOnWall(BALL_MASS, 0, p.v, 0, MEASURE, p.L) / MEASURE,
    }),
    columns: [
      [`${V('v')} [m/s]`, (r) => sig(r.v)],
      [`${V('L')} [m]`, (r) => sig(r.L)],
      ['平均の力 [N]', (r) => sig(r.F)],
    ],
    ready: (rows) => rows.some((a) => a.v === 4 && rows.some((b) => b.v === 8 && b.L === a.L)),
    notReady: '同じ箱の長さで、速さ 4.0 m/s と 8.0 m/s の両方をはかろう。',
    result: () => '力は<b>4倍</b>になりました。速さが2倍になると、1回の力積が2倍になり、<b>しかも</b>当たる回数も2倍になるからです。',
    build: {
      lead: '平均の力は「1秒間に受ける力積の合計」です。これまでに作った2つの式が、そのままパーツになります。',
      lhs: '平均の力 =',
      parts: ['J', 'f'],
      answer: value(1, 1, { m: 1, v: 2, L: -1 }),
      answerHtml: `${frac(`${V('m')}${V('v')}${sq}`, V('L'))}`,
      answerParts: [['J', 'f'], []],
      partial: [['J'], []],
      hint: '「1回あたりの力積」と「1秒間の回数」から、1秒間の合計を出すには？',
      wrong: [
        [is(4, 1, { m: 1, v: 2, L: -1 }), `4倍になるのは、速さを2倍にしたときです。${V('v')}${sq} が、その働きをしていませんか？`],
        [is(2, 1, { m: 1, v: 1 }), '1回分の力積です。1秒間では、それを何回受けますか？'],
        [is(1, 2, { v: 1, L: -1 }), '1秒間の回数です。1回ごとに、どれだけの力積を受けますか？'],
        [letters({ m: 1, L: 1 }), '割り算になっています。1回分が何回あるか、と考えてみましょう。'],
      ],
    },
    done: {
      shelf: ['分子1個の平均の力', frac(`${V('m')}${V('v')}${sq}`, V('L'))],
      text: `<span class="cancel">${eq(`<s>2</s>${V('m')}${V('v')} × ${frac(V('v'), `<s>2</s>${V('L')}`)} = ${frac(`${V('m')}${V('v')}${sq}`, V('L'))}`)}</span>${V('v')} が2回かかるので、力は速さの<b>2乗</b>に比例します。`,
    },
  },
  // ---------------------------------------------------------- 4
  {
    title: 'ななめの衝突',
    scene: 'oblique',
    rate: 1,
    predict: {
      question: `壁に平行な速度 ${vy} だけを大きくすると、右の壁が受ける力は？`,
      choices: ['大きくなる', '変わらない', '小さくなる'],
      answer: 1,
    },
    controls: {
      vx: speeds(`壁に垂直 ${vx}`, [4, 8]),
      vy: speeds(`壁に平行 ${vy}`, [0, 3, 6]),
    },
    initial: { vx: 4, vy: 0 },
    task: `${vx} だけを変えた場合と、${vy} だけを変えた場合をくらべよう。`,
    action: { label: '10秒間の平均の力をはかる', time: () => MEASURE, rate: 4 },
    measure: (p) => ({
      vx: p.vx, vy: p.vy, v: Math.hypot(p.vx, p.vy), F: impulseOnWall(BALL_MASS, 0, p.vx, 0, MEASURE, BOX) / MEASURE,
    }),
    columns: [
      [`${vx} [m/s]`, (r) => sig(r.vx)],
      [`${vy} [m/s]`, (r) => sig(r.vy)],
      [`速さ ${V('v')} [m/s]`, (r) => sig(r.v)],
      ['平均の力 [N]', (r) => sig(r.F)],
    ],
    ready: (rows) => Boolean(pair(rows, 'vx', 'vy')) && Boolean(pair(rows, 'vy', 'vx')),
    notReady: `「${vx} だけを変えた場合」と「${vy} だけを変えた場合」の両方をはかろう。`,
    result: () => `${vy} を変えても、力は<b>変わりません</b>。衝突で向きが変わるのは、壁に垂直な ${vx} だけだからです。左右を往復する時間も、${vx} だけで決まります。`,
    build: {
      lead: `まっすぐ当たるときの力は ${eq(frac(`${V('m')}${V('v')}${sq}`, V('L')))} でした。ななめに当たるときは？`,
      lhs: '平均の力 =',
      parts: ['m', 'v', 'vx', 'vy', 'L'],
      answer: value(1, 1, { m: 1, vx: 2, L: -1 }),
      answerHtml: frac(`${V('m')}${vx}${sq}`, V('L')),
      answerParts: [['m', 'vx', 'vx'], ['L']],
      partial: [['m', 'vx'], ['L']],
      hint: `前のステップの式の ${V('v')} を、力に関係する速度に置きかえてみましょう。`,
      wrong: [
        [has('vy'), `${vy} だけを変えたとき、力は変わりましたか？`],
        [has('v'), `${vy} を大きくすると、速さ ${V('v')} も大きくなります。そのとき、力は変わりましたか？`],
        [is(1, 1, { m: 1, vx: 1, L: -1 }), `${vx} を2倍にしたとき、力は何倍になりましたか？`],
      ],
    },
    done: {
      shelf: ['分子1個（ななめ）', frac(`${V('m')}${vx}${sq}`, V('L'))],
      text: `右の壁を押す力に効くのは、<b>壁に垂直な速度 ${vx}</b> だけです。`,
    },
  },
  // ---------------------------------------------------------- 5
  {
    title: 'たくさんの分子',
    scene: 'gas',
    rate: 1,
    graph: 'force',
    note: `今度は立体の箱です。分子ごとに、速さも向きもちがいます。`,
    predict: {
      question: '分子を1個から1000個に増やすと、右の壁が受ける力のグラフはどうなるだろう？',
      choices: ['はげしくゆれ続ける', 'ならされて、ほぼ一定になる', '打ち消し合って、0に近づく'],
      answer: 1,
    },
    controls: { N: count([1, 10, 100, 1000]) },
    initial: { N: 1 },
    gas: (p) => makeGas({ N: p.N, L: BOX, vrms: 4, seed: SEED }),
    mass: BALL_MASS,
    task: '分子の数を変えて、力のグラフを見くらべよう。1個と1000個は必ずはかること。',
    action: { label: '10秒間の平均の力をはかる', time: () => MEASURE, rate: 4 },
    measure: (p, gas) => ({ N: p.N, vx2: meanSquares(gas).x, F: forceOnWall(gas, BALL_MASS, 0, MEASURE) }),
    columns: [
      [`${V('N')} [個]`, (r) => r.N],
      [`${vx2} [m²/s²]`, (r) => sig(r.vx2, 3)],
      ['平均の力 [N]', (r) => sig(r.F, 3)],
    ],
    ready: (rows) => [1, 1000].every((n) => rows.some((r) => r.N === n)),
    notReady: '1個と1000個の両方をはかろう。',
    result: () => '1個ではとびとびだった力が、1000個では<b>ほぼ一定</b>になりました。実際の気体の分子はけたちがいに多いので、ゆれはまったく感じられません。',
    build: {
      lead: `${vx} は分子ごとにちがうので、2乗の平均 ${eq(`${vx2} = ${frac(`${vx}<sub>1</sub>${sq} + ${vx}<sub>2</sub>${sq} + …`, V('N'))}`)} を使います。${V('N')} 個分の力の合計は？`,
      lhs: '全体の平均の力 =',
      parts: ['N', 'm', 'vx2', 'L'],
      answer: value(1, 1, { N: 1, m: 1, vx2: 1, L: -1 }),
      answerHtml: frac(`${V('N')}${V('m')}${vx2}`, V('L')),
      answerParts: [['N', 'm', 'vx2'], ['L']],
      partial: [['m', 'vx2'], ['L']],
      hint: `1個分の力は ${frac(`${V('m')}${vx}${sq}`, V('L'))} でした。平均の1個が ${V('N')} 個あると考えましょう。`,
      wrong: [
        [lacks('N'), '分子1個分の平均の力です。箱の中には、何個ありますか？'],
        [letters({ N: 1, m: 1, vx2: 2, L: -1 }), `${vx2} は、すでに2乗してあります。`],
        [letters({ N: 1, m: 1, vx2: 1, L: 1 }), '箱が長いと、当たる回数は増えましたか？ 減りましたか？'],
        [letters({ N: -1, m: 1, vx2: 1, L: -1 }), '分子の数を増やすと、力は大きくなりましたか？ 小さくなりましたか？'],
      ],
    },
    done: {
      shelf: ['全体の平均の力', frac(`${V('N')}${V('m')}${vx2}`, V('L'))],
      text: '多数の分子の<b>平均</b>を考えると、とびとびの衝突が一定の力になります。',
    },
  },
  // ---------------------------------------------------------- 6
  {
    title: '3つの方向',
    scene: 'gas',
    rate: 1,
    graph: 'directions',
    predict: {
      question: `分子の速度は、あらゆる方向を向いています。${vx2} は、${v2} の何倍くらいだろう？`,
      choices: [frac('1', '2'), frac('1', '3'), frac('1', '6')],
      answer: 1,
    },
    controls: { N: count([10, 100, 1000]) },
    initial: { N: 10 },
    gas: (p, shuffle) => makeGas({ N: p.N, L: BOX, vrms: 4, seed: SEED + shuffle }),
    mass: BALL_MASS,
    task: '分子を何度か入れかえて、3方向の棒の長さをくらべよう。1000個でも調べること。箱は指で回せます。',
    action: { label: '分子を入れかえて調べる', time: () => 0, shuffle: true },
    measure: (p, gas) => ({ N: p.N, ...meanSquares(gas) }),
    keepAll: true,
    columns: [
      [`${V('N')} [個]`, (r) => r.N],
      [vx2, (r) => r.x.toFixed(1)],
      [vy2, (r) => r.y.toFixed(1)],
      [vz2, (r) => r.z.toFixed(1)],
      [v2, (r) => r.total.toFixed(1)],
    ],
    ready: (rows) => rows.length >= 3 && rows.some((r) => r.N === 1000),
    notReady: '3回以上、そのうち1回は1000個で調べよう。',
    result: () => `分子が多いほど、3方向の値はそろいます。特別な方向はないので、${vx2} は ${v2} の<b>1/3</b> です。`,
    build: {
      lead: `箱は1辺 ${V('L')} の立方体なので、力を面積 ${V('L')}${sq} で割ると ${eq(`${V('p')} = ${frac(`${V('N')}${V('m')}${vx2}`, `${V('L')}<sup>3</sup>`)} = ${frac(`${V('N')}${V('m')}${vx2}`, V('V'))}`)} です。${vx2} を ${v2} で書き直すと？`,
      lhs: `圧力 ${V('p')} =`,
      parts: ['N', 'm', 'V', 'v2'],
      answer: value(1, 3, { N: 1, m: 1, v2: 1, V: -1 }),
      answerHtml: frac(`${V('N')}${V('m')}${v2}`, `3${V('V')}`),
      answerParts: [['N', 'm', 'v2'], ['3', 'V']],
      partial: [['N', 'm', 'v2'], ['V']],
      hint: `${eq(`${v2} = ${vx2} + ${vy2} + ${vz2}`)} で、右辺の3つは同じ大きさです。${vx2} は ${v2} の何倍ですか？`,
      wrong: [
        [is(1, 6, { N: 1, m: 1, v2: 1, V: -1 }), `向きは6つありますが、${V('x')}・${V('y')}・${V('z')} の方向はいくつですか？`],
        [is(1, 2, { N: 1, m: 1, v2: 1, V: -1 }), 'たてと横だけで分けています。箱には奥行きもあります。'],
        [is(1, 1, { N: 1, m: 1, v2: 1, V: -1 }), `${vx2} を、そのまま ${v2} に置きかえています。棒の長さは同じでしたか？`],
        [is(3, 1, { N: 1, m: 1, v2: 1, V: -1 }), `${vx2} と ${v2} では、どちらが大きいですか？`],
        [letters({ N: 1, m: 1, v2: 1, V: 1 }), '同じ数の分子を大きな箱に入れると、圧力は大きくなりますか？'],
      ],
    },
    done: {
      shelf: ['圧力', `${V('p')} = ${frac(`${V('N')}${V('m')}${v2}`, `3${V('V')}`)}`],
      text: `両辺に ${V('V')} をかけると、${eq(`${V('p')}${V('V')} = ${frac('1', '3')}${V('N')}${V('m')}${v2}`)}。目に見える圧力と体積が、分子の運動とつながりました。`,
    },
  },
  // ---------------------------------------------------------- 7
  {
    title: '温度の正体',
    scene: 'gas',
    real: true, // 実際の分子の速さ。350分の1の速さで表示する
    rate: 1 / 350,
    graph: 'temperature',
    note: 'ここからは本物のヘリウム分子です。速すぎるので、350分の1の速さで見せています。',
    predict: {
      question: '分子の速さをすべて2倍にすると、気体の絶対温度は何倍になるだろう？',
      choices: ['変わらない', '2倍', '4倍'],
      answer: 2,
    },
    controls: {
      u: {
        label: `2乗平均速度 √${v2}`,
        unit: 'm/s',
        options: [[1000, '1000'], [1400, '1400'], [1700, '1700'], [2000, '2000']],
      },
    },
    initial: { u: 1000 },
    gas: (p) => makeGas({ N: 1000, L: BOX, vrms: p.u, seed: SEED }),
    mass: M_HE,
    task: `壁が受ける圧力 ${V('p')} をはかると、${eq(`${V('p')}${V('V')} = ${V('N')}${V('k')}${V('T')}`)} から温度 ${V('T')} が決まります。1000 m/s と 2000 m/s をふくめて、3通り以上はかろう。`,
    action: { label: '圧力をはかって温度を求める', time: () => MEASURE / 350, rate: 4 / 350 },
    measure: (p, gas) => {
      const pV = pressure(gas, M_HE, 0, MEASURE / 350) * BOX ** 3;
      return { u: p.u, E: 0.5 * M_HE * meanSquares(gas).total, T: pV / (gas.N * K_B) };
    },
    columns: [
      [`√${v2} [m/s]`, (r) => r.u],
      [`${frac('1', '2')}${V('m')}${v2} [10⁻²¹ J]`, (r) => sig(r.E * 1e21, 3)],
      [`温度 ${V('T')} [K]`, (r) => sig(r.T, 3)],
    ],
    ready: (rows) => rows.length >= 3 && [1000, 2000].every((u) => rows.some((r) => r.u === u)),
    notReady: '1000 m/s と 2000 m/s をふくめて、3通り以上はかろう。',
    result: () => `温度は<b>4倍</b>になりました。グラフは原点を通る直線です。絶対温度は、分子の運動エネルギーの平均に<b>比例</b>しています。`,
    build: {
      lead: `分子の運動から ${eq(`${V('p')}${V('V')} = ${frac('1', '3')}${V('N')}${V('m')}${v2}`)}、状態方程式から ${eq(`${V('p')}${V('V')} = ${V('n')}${V('R')}${V('T')} = ${V('N')}${V('k')}${V('T')}`)}。右辺どうしを等しいとおいて、運動エネルギーの平均を求めよう。`,
      foot: `${V('k')} はボルツマン定数。気体定数 ${V('R')} をアボガドロ定数で割った、分子1個あたりの定数です。`,
      lhs: `${frac('1', '2')}${V('m')}${v2} =`,
      parts: ['k', 'T'],
      answer: value(3, 2, { k: 1, T: 1 }),
      answerHtml: `${frac('3', '2')}${V('k')}${V('T')}`,
      answerParts: [['3', 'k', 'T'], ['2']],
      partial: [['k', 'T'], ['2']],
      hint: `${eq(`${frac('1', '3')}${V('m')}${v2} = ${V('k')}${V('T')}`)} の両辺を何倍すると、左辺が ${eq(`${frac('1', '2')}${V('m')}${v2}`)} になりますか？`,
      wrong: [
        [is(1, 2, { k: 1, T: 1 }), '1方向分のエネルギーです。3方向では、どうなりますか？'],
        [is(1, 1, { k: 1, T: 1 }), `${frac('1', '3')}${V('m')}${v2} なら、その式で正解です。左辺の ${frac('1', '3')} と ${frac('1', '2')} のちがいは？`],
        [is(1, 3, { k: 1, T: 1 }), `${frac('1', '3')} は、左辺のほうについていました。`],
        [is(2, 3, { k: 1, T: 1 }), '何倍するかが、逆になっています。'],
        [is(3, 1, { k: 1, T: 1 }), `${V('m')}${v2} なら、その式で正解です。左辺には ${frac('1', '2')} がついています。`],
      ],
    },
    done: {
      shelf: ['運動エネルギーの平均', `${frac('1', '2')}${V('m')}${v2} = ${frac('3', '2')}${V('k')}${V('T')}`],
      text: '<b>絶対温度は、分子の運動エネルギーの平均を表しています。</b>「熱い」とは、分子が激しく動いていることです。',
    },
  },
];

export const FINISH = {
  title: '組み立て完了',
  lead: `分子1個の衝突 2${V('m')}${V('v')} から出発して、温度の正体までたどり着きました。`,
  main: [
    `${V('p')}${V('V')} = ${frac('1', '3')}${V('N')}${V('m')}${v2}`,
    `${frac('1', '2')}${V('m')}${v2} = ${frac('3', '2')}${V('k')}${V('T')}`,
  ],
  notes: [
    ['同じ温度なら、軽い分子ほど速い', `温度が同じなら ${frac('1', '2')}${V('m')}${v2} も同じです。300 K での2乗平均速度は、ヘリウムが約1370 m/s、窒素が約520 m/s です。`],
    ['分子どうしの衝突は、考えなくてよいの？', `同じ質量の分子が弾性衝突しても、運動エネルギーの合計は変わりません。1個ずつの速度が変わっても、全体の ${v2} は変わらないので、圧力の式はそのまま成り立ちます。`],
  ],
  link: ['気体の状態変化へ進む（熱力学第一法則シミュレーター）', 'https://shin-phys.github.io/thermo_dynamics/'],
};
