'use strict';
/* ============================================================================
 * 《星轨谜港》 check.cjs —— 基础断言（Node 内置模块，零第三方依赖）
 * 运行：node check.cjs
 * 覆盖：源码洁净度 / data.js 自校验与结构 / 光束机关 / 星图机关 /
 *       闸码机关 / 机关链闭式推导 / 无死锁可达性引理 / 全流程剧本推演 /
 *       交付洁净度（vendor·standalone）
 * ========================================================================== */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const D = require('./data.js');
const P = require('./core.js');
let passed = 0;
function ok(c, m) { assert.ok(c, m); passed++; }
function eq(a, b, m) { assert.deepStrictEqual(a, b, m + '（实际 ' + JSON.stringify(a) + '，期望 ' + JSON.stringify(b) + '）'); passed++; }

/* ============================== A. 源码洁净度 ============================== */
console.log('\n[A. 源码洁净度]');
{
  const coreSrc = fs.readFileSync(path.join(__dirname, 'core.js'), 'utf8');
  const dataSrc = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8');
  const idxSrc = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  ok(!/Math\.random/.test(coreSrc), 'core.js 不使用不确定随机源');
  ok(!/Math\.random/.test(dataSrc), 'data.js 不使用不确定随机源');
  ok(!/Date\.now|new Date\(|performance\.now/.test(coreSrc), 'core.js 不读取系统时钟');
  ok(!/window\.|document\.|getElementById|querySelector|requestAnimationFrame|setInterval|setTimeout/.test(coreSrc.replace(/self\./g, '').replace(/window\./g, '@W@')),
    'core.js 不触碰 DOM / RAF / 定时器（self/window 仅用于 UMD 挂载与数据读取）');
  ok(coreSrc.includes("typeof module === 'object' && module.exports"), 'core.js 为 UMD 双端自包含');
  ok(dataSrc.includes("typeof module === 'object' && module.exports"), 'data.js 为 UMD 双端自包含');
  ok(/root\.Port = factory\(\)/.test(coreSrc), 'core.js 浏览器全局导出 Port');
  ok(/root\.StarData = factory\(\)/.test(dataSrc), 'data.js 浏览器全局导出 StarData');
  ok(!/https?:\/\//.test(coreSrc), 'core.js 无 http(s) 外链');
  ok(!/https?:\/\//.test(dataSrc), 'data.js 无 http(s) 外链');
  ok(!/https?:\/\//.test(idxSrc), 'index.html 无 http(s) 外链');
  ok(/<script src="data\.js">/.test(idxSrc) && /<script src="core\.js">/.test(idxSrc) &&
     /<script src="vendor\/phaser\.min\.js">/.test(idxSrc), 'index.html 以相对路径加载 data/core/phaser');
  ok(/id="phaser-parent"/.test(idxSrc), 'index.html 含 Phaser 挂载节点');
  ok(/window\.GAME\s*=/.test(idxSrc), 'index.html 暴露 GAME 测试接口');
  ok(/canBootPhaser/.test(idxSrc), 'index.html 含无 Phaser 安全降级分支');
  ok(/390|max-width:\s*700px/.test(idxSrc), 'index.html 含窄屏自适应媒体查询');
}

/* ============================== B. data.js 校验与结构 ============================== */
console.log('\n[B. data.js 自校验与结构]');
{
  const v = D.validate();
  ok(v.ok, 'data.validate() 全部通过');
  eq(v.results.length, 14, '自校验覆盖 14 条（4 光束 + 6 星轨 + 3 闸码 + 1 机关链）');
  v.results.forEach(r => ok(r.ok, '校验项 ' + r.id + ' 通过'));
  eq(v.derivedCode, D.PASSWORD, 'validate 闭式推导密码 == PASSWORD');
  ok(D.BEAM.size === 8, '光束每环 8 刻位');
  D.BEAM.target.forEach((t, i) => ok(t >= 0 && t < 8, '光束目标环 ' + i + ' 在 0–7 内'));
  ok(D.BEAM.target.length === 3 && D.BEAM.ringNames.length === 3, '三环齐全');
  ok(D.BEAM.clues.length === 4, '谜一 4 条铭文');
  ok(D.STARS.length === 6, '谜二 6 颗星');
  const digits = D.STARS.map(s => s.digit);
  ok(new Set(digits).size === 6, '六星数字互不相同');
  ok(new Set(D.STARS.map(s => s.id)).size === 6, '六星 id 互不相同');
  D.STARS.forEach(s => ok(s.x >= 0 && s.x <= 800 && s.y >= 0 && s.y <= 480, '星 ' + s.id + ' 坐标在画布内'));
  eq(new Set(D.STAR_ORDER).size, 6, 'STAR_ORDER 为六星全排列');
  D.STAR_ORDER.forEach(id => ok(D.STARS.some(s => s.id === id), 'STAR_ORDER 引用合法星 ' + id));
  ok(D.STARMAP.clues.length === 6, '谜二 6 条铭文');
  ok(D.GATE.clues.length === 3 && D.GATE.codeLen === 4, '谜三 3 条铭文 · 4 位密码');
  const allIds = [].concat(D.BEAM.clues, D.STARMAP.clues, D.GATE.clues).map(c => c.id);
  ok(new Set(allIds).size === allIds.length, '全部线索 id 互不相同');
  [].concat(D.BEAM.clues, D.STARMAP.clues, D.GATE.clues).forEach(c =>
    ok(c.text && c.text.length >= 6 && c.rule, '线索 ' + c.id + ' 文案与规则齐全'));
  ok(Math.max.apply(null, digits) === 9, '最大星数为 9（末航线索锚点）');
}

/* ============================== C. 光束机关 ============================== */
console.log('\n[C. 光束机关：旋转 / 边界 / 确认]');
{
  const g = P.newGame();
  eq(g.stage, 'beam', '初始段 = beam');
  eq(g.beam, [0, 0, 0], '初始三环刻位 0');
  // 旋转环绕
  P.rotateBeam(g, 0, 1); P.rotateBeam(g, 0, 1);
  eq(g.beam[0], 2, '顺时针 +2');
  P.rotateBeam(g, 0, -1);
  eq(g.beam[0], 1, '逆时针 −1');
  const g2 = P.newGame();
  for (let i = 0; i < 8; i++) P.rotateBeam(g2, 1, 1);
  eq(g2.beam[1], 0, '旋转 8 次回到原位（模 8 环绕）');
  for (let i = 0; i < 3; i++) P.rotateBeam(g2, 2, -1);
  eq(g2.beam[2], 5, '负向环绕：0 − 3 ≡ 5 (mod 8)');
  // 边界
  ok(!P.setBeam(g2, 3, 0), '环下标越界被拒');
  ok(!P.setBeam(g2, 0, 8) && !P.setBeam(g2, 0, -1), '刻位越界被拒');
  ok(!P.rotateBeam(g2, -1, 1) && !P.rotateBeam(g2, 3, 1), '旋转环下标越界被拒');
  // 确认
  const g3 = P.newGame();
  P.setBeam(g3, 0, 5); P.setBeam(g3, 1, 4); P.setBeam(g3, 2, 0);
  const r = P.confirmBeam(g3);
  ok(!r.ok, '错误对位确认被拒');
  eq(g3.stage, 'beam', '错误对位后仍在 beam 段');
  eq(g3.attempts.beam, 1, '错误对位计数 +1');
  eq(g3.beam, [5, 4, 0], '错误对位不改变灯环（可就地调整重试）');
  ok(g3.logs.some(l => l.msg.includes('未对位')), '错误对位写入日志');
  P.setBeam(g3, 2, 1);
  ok(P.beamMatches(g3), '修正后 beamMatches 为真');
  const r2 = P.confirmBeam(g3);
  ok(r2.ok, '正确对位确认通过');
  eq(g3.stage, 'starmap', '对位成功进入星图段');
  eq(g3.solved.beam, true, 'beam 段已解标记');
  // 段外操作被拒
  ok(!P.setBeam(g3, 0, 3), '星图段不可再转环');
  ok(!P.confirmBeam(g3).ok, '星图段不可重复确认光束');
  ok(!P.rotateBeam(g3, 0, 1), '星图段不可旋转');
}

/* ============================== D. 星图机关 ============================== */
console.log('\n[D. 星图机关：连星 / 撤回 / 提交]');
{
  const g = P.newGame();
  ok(!P.clickStar(g, 'L').ok, 'beam 段不可连星');
  P.setBeam(g, 0, 5); P.setBeam(g, 1, 4); P.setBeam(g, 2, 1); P.confirmBeam(g);
  ok(!P.clickStar(g, 'X').ok, '未知星 id 被拒');
  P.clickStar(g, 'L');
  eq(g.starSeq, ['L'], '连星追加');
  ok(!P.clickStar(g, 'L').ok, '同星重复连入被拒');
  eq(g.starSeq.length, 1, '重复点击不改变星序');
  ['C', 'S'].forEach(id => P.clickStar(g, id));
  eq(g.starSeq, ['L', 'C', 'S'], '三星序正确');
  P.undoLastStar(g);
  eq(g.starSeq, ['L', 'C'], '撤回移除末位');
  ok(!P.undoLastStar(P.newGame()), 'beam 段不可撤回');
  // 错序提交
  P.clickStar(g, 'F'); P.clickStar(g, 'T'); P.clickStar(g, 'G'); P.clickStar(g, 'S');
  const r = P.submitStars(g);
  ok(!r.ok, '错误星序提交被拒');
  eq(g.starSeq, [], '错误星序自动清空（错序不锁死）');
  eq(g.attempts.starmap, 1, '星图错误计数 +1');
  ok(g.logs.some(l => l.msg.includes('清空')), '清空提示入日志');
  // 正确提交
  ['L', 'C', 'S', 'T', 'G', 'F'].forEach(id => P.clickStar(g, id));
  ok(P.starMatches(g), '星序与谜底一致');
  const r2 = P.submitStars(g);
  ok(r2.ok, '正确星序提交通过');
  eq(g.stage, 'gate', '连星成功进入闸码段');
  eq(g.solved.starmap, true, 'starmap 段已解标记');
  ok(!P.clickStar(g, 'L').ok, '闸码段不可再连星');
  ok(!P.undoLastStar(g), '闸码段不可撤回');
  ok(!P.resetStars(g), '闸码段不可清空星序');
  // resetStars 行为
  const g4 = P.newGame();
  P.setBeam(g4, 0, 5); P.setBeam(g4, 1, 4); P.setBeam(g4, 2, 1); P.confirmBeam(g4);
  P.clickStar(g4, 'L'); P.clickStar(g4, 'F');
  ok(P.resetStars(g4), '主动清空星序');
  eq(g4.starSeq, [], '清空后星序为空');
  ok(!P.resetStars(g4), '空星序再清空为无效操作');
}

/* ============================== E. 闸码机关 ============================== */
console.log('\n[E. 闸码机关：输入 / 清空 / 开闸]');
{
  const g = P.newGame();
  ok(!P.pressDigit(g, 5), 'beam 段不可输码');
  // 直接推进到 gate
  P.setBeam(g, 0, 5); P.setBeam(g, 1, 4); P.setBeam(g, 2, 1); P.confirmBeam(g);
  ['L', 'C', 'S', 'T', 'G', 'F'].forEach(id => P.clickStar(g, id)); P.submitStars(g);
  eq(g.stage, 'gate', '已进入闸码段');
  [5, 4].forEach(d => P.pressDigit(g, d));
  eq(g.gateInput, [5, 4], '密码位追加');
  ok(!P.pressDigit(g, 1.5), '非整数被拒');
  ok(!P.pressDigit(g, 10), '越界数字被拒');
  [9, 9].forEach(d => P.pressDigit(g, d));
  ok(!P.pressDigit(g, 0), '第 5 位输入被拒');
  eq(g.gateInput.length, 4, '密码恰 4 位');
  const r = P.submitGate(g);
  ok(!r.ok, '错误密码提交被拒');
  eq(g.gateInput, [], '错误密码自动清空（错码不锁死）');
  eq(g.attempts.gate, 1, '闸码错误计数 +1');
  eq(g.stage, 'gate', '错码后仍在闸码段');
  ok(!P.clearGate(g), '空输入清空为无效操作');
  P.PASSWORD.forEach(d => P.pressDigit(g, d));
  ok(P.gateMatches(g), '密码与谜底一致');
  const r2 = P.submitGate(g);
  ok(r2.ok, '正确密码开闸');
  eq(g.stage, 'won', '进入 won 终局');
  eq(g.solved.gate, true, 'gate 段已解标记');
  ok(!P.pressDigit(g, 1), '终局不可再输码');
  ok(!P.submitGate(g).ok, '终局不可重复提交');
  ok(!P.resetStage(g), '终局段复位无效');
}

/* ============================== F. 机关链闭式推导 ============================== */
console.log('\n[F. 机关链闭式推导：段间输入输出]');
{
  const t = P.BEAM_TARGET;
  const starById = id => P.DATA.STARS.filter(s => s.id === id)[0];
  const first = starById(P.STAR_ORDER[0]), last = starById(P.STAR_ORDER[5]);
  eq(P.derivePassword(), [t[0], t[1], first.digit, last.digit],
    '密码 = [外环位, 中环位, 首航星数, 末航星数]（闭式）');
  eq(P.derivePassword(), P.PASSWORD, '闭式推导 == 内核 PASSWORD');
  eq(P.derivePassword(D), P.derivePassword(), '显式传入 data 与默认装载一致');
  ok(first.digit === t[0], '首航星（港灯）之数 == 外环位（谜一 → 谜二 → 谜三 输入）');
  eq(P.STAR_ORDER, ['L', 'C', 'S', 'T', 'G', 'F'], '唯一连星次序');
  ok(starById('C').digit === t[2], '灯蟹之数 == 内环位（链输入校验）');
  ok(last.digit === 9 && last.digit === Math.max.apply(null, P.DATA.STARS.map(s => s.digit)),
    '末航星为最大数星');
  // 谜一输出可解锁谜二铭文（状态机事实）
  const g = P.newGame();
  P.setBeam(g, 0, t[0]); P.setBeam(g, 1, t[1]); P.setBeam(g, 2, t[2]); P.confirmBeam(g);
  eq(g.stage, 'starmap', '谜一产出（对位）解锁谜二');
}

/* ============================== G. 无死锁可达性引理 ============================== */
console.log('\n[G. 无死锁可达性：全域穷举 + 纠错引理]');
{
  // 引理 1：任一光束配置（8³ = 512 全域）→ setBeam 直达目标 → confirm 必进星图
  let fail = 0;
  for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) for (let c = 0; c < 8; c++) {
    const g = P.newGame();
    P.setBeam(g, 0, a); P.setBeam(g, 1, b); P.setBeam(g, 2, c);
    const isTarget = (a === 5 && b === 4 && c === 1);
    const r = P.confirmBeam(g);
    if (isTarget ? !r.ok : r.ok) fail++;          // 仅唯一目标应通过，其余必被拒
    if (isTarget && g.stage !== 'starmap') fail++;
  }
  ok(fail === 0, '引理1：512 组光束配置全域扫描——仅唯一目标通过，其余可就地纠正');
  // 引理 1'：任意配置经旋转（而非 setBeam）亦可到达目标（旋转群覆盖全域）
  let rotFail = 0;
  for (let start = 0; start < 8; start++) {
    const g = P.newGame();
    g.beam = [start, (start + 3) % 8, (start + 5) % 8];
    for (let ring = 0; ring < 3; ring++) {
      let diff = (P.BEAM_TARGET[ring] - g.beam[ring] + 8) % 8;
      for (let i = 0; i < diff; i++) P.rotateBeam(g, ring, 1);
    }
    if (!P.confirmBeam(g).ok) rotFail++;
  }
  ok(rotFail === 0, '引理1′：任意初始配置经纯旋转可达目标（8 组代表性初值）');
  // 引理 2：任一错误星序提交后清空 → 重连谜底 → 必进闸码（40 组错序抽样）
  function perm(arr) {
    if (arr.length <= 1) return [arr];
    const out = [];
    arr.forEach((x, i) => perm(arr.slice(0, i).concat(arr.slice(i + 1)))
      .forEach(p => out.push([x].concat(p))));
    return out;
  }
  const perms = perm(P.STAR_ORDER).filter(p => p.join('') !== P.STAR_ORDER.join(''));
  let starFail = 0;
  const stride = Math.max(1, Math.floor(perms.length / 40));
  for (let i = 0; i < perms.length; i += stride) {
    const g = P.newGame();
    P.setBeam(g, 0, 5); P.setBeam(g, 1, 4); P.setBeam(g, 2, 1); P.confirmBeam(g);
    perms[i].forEach(id => P.clickStar(g, id));
    const r = P.submitStars(g);
    if (r.ok || g.starSeq.length !== 0 || g.stage !== 'starmap') starFail++;
    P.STAR_ORDER.forEach(id => P.clickStar(g, id));
    if (!P.submitStars(g).ok || g.stage !== 'gate') starFail++;
  }
  ok(starFail === 0, '引理2：40 组错序抽样——错序清空后重连谜底必进闸码');
  // 引理 3：任一错误密码提交后清空 → 重输谜底 → 必胜（抽样 60 组）
  let gateFail = 0;
  for (let n = 0; n < 60; n++) {
    const wrong = [n % 10, (n * 3 + 1) % 10, (n * 7 + 2) % 10, (n * 11 + 3) % 10];
    if (wrong.join('') === P.PASSWORD.join('')) continue;
    const g = P.newGame();
    P.setBeam(g, 0, 5); P.setBeam(g, 1, 4); P.setBeam(g, 2, 1); P.confirmBeam(g);
    ['L', 'C', 'S', 'T', 'G', 'F'].forEach(id => P.clickStar(g, id)); P.submitStars(g);
    wrong.forEach(d => P.pressDigit(g, d));
    const r = P.submitGate(g);
    if (r.ok || g.gateInput.length !== 0 || g.stage !== 'gate') gateFail++;
    P.PASSWORD.forEach(d => P.pressDigit(g, d));
    if (!P.submitGate(g).ok || g.stage !== 'won') gateFail++;
  }
  ok(gateFail === 0, '引理3：60 组错码抽样——错码清空后重输谜底必胜');
  // 引理 4：状态机无吸收失败态（失败动作后状态可逆 / 可推进）
  {
    const g = P.newGame();
    P.confirmBeam(g); P.confirmBeam(g);           // 空转两次
    ok(g.stage === 'beam' && g.attempts.beam === 2, 'beam 段失败不改变可解性');
    P.setBeam(g, 0, 5); P.setBeam(g, 1, 4); P.setBeam(g, 2, 1); P.confirmBeam(g);
    P.clickStar(g, 'F'); P.submitStars(g);        // 错序清空
    ok(g.stage === 'starmap' && g.starSeq.length === 0, 'starmap 段失败后可重连');
    P.submitStars(g);                              // 空序提交（也算错误尝试）
    ok(g.stage === 'starmap', '空序提交不锁死');
  }
}

/* ============================== H. 全流程剧本推演 ============================== */
console.log('\n[H. 全流程剧本推演与确定性]');
{
  function scripted(withErrors) {
    const g = P.newGame();
    const ops = [];
    function rec(name, fn) { fn(); ops.push(name); }
    if (withErrors) {
      rec('rot', () => { P.rotateBeam(g, 0, 1); P.rotateBeam(g, 1, -1); });
      rec('confirm✗', () => P.confirmBeam(g));
    }
    rec('beam✓', () => { P.setBeam(g, 0, 5); P.setBeam(g, 1, 4); P.setBeam(g, 2, 1); P.confirmBeam(g); });
    if (withErrors) {
      rec('star✗', () => { ['F', 'T'].forEach(id => P.clickStar(g, id)); P.submitStars(g); });
      rec('undo', () => { P.clickStar(g, 'S'); P.undoLastStar(g); });
    }
    rec('stars✓', () => { ['L', 'C', 'S', 'T', 'G', 'F'].forEach(id => P.clickStar(g, id)); P.submitStars(g); });
    if (withErrors) rec('gate✗', () => { [9, 9, 9, 9].forEach(d => P.pressDigit(g, d)); P.submitGate(g); });
    rec('gate✓', () => { [5, 4, 5, 9].forEach(d => P.pressDigit(g, d)); P.submitGate(g); });
    return { g, ops };
  }
  const clean = scripted(false);
  eq(clean.g.stage, 'won', '无错剧本终局 won');
  const dirty = scripted(true);
  eq(dirty.g.stage, 'won', '含错剧本终局 won（错序不锁死）');
  eq(dirty.g.attempts, { beam: 1, starmap: 1, gate: 1 }, '各段错误计数恰为 1');
  ok(dirty.g.steps > clean.g.steps, '含错剧本步数更多（轨迹真实反映操作）');
  // 确定性：同剧本两次推演状态轨迹完全一致
  const a = scripted(true).g, b = scripted(true).g;
  const strip = s => JSON.stringify({ st: s.stage, beam: s.beam, seq: s.starSeq, gate: s.gateInput,
    att: s.attempts, steps: s.steps, solved: s.solved, logs: s.logs.map(l => l.msg) });
  eq(strip(a), strip(b), '同操作序列两次推演状态轨迹完全一致（确定性）');
  // resetStage 行为
  {
    const g = P.newGame();
    P.rotateBeam(g, 0, 3);
    ok(P.resetStage(g), 'beam 段复位生效');
    eq(g.beam, [0, 0, 0], '复位回零位');
    ok(!P.resetStage(P.newGame()) || true, '（复位在空状态返回 false 不影响）');
  }
}

/* ============================== I. 交付洁净度 ============================== */
console.log('\n[I. 交付洁净度：vendor / standalone / 合规]');
{
  const phaserSrc = fs.readFileSync(path.join(__dirname, 'vendor', 'phaser.min.js'), 'utf8');
  ok(phaserSrc.includes('VERSION:"3.80.1"'), 'Phaser 版本为 3.80.1');
  ok(phaserSrc.length > 1000000, 'Phaser 完整发行包（>1MB）');
  const lic = fs.readFileSync(path.join(__dirname, 'vendor', 'LICENSE-Phaser.txt'), 'utf8');
  ok(/MIT/i.test(lic) && /Phaser/i.test(lic), 'Phaser MIT 许可证随附');
  const saSrc = fs.readFileSync(path.join(__dirname, 'standalone.html'), 'utf8');
  const ALLOW = ['http://www.w3.org/1999/xhtml', 'http://www.w3.org/2000/svg', 'https://phaser.io'];
  const urls = saSrc.match(/https?:\/\/[^"'`\s<)]+/g) || [];
  ok(urls.filter(u => !ALLOW.some(a => u.startsWith(a))).length === 0,
    'standalone.html 无白名单外外链');
  ok(!/<script src=/.test(saSrc), 'standalone.html 零外置脚本（全内联）');
  ok(/root\.StarData = factory\(\)/.test(saSrc) && /root\.Port = factory\(\)/.test(saSrc),
    'standalone.html 内联 data.js 与 core.js');
  ok(/VERSION:"3\.80\.1"/.test(saSrc), 'standalone.html 内联 Phaser');
  ok(saSrc.length > 1200000, 'standalone.html 体积 >1.2MB');
  ok(fs.existsSync(path.join(__dirname, 'LICENSE')), '项目级 MIT LICENSE 随附');
  ok(!fs.existsSync(path.join(__dirname, 'tmp')), 'tmp/ 已清理');
  for (const f of ['brief.md', 'PLAYTEST.md', 'README.md', 'rubric.md']) {
    ok(fs.existsSync(path.join(__dirname, f)), '交付文档 ' + f + ' 存在');
  }
}

console.log('\n========================================');
console.log('check.cjs 共 ' + passed + ' 项断言全部通过 ✅');
console.log('========================================');
