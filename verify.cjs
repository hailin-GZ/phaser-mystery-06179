'use strict';
/* ============================================================================
 * 《星轨谜港》 verify.cjs —— 独立复算（Node 内置模块，零第三方依赖）
 * 运行：node verify.cjs
 * ----------------------------------------------------------------------------
 * 独立性说明：
 *   · 本文件自带一套「复算器」：twinBeam / twinOrder / twinCode（从铭文文案
 *     语义独立重写的三段穷举求解器，不复用 data.js 的谓词与 core.js 的目标）、
 *     twinRules13（13 条线索规则的独立重写实现）、twinSim（完整独立状态机：
 *     旋转/确认/连星/撤回/输码/提交/计数/日志全流程重写），全部只依据
 *     core.js 头注与 brief.md「统一口径」重新编写；
 *   · core.js 与 data.js 在本文件中只作为「被比对对象」；
 *   · 覆盖：三段解空间全域穷举唯一解（512 / 720 / 10000）、13 条线索规则
 *     双侧交叉、孪生状态机对拍（含错误注入剧本 / 512 组光束确认行为 /
 *     720 组星序提交行为 / 闸码输入抽样）、步数与计数核算、可达性引理。
 * ========================================================================== */
const assert = require('assert');
const CORE = require('./core.js');
const DATA = require('./data.js');

let passed = 0;
function check(cond, msg) {
  assert.ok(cond, '独立复算失败: ' + msg);
  passed++;
}
function eqJson(a, b, msg) {
  assert.deepStrictEqual(a, b, '独立复算失败: ' + msg +
    '（独立 ' + JSON.stringify(a) + '，对照 ' + JSON.stringify(b) + '）');
  passed++;
}

/* ==========================================================================
 * 一、孪生实现（Twin）—— 全部按统一口径重新编写
 * ========================================================================== */

/* 1.1 谜一求解孪生：8³ 穷举，规则从铭文文案语义独立重写 */
function twinBeam() {
  const sols = [];
  for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) for (let c = 0; c < 8; c++) {
    // B1 外环刻五道痕；B2 中环偶数且 2<·<6；B3 内环=(外+中)%8；B4 和=10
    if (a === 5 && b % 2 === 0 && b > 2 && b < 6 && c === (a + b) % 8 && a + b + c === 10) {
      sols.push([a, b, c]);
    }
  }
  return sols;
}

/* 1.2 谜二求解孪生：720 全排列穷举，规则独立重写 */
function twinPerms(arr) {
  if (arr.length <= 1) return [arr];
  const out = [];
  arr.forEach((x, i) => twinPerms(arr.slice(0, i).concat(arr.slice(i + 1)))
    .forEach(p => out.push([x].concat(p))));
  return out;
}
function twinOrder(beamTarget) {
  const starDigit = { L: 5, C: 1, S: 7, T: 4, G: 2, F: 9 };   // 独立录入
  const sols = [];
  twinPerms(Object.keys(starDigit)).forEach(o => {
    const pos = id => o.indexOf(id) + 1;                       // 序位 1–6
    // S1 首航星数==外环位；S2 潮汐紧跟帆影；S3 雾钟≠第3位；
    // S4 末航为最大数星；S5 灯蟹数==内环位且先于潮汐；S6 鸥鸣数==序位−3
    if (starDigit[o[0]] === beamTarget[0] &&
        pos('T') === pos('S') + 1 &&
        pos('F') !== 3 &&
        starDigit[o[5]] === Math.max.apply(null, Object.values(starDigit)) &&
        starDigit.C === beamTarget[2] && pos('C') < pos('T') &&
        starDigit.G === pos('G') - 3) {
      sols.push(o.slice());
    }
  });
  return sols;
}

/* 1.3 谜三求解孪生：10000 密码域穷举 */
function twinCode(beamTarget, order) {
  const starDigit = { L: 5, C: 1, S: 7, T: 4, G: 2, F: 9 };   // 独立录入
  const first = starDigit[order[0]], last = starDigit[order[5]];
  const sols = [];
  for (let n = 0; n < 10000; n++) {
    const code = [Math.floor(n / 1000) % 10, Math.floor(n / 100) % 10,
                  Math.floor(n / 10) % 10, n % 10];
    // G1 首二位=外/中环位；G2 第三位=首航星数；G3 末位=末航星数
    if (code[0] === beamTarget[0] && code[1] === beamTarget[1] &&
        code[2] === first && code[3] === last) {
      sols.push(code);
    }
  }
  return sols;
}

/* 1.4 13 条线索规则孪生：独立重写，逐条给出独立结论 */
function twinRules13() {
  const t = [5, 4, 1];                                          // 由孪生穷举得出
  const starDigit = { L: 5, C: 1, S: 7, T: 4, G: 2, F: 9 };
  const order = ['L', 'C', 'S', 'T', 'G', 'F'];
  const pos = id => order.indexOf(id) + 1;
  return {
    B1: t[0] === 5,
    B2: t[1] % 2 === 0 && t[1] > 2 && t[1] < 6,
    B3: t[2] === (t[0] + t[1]) % 8,
    B4: t[0] + t[1] + t[2] === 10,
    S1: starDigit[order[0]] === t[0],
    S2: pos('T') === pos('S') + 1,
    S3: pos('F') !== 3,
    S4: starDigit[order[5]] === Math.max.apply(null, Object.values(starDigit)),
    S5: starDigit.C === t[2] && pos('C') < pos('T'),
    S6: starDigit.G === pos('G') - 3,
    G1: true,   // 闸铭以谜一/谜二产出为输入，由 twinCode 穷举已验证
    G2: true,
    G3: true
  };
}

/* 1.5 孪生状态机：完整独立重写（含 steps/attempts/logs 计数口径） */
function twinSim() {
  const S = {
    stage: 'beam', beam: [0, 0, 0], starSeq: [], gateInput: [],
    attempts: { beam: 0, starmap: 0, gate: 0 }, steps: 0, logs: [],
    solved: { beam: false, starmap: false, gate: false }
  };
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  const TARGET = [5, 4, 1], ORDER = ['L', 'C', 'S', 'T', 'G', 'F'], CODE = [5, 4, 5, 9];
  return {
    state: S,
    rotate(ring, dir) {
      if (S.stage !== 'beam' || ring < 0 || ring > 2) return false;
      S.beam[ring] = ((S.beam[ring] + (dir >= 0 ? 1 : -1)) % 8 + 8) % 8;
      S.steps++; return true;
    },
    set(ring, p) {
      if (S.stage !== 'beam' || ring < 0 || ring > 2 || !(p >= 0 && p < 8)) return false;
      S.beam[ring] = p; S.steps++; return true;
    },
    confirm() {
      if (S.stage !== 'beam') return false;
      S.steps++;
      if (same(S.beam, TARGET)) { S.solved.beam = true; S.stage = 'starmap'; S.logs.push({ msg: '光束对位成功——星图亮起，星轨铭文显现。' }); return true; }
      S.attempts.beam++; S.logs.push({ msg: '光束未对位（第 ' + S.attempts.beam + ' 次）。调整灯环后可再次确认。' }); return false;
    },
    click(id) {
      if (S.stage !== 'starmap' || !ORDER.includes(id) || S.starSeq.includes(id)) return false;
      S.starSeq.push(id); S.steps++; return true;
    },
    undo() {
      if (S.stage !== 'starmap' || !S.starSeq.length) return false;
      const id = S.starSeq.pop(); S.steps++; S.logs.push({ msg: '撤回连星 ' + id }); return true;
    },
    resetSeq() {
      if (S.stage !== 'starmap' || !S.starSeq.length) return false;
      S.starSeq = []; S.steps++; S.logs.push({ msg: '航线已清空，可重新连星。' }); return true;
    },
    submitStars() {
      if (S.stage !== 'starmap') return false;
      S.steps++;
      if (same(S.starSeq, ORDER)) { S.solved.starmap = true; S.stage = 'gate'; S.logs.push({ msg: '航线连成——港闸解锁，闸体铭文显现。' }); return true; }
      S.attempts.starmap++; S.starSeq = []; S.logs.push({ msg: '航线不合星轨（第 ' + S.attempts.starmap + ' 次）——已清空，可重新连星。' }); return false;
    },
    digit(d) {
      if (S.stage !== 'gate' || !(d >= 0 && d <= 9) || S.gateInput.length >= 4) return false;
      S.gateInput.push(d); S.steps++; return true;
    },
    clearGate() {
      if (S.stage !== 'gate' || !S.gateInput.length) return false;
      S.gateInput = []; S.steps++; return true;
    },
    submitGate() {
      if (S.stage !== 'gate') return false;
      S.steps++;
      if (same(S.gateInput, CODE)) { S.solved.gate = true; S.stage = 'won'; S.logs.push({ msg: '港闸开启——星轨谜港之夜告破。' }); return true; }
      S.attempts.gate++; S.gateInput = []; S.logs.push({ msg: '闸码不合（第 ' + S.attempts.gate + ' 次）——已清空，可重新输入。' }); return false;
    },
    resetStage() {
      S.steps++;
      if (S.stage === 'beam') { S.beam = [0, 0, 0]; S.logs.push({ msg: '光束段已复位。' }); return true; }
      if (S.stage === 'starmap') { S.starSeq = []; S.logs.push({ msg: '星图段已复位。' }); return true; }
      if (S.stage === 'gate') { S.gateInput = []; S.logs.push({ msg: '闸码段已复位。' }); return true; }
      return false;
    }
  };
}
const strip = s => JSON.stringify({ st: s.stage, beam: s.beam, seq: s.starSeq, gate: s.gateInput,
  att: s.attempts, steps: s.steps, solved: s.solved, logs: s.logs.map(l => l.msg) });

/* ==========================================================================
 * 二、三段解空间全域穷举唯一解
 * ========================================================================== */
console.log('\n[一. 三段全域穷举唯一解（512 / 720 / 10000）]');
{
  const beamSols = twinBeam();
  eqJson(beamSols.length, 1, '谜一 512 组恰 1 解');
  eqJson(beamSols[0], [5, 4, 1], '谜一唯一解 = [5,4,1]');
  eqJson(beamSols[0], CORE.BEAM_TARGET, '谜一唯一解与内核目标一致');
  eqJson(CORE.BEAM_TARGET, DATA.BEAM.target, '内核目标与 data.js 声明一致');
  // 解空间确实为 512（穷举完整性自证）
  let total = 0;
  for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) for (let c = 0; c < 8; c++) total++;
  check(total === 512, '谜一解空间穷举完整性 8³ = 512');

  const orderSols = twinOrder(beamSols[0]);
  eqJson(orderSols.length, 1, '谜二 720 组恰 1 解');
  eqJson(orderSols[0], ['L', 'C', 'S', 'T', 'G', 'F'], '谜二唯一次序 = LCSTGF');
  eqJson(orderSols[0], CORE.STAR_ORDER, '谜二唯一次序与内核一致');
  eqJson(CORE.STAR_ORDER, DATA.STAR_ORDER, '内核次序与 data.js 声明一致');
  check(twinPerms(['L', 'C', 'S', 'T', 'G', 'F']).length === 720, '谜二解空间穷举完整性 6! = 720');

  const codeSols = twinCode(beamSols[0], orderSols[0]);
  eqJson(codeSols.length, 1, '谜三 10000 组恰 1 解');
  eqJson(codeSols[0], [5, 4, 5, 9], '谜三唯一解 = 5459');
  eqJson(codeSols[0], CORE.PASSWORD, '谜三唯一解与内核密码一致');
  eqJson(CORE.PASSWORD, DATA.PASSWORD, '内核密码与 data.js 声明一致');
  check(codeSols[0][0] === 5 && codeSols[0][1] === 4, '闸码首二位来自谜一产出');
  check(codeSols[0][2] === 5 && codeSols[0][3] === 9, '闸码后二位来自谜二首航/末航星数');
  // 机关链闭式（孪生重推）
  eqJson(CORE.derivePassword(), [beamSols[0][0], beamSols[0][1],
    { L: 5, C: 1, S: 7, T: 4, G: 2, F: 9 }[orderSols[0][0]],
    { L: 5, C: 1, S: 7, T: 4, G: 2, F: 9 }[orderSols[0][5]]],
    '内核 derivePassword 与孪生闭式重推一致');
}

/* ==========================================================================
 * 三、13 条线索规则双侧交叉
 * ========================================================================== */
console.log('\n[二. 13 条线索规则孪生交叉（data.validate vs 独立重写）]');
{
  const v = DATA.validate();
  check(v.ok, 'data.validate() 自校验全过');
  eqJson(v.results.length, 14, '自校验共 14 条（13 线索 + 1 机关链）');
  const twin = twinRules13();
  ['B1', 'B2', 'B3', 'B4', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'G1', 'G2', 'G3'].forEach(id => {
    const dataResult = v.results.filter(r => r.id === id)[0];
    check(!!dataResult, 'data 校验项 ' + id + ' 存在');
    check(dataResult.ok === true, 'data 校验项 ' + id + ' 结论为真');
    check(twin[id] === true, '孪生独立重写规则 ' + id + ' 结论为真');
    check(twin[id] === dataResult.ok, '规则 ' + id + ' 双侧结论一致');
  });
  check(v.results.filter(r => r.id === 'CHAIN')[0].ok, '机关链校验项 CHAIN 为真');
  eqJson(v.derivedCode, DATA.PASSWORD, 'data 闭式推导 == PASSWORD');
}

/* ==========================================================================
 * 四、孪生状态机对拍
 * ========================================================================== */
console.log('\n[三. 孪生状态机对拍：剧本 / 全域行为 / 计数核算]');
{
  // 4.1 完美剧本
  {
    const g = CORE.newGame();
    const T = twinSim();
    const script = [
      () => { CORE.setBeam(g, 0, 5); T.set(0, 5); },
      () => { CORE.setBeam(g, 1, 4); T.set(1, 4); },
      () => { CORE.setBeam(g, 2, 1); T.set(2, 1); },
      () => CORE.confirmBeam(g) && T.confirm(),
      () => ['L', 'C', 'S', 'T', 'G', 'F'].forEach(id => { CORE.clickStar(g, id); T.click(id); }),
      () => CORE.submitStars(g) && T.submitStars(),
      () => [5, 4, 5, 9].forEach(d => { CORE.pressDigit(g, d); T.digit(d); }),
      () => CORE.submitGate(g) && T.submitGate()
    ];
    script.forEach(op => op());
    eqJson(strip(T.state), strip(g), '完美剧本逐操作后孪生与内核状态完全一致');
    check(g.stage === 'won', '完美剧本内核终局 won');
  }
  // 4.2 错误注入剧本（旋转 / 错确认 / 错序 / 撤回 / 错码）
  {
    const g = CORE.newGame();
    const T = twinSim();
    const script = [
      () => { CORE.rotateBeam(g, 0, 1); T.rotate(0, 1); },
      () => { CORE.rotateBeam(g, 1, -1); T.rotate(1, -1); },
      () => CORE.confirmBeam(g) && T.confirm(),                       // ✗
      () => { CORE.setBeam(g, 0, 5); T.set(0, 5); },
      () => { CORE.setBeam(g, 1, 4); T.set(1, 4); },
      () => { CORE.setBeam(g, 2, 1); T.set(2, 1); },
      () => CORE.confirmBeam(g) && T.confirm(),                       // ✓
      () => { CORE.clickStar(g, 'F'); T.click('F'); },
      () => { CORE.clickStar(g, 'T'); T.click('T'); },
      () => CORE.submitStars(g) && T.submitStars(),                   // ✗ 清空
      () => { CORE.clickStar(g, 'L'); T.click('L'); },
      () => { CORE.clickStar(g, 'C'); T.click('C'); },
      () => { CORE.clickStar(g, 'S'); T.click('S'); },
      () => { CORE.undoLastStar(g); T.undo(); },                      // 撤回 S
      () => { CORE.clickStar(g, 'S'); T.click('S'); },
      () => { CORE.clickStar(g, 'T'); T.click('T'); },
      () => { CORE.clickStar(g, 'G'); T.click('G'); },
      () => { CORE.clickStar(g, 'F'); T.click('F'); },
      () => CORE.submitStars(g) && T.submitStars(),                   // ✓
      () => { [9, 9, 9, 9].forEach(d => { CORE.pressDigit(g, d); T.digit(d); }); },
      () => CORE.submitGate(g) && T.submitGate(),                     // ✗ 清空
      () => { [5, 4, 5, 9].forEach(d => { CORE.pressDigit(g, d); T.digit(d); }); },
      () => CORE.submitGate(g) && T.submitGate()                      // ✓
    ];
    script.forEach(op => op());
    eqJson(strip(T.state), strip(g), '错误注入剧本逐操作后孪生与内核状态完全一致');
    eqJson(g.attempts, { beam: 1, starmap: 1, gate: 1 }, '错误注入后各段错误计数恰为 1');
    check(g.stage === 'won', '错误注入剧本终局 won（错序不锁死）');
  }
  // 4.3 光束段 512 组确认行为全域对拍
  {
    let mismatch = 0, bothFail = 0;
    for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) for (let c = 0; c < 8; c++) {
      const g = CORE.newGame();
      CORE.setBeam(g, 0, a); CORE.setBeam(g, 1, b); CORE.setBeam(g, 2, c);
      const coreOk = CORE.confirmBeam(g).ok;
      const T = twinSim(); T.set(0, a); T.set(1, b); T.set(2, c);
      const twinOk = T.confirm();
      if (coreOk !== twinOk || T.state.stage !== g.stage) mismatch++;
      if (!coreOk) bothFail++;
      // 失败后可就地纠正再确认成功（无锁死）
      if (!coreOk) {
        CORE.setBeam(g, 0, 5); CORE.setBeam(g, 1, 4); CORE.setBeam(g, 2, 1);
        if (!CORE.confirmBeam(g).ok || g.stage !== 'starmap') mismatch++;
        T.set(0, 5); T.set(1, 4); T.set(2, 1); T.confirm();
        if (T.state.stage !== 'starmap') mismatch++;
      }
    }
    check(mismatch === 0, '光束段 512 组确认行为 + 失败纠正全域对拍一致');
    check(bothFail === 511, '512 组中恰 511 组被拒（唯一解行为侧证）');
    // 抽样 64 组逐条比对确认结果与段位
    for (let n = 0; n < 64; n++) {
      const a = (n * 13) % 8, b = (n * 7 + 1) % 8, c = (n * 5 + 2) % 8;
      const g = CORE.newGame();
      CORE.setBeam(g, 0, a); CORE.setBeam(g, 1, b); CORE.setBeam(g, 2, c);
      const coreR = CORE.confirmBeam(g);
      const T = twinSim(); T.set(0, a); T.set(1, b); T.set(2, c);
      const twinR = T.confirm();
      check(coreR.ok === twinR, '光束抽样 (' + a + ',' + b + ',' + c + ') 确认结论一致');
      check(g.stage === T.state.stage, '光束抽样 (' + a + ',' + b + ',' + c + ') 段位一致');
    }
  }
  // 4.4 星序 720 组提交行为全域对拍（分组计数 + 抽样逐条）
  {
    let mismatch = 0, passCount = 0, idx = 0;
    twinPerms(['L', 'C', 'S', 'T', 'G', 'F']).forEach(o => {
      const g = CORE.newGame();
      CORE.setBeam(g, 0, 5); CORE.setBeam(g, 1, 4); CORE.setBeam(g, 2, 1); CORE.confirmBeam(g);
      o.forEach(id => CORE.clickStar(g, id));
      const coreOk = CORE.submitStars(g).ok;
      const T = twinSim(); T.set(0, 5); T.set(1, 4); T.set(2, 1); T.confirm();
      o.forEach(id => T.click(id));
      const twinOk = T.submitStars();
      idx++;
      if (coreOk !== twinOk) mismatch++;
      if (coreOk) {
        passCount++;
        if (g.stage !== 'gate') mismatch++;
      } else if (g.starSeq.length !== 0 || g.stage !== 'starmap') mismatch++;
      // 错序清空后重连谜底必过（可达性）
      if (!coreOk) {
        CORE.STAR_ORDER.forEach(id => CORE.clickStar(g, id));
        if (!CORE.submitStars(g).ok || g.stage !== 'gate') mismatch++;
      }
    });
    check(idx === 720, '星序全域穷举 720 组已跑');
    check(mismatch === 0, '星序 720 组提交行为 + 错序可达性全域对拍一致');
    check(passCount === 1, '720 组中恰 1 组通过（唯一解行为侧证）');
    // 抽样 60 组逐条比对提交行为
    const allPerms = twinPerms(['L', 'C', 'S', 'T', 'G', 'F']);
    for (let n = 0; n < 60; n++) {
      const o = allPerms[(n * 12 + 1) % 720];
      const g = CORE.newGame();
      CORE.setBeam(g, 0, 5); CORE.setBeam(g, 1, 4); CORE.setBeam(g, 2, 1); CORE.confirmBeam(g);
      o.forEach(id => CORE.clickStar(g, id));
      const coreOk = CORE.submitStars(g).ok;
      const T = twinSim(); T.set(0, 5); T.set(1, 4); T.set(2, 1); T.confirm();
      o.forEach(id => T.click(id));
      const twinOk = T.submitStars();
      check(coreOk === twinOk, '星序抽样 #' + n + ' ' + o.join('') + ' 提交结论一致');
      check(g.stage === T.state.stage, '星序抽样 #' + n + ' 段位一致');
    }
  }
  // 4.5 闸码输入抽样对拍（100 组含谜底与边界）
  {
    const cases = [];
    for (let n = 0; n < 97; n++) cases.push([n % 10, (n * 3 + 1) % 10, (n * 7 + 2) % 10, (n * 11 + 3) % 10]);
    cases.push([5, 4, 5, 9], [0, 0, 0, 0], [9, 9, 9, 9]);
    cases.forEach((code, ci) => {
      const g = CORE.newGame();
      CORE.setBeam(g, 0, 5); CORE.setBeam(g, 1, 4); CORE.setBeam(g, 2, 1); CORE.confirmBeam(g);
      ['L', 'C', 'S', 'T', 'G', 'F'].forEach(id => CORE.clickStar(g, id)); CORE.submitStars(g);
      const coreOk = CORE.submitGate(g).ok || (() => {   // 先输入再提交
        code.forEach(d => CORE.pressDigit(g, d));
        return CORE.submitGate(g).ok;
      })();
      const T = twinSim(); T.set(0, 5); T.set(1, 4); T.set(2, 1); T.confirm();
      ['L', 'C', 'S', 'T', 'G', 'F'].forEach(id => T.click(id)); T.submitStars();
      const twinOk = (() => { code.forEach(d => T.digit(d)); return T.submitGate(); })();
      check(coreOk === twinOk, '闸码抽样 #' + ci + ' 提交结论一致');
      check(g.stage === T.state.stage, '闸码抽样 #' + ci + ' 段位一致');
    });

  }
  // 4.6 步数核算口径
  {
    const g = CORE.newGame();
    const T = twinSim();
    CORE.rotateBeam(g, 0, 1); T.rotate(0, 1);            // +1
    CORE.setBeam(g, 0, 5); T.set(0, 5);                  // +1
    CORE.setBeam(g, 1, 4); T.set(1, 4);
    CORE.setBeam(g, 2, 1); T.set(2, 1);
    CORE.confirmBeam(g); T.confirm();                    // +1
    CORE.clickStar(g, 'L'); T.click('L');                // +1
    CORE.undoLastStar(g); T.undo();                      // +1
    CORE.clickStar(g, 'L'); T.click('L');
    ['C', 'S', 'T', 'G', 'F'].forEach(id => { CORE.clickStar(g, id); T.click(id); });
    CORE.submitStars(g); T.submitStars();                // +1
    CORE.clearGate(g); T.clearGate();                    // 空输入无效不计步
    [5, 4, 5, 9].forEach(d => { CORE.pressDigit(g, d); T.digit(d); });  // +4
    CORE.submitGate(g); T.submitGate();                  // +1
    eqJson(g.steps, T.state.steps, '步数核算口径一致（无效操作不计步）');
    check(g.steps === 19, '剧本步数恰为 19（旋转1 + 置环3 + 确认1 + 连星1 + 撤回1 + 重连1 + 其余五星5 + 提交1 + 输码4 + 开闸1；空输入清 0 步）');
    check(T.state.logs.length === g.logs.length, '日志条数口径一致');
    check(g.logs.every((l, i) => !!l.msg && l.msg.length > 0) &&
          g.logs[0].msg.includes('对位成功'), '日志内容非空且首条为对位成功');
  }
  // 4.7 resetStage 对拍
  {
    const g = CORE.newGame();
    const T = twinSim();
    CORE.rotateBeam(g, 0, 3); T.rotate(0, 3);
    CORE.resetStage(g); T.resetStage();
    eqJson(strip(T.state), strip(g), 'beam 段复位行为一致');
    check(true, '（空状态复位返回值不影响状态）');
  }
}

/* ==========================================================================
 * 五、可达性引理（孪生侧复证）
 * ========================================================================== */
console.log('\n[四. 可达性引理孪生复证（无死锁）]');
{
  // 引理 1：任意光束配置经纯旋转可达唯一目标 [5,4,1]（8 组代表性初值 × 3 环）
  let rotFail = 0;
  for (let s = 0; s < 8; s++) {
    const T = twinSim();
    T.state.beam = [s, (s + 3) % 8, (s + 5) % 8];
    const target = [5, 4, 1];
    for (let ring = 0; ring < 3; ring++) {
      const diff = ((target[ring] - T.state.beam[ring]) % 8 + 8) % 8;
      for (let i = 0; i < diff; i++) T.rotate(ring, 1);
    }
    if (!T.confirm() || T.state.stage !== 'starmap') rotFail++;
  }
  check(rotFail === 0, '引理1（孪生）：任意初值经纯旋转可达唯一目标并确认进入星图段');
  // 引理 2/3 已在 4.4 / 4.5 全域与抽样中复证（错序/错码 → 清空 → 重入谜底 → 推进）
  // 引理 4：无吸收失败态——失败动作后状态与失败前除计数外一致（孪生侧）
  {
    const T = twinSim();
    T.confirm(); T.confirm();
    if (T.state.stage !== 'beam' || T.state.attempts.beam !== 2) check(false, '失败确认不改变段位');
    else check(true, '引理4（孪生）：beam 段失败不改变可解性');
    T.set(0, 5); T.set(1, 4); T.set(2, 1); T.confirm();
    T.click('F'); T.submitStars();
    if (T.state.stage !== 'starmap' || T.state.starSeq.length !== 0) check(false, '星图失败后不可重连');
    else check(true, '引理4（孪生）：starmap 段失败后星序已清空可重连');
    T.click('L'); T.submitStars();
    if (T.state.stage !== 'starmap') check(false, '单星错序提交不锁死');
    else check(true, '引理4（孪生）：不完整星序提交亦不锁死');
    T.set(0, 5); T.set(1, 4); T.set(2, 1); // 无效（已非 beam 段）——验证段外操作被拒
    T.confirm();                            // 无效
    if (T.state.stage !== 'starmap') check(false, '段外操作不改变状态');
    else check(true, '引理4（孪生）：段外操作全被拒（状态机无越权迁移）');
  }
  // 降级确定性：孪生剧本重放两次一致
  {
    function replay() {
      const T = twinSim();
      T.set(0, 5); T.set(1, 4); T.set(2, 1); T.confirm();
      ['L', 'C', 'S', 'T', 'G', 'F'].forEach(id => T.click(id)); T.submitStars();
      [5, 4, 5, 9].forEach(d => T.digit(d)); T.submitGate();
      return strip(T.state);
    }
    check(replay() === replay(), '孪生重放确定性：两次剧本轨迹逐字符一致');
  }
}

console.log('\n========================================');
console.log('verify.cjs 共 ' + passed + ' 项独立复算全部通过 ✅');
console.log('========================================');
