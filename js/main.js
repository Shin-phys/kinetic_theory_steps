// ============================================================
// ステップの進行と画面の組み立て
// ============================================================
import { STEPS, PARTS, NUMBERS, COMMON_WRONG, FINISH, BOX, FORCE_WINDOW } from './steps.js';
import {
  emptyFormula, formulaOf, put, slash, moveTo, backspace, isComplete, evaluate, sameValue, sameLetters,
} from './formula.js';
import { forceOnWall, meanSquares } from './physics.js';
import { createBoxView } from './view-box.js';
import { drawForce, drawDirections, drawTemperature, drawFactors } from './view-graph.js';

const $ = (id) => document.getElementById(id);
const [nav, panel, shelf, boxCanvas, graphCanvas] = ['nav', 'panel', 'shelf', 'box', 'graph'].map($);
const boxView = createBoxView(boxCanvas);

// ---- クリアの記録（この端末だけに残る。使えない環境では残さない） ----
const STORE = 'kinetic_theory_steps';
const openAll = new URLSearchParams(location.search).has('all'); // ?all で全ステップを開く（先生用）
let cleared = 0; // 続けてクリアしたステップの数
try { cleared = Math.min(STEPS.length, Number(localStorage.getItem(STORE)) || 0); } catch { /* 記録なしで続ける */ }
const saveCleared = (n) => {
  cleared = Math.max(cleared, n);
  try { localStorage.setItem(STORE, String(cleared)); } catch { /* 記録なしで続ける */ }
};

// ---- いまの状態 ----
let index = 0;
let step = STEPS[0];
let st; // ステップの進み具合
let sim; // シミュレーション

function openStep(n) {
  index = n;
  if (n < STEPS.length) {
    step = STEPS[n];
    st = {
      phase: step.predict ? 'predict' : 'intro',
      choice: null,
      rows: [],
      ran: 0,
      asking: false,
      askNote: '',
      formula: emptyFormula(),
      misses: 0,
      locked: false,
      message: null,
      open: false,
    };
    sim = { params: { ...step.initial }, t: 0, run: null, hold: Boolean(step.action && index === 1), shuffle: 0, samples: [] };
    refreshGas();
  }
  render();
  window.scrollTo({ top: 0 });
}

function refreshGas() {
  sim.gas = step.gas ? step.gas(sim.params, sim.shuffle) : null;
  sim.samples = [];
  sim.stats = sim.gas ? meanSquares(sim.gas) : null;
}

// ---- シミュレーションを動かす ----
function startRun() {
  const { action } = step;
  if (action.shuffle) {
    sim.shuffle += 1;
    refreshGas();
  }
  const length = action.time(sim.params);
  if (length === 0) { finishRun(); return; }
  sim.t = 0;
  sim.samples = [];
  sim.hold = false;
  sim.run = { length, rate: action.rate ?? step.rate };
  st.asking = false;
  st.askNote = '';
  render();
  if (matchMedia('(max-width: 799px)').matches) window.scrollTo({ top: 0, behavior: 'smooth' }); // 箱が見える位置へ
}

function finishRun() {
  if (sim.run) sim.t = sim.run.length;
  sim.run = null;
  sim.hold = Boolean(step.action.hold) || index === 1;
  if (step.action.ask) st.asking = true;
  else record();
  render();
}

/** 測定結果を表に加える（同じ条件の行は置きかえる） */
function record() {
  const row = step.measure(sim.params, sim.gas);
  if (step.keepAll) st.rows = [...st.rows, row].slice(-6);
  else {
    const keys = Object.keys(sim.params);
    st.rows = [...st.rows.filter((r) => keys.some((k) => r[k] !== row[k])), row];
  }
  st.ran += 1;
  if (st.locked) {
    st.locked = false;
    st.message = { ...st.message, checked: true };
  }
  st.lastRow = row;
}

function answerCount(n) {
  const right = step.measure(sim.params, sim.gas)[step.askKey];
  if (n === right) {
    st.asking = false;
    st.askNote = '';
    sim.hold = false;
    record();
  } else {
    st.askNote = '数がちがうようです。もう一度動かして、右の壁が光った回数を数えてみよう。';
  }
  render();
}

function setParam(key, x) {
  sim.params = { ...sim.params, [key]: x };
  sim.t = 0;
  sim.run = null;
  sim.hold = index === 1;
  st.asking = false;
  st.askNote = '';
  refreshGas();
  render();
}

// ---- 式の判定 ----
function judge() {
  const { build } = step;
  if (!isComplete(st.formula) || st.locked) return;
  const x = evaluate(st.formula, PARTS);
  if (sameValue(x, build.answer)) { finishStep(false); return; }
  st.misses += 1;
  st.locked = true;
  const text = build.wrong.find(([test]) => test(x))?.[1]
    ?? (sameLetters(x, build.answer) ? COMMON_WRONG.coefficient : COMMON_WRONG.letters);
  st.message = { text, checked: false };
  if (st.misses === 3) st.formula = formulaOf(...build.partial);
  render();
  panel.querySelector('.message')?.scrollIntoView({ block: 'nearest' });
}

function finishStep(shown) {
  st.phase = 'done';
  st.shown = shown;
  saveCleared(index + 1);
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ---- 画面の部品 ----
const choiceName = (n) => step.predict.choices[n];

function formulaHtml(f, active) {
  const line = (ids) => {
    const out = [];
    const power = new Map();
    ids.forEach((id) => power.set(id, (power.get(id) ?? 0) + 1));
    const seen = new Set();
    ids.forEach((id) => {
      const part = PARTS[id];
      if (!part.digit && seen.has(id)) return; // 同じ文字は2乗、3乗…にまとめる
      seen.add(id);
      const p = part.digit ? 1 : power.get(id);
      const body = p > 1 ? `${part.block || id.endsWith('2') ? `(${part.html})` : part.html}<sup>${p}</sup>` : part.html;
      const times = out.length && (part.digit || part.block || PARTS[out.last]?.block) ? '<span class="times">×</span>' : '';
      out.push(times + body);
      out.last = id;
    });
    return out.join('');
  };
  const slot = (name) => {
    const on = active && f.cursor === name;
    const body = f[name].length ? line(f[name]) : (name === 'num' && f.frac && !on ? '1' : '');
    return `<button type="button" class="slot${on ? ' on' : ''}" data-do="cursor" data-arg="${name}"
      aria-label="${name === 'num' ? (f.frac ? '分子' : '式') : '分母'}"><span>${body}</span>${on ? '<i class="caret"></i>' : ''}</button>`;
  };
  return f.frac ? `<span class="frac big">${slot('num')}${slot('den')}</span>` : slot('num');
}

const button = (label, act, arg = '', cls = '', disabled = false) => `<button type="button" class="${cls}" data-do="${act}" data-arg="${arg}"${disabled ? ' disabled' : ''}>${label}</button>`;

function phases() {
  const names = [['predict', '予想する'], ['operate', '操作する'], ['build', '式を組む']];
  const now = st.phase === 'done' ? 3 : names.findIndex(([p]) => p === st.phase);
  return `<ol class="phases">${names.map(([, name], i) => `<li class="${i === now ? 'now' : i < now ? 'past' : ''}"${i === now ? ' aria-current="step"' : ''}>${name}</li>`).join('')}</ol>`;
}

const heading = () => `<p class="step-name">ステップ${index}　${step.title}</p>`;

function introPanel() {
  const { intro } = step;
  return `${heading()}<h2>${intro.question}</h2>
    ${st.open
    ? `<p>${intro.after}</p><p>${intro.next}</p>${button('分子1個から始める', 'clear', '', 'primary')}`
    : `<p>${intro.lead}</p>${button(intro.button, 'peek', '', 'primary')}`}`;
}

function predictPanel() {
  const { predict } = step;
  return `${heading()}${phases()}
    ${step.note ? `<p class="note">${step.note}</p>` : ''}
    <h2>${predict.question}</h2>
    <div class="choices">${predict.choices.map((c, i) => button(c, 'choose', i, 'choice')).join('')}</div>`;
}

function controls() {
  return Object.entries(step.controls).map(([key, c]) => `
    <div class="control"><span class="control-name">${c.label}<small>[${c.unit}]</small></span>
      <span class="segments" role="group">${c.options.map(([x, name]) => `<button type="button" data-do="param" data-arg="${key}:${x}" aria-pressed="${sim.params[key] === x}">${name}</button>`).join('')}</span></div>`).join('');
}

function table(mark = true) {
  if (!st.rows.length) return '';
  const rows = [...st.rows];
  if (!step.keepAll) {
    const keys = Object.keys(sim.params);
    rows.sort((a, b) => keys.map((k) => a[k] - b[k]).find((d) => d) ?? 0);
  }
  return `<div class="table"><table><thead><tr>${step.columns.map(([name]) => `<th>${name}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr class="${mark && r === st.lastRow ? 'new' : ''}">${step.columns.map(([, show]) => `<td>${show(r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function operatePanel() {
  const ok = step.ready(st.rows);
  const right = st.choice === step.predict.answer;
  const back = st.message; // 立式から確かめに来た
  let next = '';
  if (ok) {
    next = `<div class="result"><p class="verdict">${right ? `予想どおり：${choiceName(st.choice)}` : `予想：${choiceName(st.choice)}　→　結果：${choiceName(step.predict.answer)}`}</p>
      <p>${step.result()}</p></div>
      ${button(back ? '式にもどる' : '式を組み立てる', 'build', '', 'primary', Boolean(back) && st.locked)}`;
  } else if (st.rows.length) next = `<p class="note">${step.notReady}</p>`;
  return `${heading()}${phases()}
    ${back?.text && st.locked ? `<p class="message">${back.text}</p><p class="note">1回動かして確かめると、式にもどれます。</p>` : `<p class="task">${step.task}</p>`}
    ${controls()}
    ${button(sim.run ? '測定中…' : step.action.label, 'run', '', ok && !(back && st.locked) ? 'secondary wide' : 'primary', Boolean(sim.run))}
    ${st.asking ? `<div class="ask"><p>${step.action.ask}</p><div class="counts">${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => button(n, 'count', n)).join('')}</div>${st.askNote ? `<p class="message">${st.askNote}</p>` : ''}</div>` : ''}
    ${table()}${next}`;
}

function momentumFigure() {
  return `<div class="momentum" aria-hidden="true">
    <span>前</span><i class="arrow right"></i><span><var>mv</var></span>
    <span>後</span><i class="arrow left"></i><span>−<var>mv</var></span></div>`;
}

function buildPanel() {
  const { build } = step;
  const { misses, locked, message } = st;
  const key = (id) => `<button type="button" class="tile${PARTS[id].block ? ' block' : ''}${PARTS[id].digit ? ' digit' : ''}" data-do="put" data-arg="${id}" aria-label="${PARTS[id].name}">${PARTS[id].html}</button>`;
  let note = '';
  if (locked) {
    note = `<div class="message"><p>${message.text}</p>
      ${misses >= 3 ? '<p>途中まで置いておきました。</p>' : ''}
      ${button('動かして確かめる', 'operate', '', 'secondary')}
      ${misses >= 3 ? button('答えを見て進む', 'show', '', 'link') : ''}</div>`;
  } else if (misses >= 3) {
    note = `<div class="message hint"><p>${build.hint}</p>${button('答えを見て進む', 'show', '', 'link')}</div>`;
  } else if (misses === 2) note = `<div class="message hint"><p>${build.hint}</p></div>`;
  else if (message) note = `<div class="message"><p>${message.text}</p></div>`;
  return `${heading()}${phases()}
    <div class="recall"><p>はかった結果</p>${table(false)}</div>
    <p class="lead">${build.lead}</p>
    ${build.figure === 'momentum' ? momentumFigure() : ''}
    <div class="formula"><span class="lhs">${build.lhs}</span><span class="rhs">${formulaHtml(st.formula, true)}</span></div>
    <div class="pad">
      <div class="row digits">${NUMBERS.map(key).join('')}<button type="button" class="tile op" data-do="slash" aria-label="分数にする">/</button></div>
      <div class="row letters">${build.parts.map(key).join('')}</div>
      <div class="row edit">${button('1つ消す', 'back')}${button('全部消す', 'reset')}${button('判定', 'judge', '', 'judge', locked || !isComplete(st.formula))}</div>
    </div>
    ${note}
    ${build.foot ? `<p class="note">${build.foot}</p>` : ''}`;
}

function donePanel() {
  const last = index === STEPS.length - 1;
  return `${heading()}${phases()}
    <div class="formula done"><span class="lhs">${step.build.lhs}</span><span class="rhs">${step.build.answerHtml}</span></div>
    <p class="verdict">${st.shown ? '答えはこの式です' : '正解です'}</p>
    <p>${step.done.text}</p>
    ${button(last ? '完成した式を見る' : `次へ：${STEPS[index + 1].title}`, 'next', '', 'primary')}`;
}

function finishPanel() {
  return `<h2>${FINISH.title}</h2><p>${FINISH.lead}</p>
    ${FINISH.main.map((f) => `<div class="formula done"><span class="rhs">${f}</span></div>`).join('')}
    ${FINISH.notes.map(([t, s]) => `<h3>${t}</h3><p>${s}</p>`).join('')}
    <p><a class="primary" href="${FINISH.link[1]}">${FINISH.link[0]}</a></p>`;
}

function renderNav() {
  nav.innerHTML = STEPS.map((s, i) => {
    const can = openAll || i <= cleared;
    return `<button type="button" data-do="go" data-arg="${i}" class="${i < cleared ? 'past' : ''}"${i === index ? ' aria-current="step"' : ''}${can ? '' : ' disabled'} aria-label="ステップ${i} ${s.title}">${i}</button>`;
  }).join('');
}

function renderShelf() {
  const upTo = index >= STEPS.length ? STEPS.length : index + (st.phase === 'done' ? 1 : 0);
  const items = STEPS.slice(1, upTo).map((s) => `<li><small>${s.done.shelf[0]}</small><span>${s.done.shelf[1]}</span></li>`);
  shelf.innerHTML = items.length ? `<h2>これまでの式</h2><ol>${items.join('')}</ol>` : '';
}

function render() {
  const finished = index >= STEPS.length;
  document.body.dataset.phase = finished ? 'finish' : st.phase;
  document.body.dataset.step = index;
  panel.innerHTML = finished ? finishPanel() : {
    intro: introPanel, predict: predictPanel, operate: operatePanel, build: buildPanel, done: donePanel,
  }[st.phase]();
  graphCanvas.hidden = finished || !step.graph || !['operate', 'build', 'done'].includes(st.phase);
  renderNav();
  renderShelf();
}

// ---- 操作 ----
const actions = {
  go: (n) => openStep(Number(n)),
  peek: () => { st.open = true; render(); },
  clear: () => { saveCleared(1); openStep(1); },
  choose: (n) => {
    st.choice = Number(n);
    st.phase = 'operate';
    sim.t = 0;
    sim.samples = [];
    render();
  },
  param: (arg) => { const [key, x] = arg.split(':'); setParam(key, Number(x)); },
  run: startRun,
  count: (n) => answerCount(Number(n)),
  operate: () => { st.phase = 'operate'; render(); },
  build: () => { st.phase = 'build'; sim.hold = index === 1; render(); },
  put: (id) => edit(put(st.formula, id)),
  slash: () => edit(slash(st.formula)),
  cursor: (name) => edit(moveTo(st.formula, name)),
  back: () => edit(backspace(st.formula)),
  reset: () => edit(emptyFormula()),
  judge,
  show: () => finishStep(true),
  next: () => openStep(index + 1),
};

function edit(f) {
  st.formula = f;
  render();
}

document.addEventListener('click', (e) => {
  const target = e.target.closest('[data-do]');
  if (!target || target.disabled) return;
  const { do: act, arg } = target.dataset;
  const again = `[data-do="${act}"][data-arg="${CSS.escape(arg ?? '')}"]`;
  actions[act](arg);
  if (e.detail === 0) document.querySelector(again)?.focus(); // キーボードで押したときは位置を保つ
});

document.addEventListener('keydown', (e) => {
  if (index >= STEPS.length || st.phase !== 'build' || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  if (k === 'Enter') {
    if (e.target.closest?.('button')) return; // 選んでいるボタンを優先
    judge();
  } else if (k === 'Backspace') actions.back();
  else if (k === '/') actions.slash();
  else {
    const id = [...NUMBERS, ...step.build.parts].find((p) => PARTS[p].key === k.toLowerCase());
    if (!id) return;
    actions.put(id);
  }
  e.preventDefault();
});

// ---- 毎フレームの描画 ----
function drawGraph() {
  if (graphCanvas.hidden || !graphCanvas.clientWidth) return;
  if (step.graph === 'force') {
    drawForce(graphCanvas, {
      samples: sim.samples,
      scale: (sim.gas.N * step.mass * sim.stats.x) / BOX, // 縦軸の目盛りを決めるためだけに使う
      measured: st.rows.find((r) => r.N === sim.params.N)?.F,
    });
  } else if (step.graph === 'directions') drawDirections(graphCanvas, sim.stats);
  else if (step.graph === 'temperature') drawTemperature(graphCanvas, { rows: st.rows, line: step.ready(st.rows) });
  else {
    const slow = st.rows.find((r) => r.v === 4 && st.rows.some((q) => q.v === 8 && q.L === r.L));
    drawFactors(graphCanvas, { slow, fast: slow && st.rows.find((r) => r.v === 8 && r.L === slow.L) });
  }
}

let before = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - before) / 1000);
  before = now;
  if (index < STEPS.length) {
    const rate = sim.run?.rate ?? step.rate ?? 1;
    if (!sim.hold) sim.t += dt * rate;
    const over = sim.run && sim.t >= sim.run.length;
    if (over) sim.t = sim.run.length;
    if (step.graph === 'force' && !sim.hold) {
      const from = Math.max(0, sim.t - FORCE_WINDOW);
      if (sim.t > from) sim.samples.push({ t: sim.t, F: forceOnWall(sim.gas, step.mass, from, from + FORCE_WINDOW) });
      if (sim.samples.length > 900) sim.samples.splice(0, 300);
    }
    if (over) finishRun();
    boxView.draw({
      scene: step.scene,
      params: sim.params,
      gas: sim.gas,
      t: sim.t,
      dt,
      rate,
      once: index === 1,
      trail: step.trail,
      moving: !sim.hold,
      clock: Boolean(sim.run) || st.asking,
      clockScale: step.real ? 350 : 0,
      open: st.open,
    });
    drawGraph();
  }
  requestAnimationFrame(tick);
}

openStep(Math.min(cleared, STEPS.length - 1));
requestAnimationFrame(tick);
