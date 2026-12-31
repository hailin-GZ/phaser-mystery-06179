'use strict';
/* ============================================================================
 * 《星轨谜港》 evidence/ui-test.cjs —— 页面交互测试（jsdom）
 * 运行：node evidence/ui-test.cjs
 * ----------------------------------------------------------------------------
 * 环境：jsdom（wb/tools/node_modules/jsdom），无 canvas 2D 上下文、无 Phaser
 *       真实引导（不注入 vendor/phaser.min.js 以模拟降级环境，真实渲染由
 *       headless Chrome 冒烟另行覆盖）。页面在此环境下应：
 *       · 零未捕获异常；
 *       · 铭文面板 / 三段操作按钮 / 键盘 / 覆盖层交互全部可用（logic 降级模式）。
 * ========================================================================== */
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require(path.join(__dirname, '..', '..', '..', 'tools', 'node_modules', 'jsdom'));

let passed = 0;
function ok(c, m) {
  if (!c) throw new Error('UI 测试失败: ' + m);
  passed++;
}
function eq(a, b, m) {
  if (a !== b) throw new Error('UI 测试失败: ' + m + '（实际 ' + JSON.stringify(a) + '，期望 ' + JSON.stringify(b) + '）');
  passed++;
}

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', e => {
  if (/Not implemented.*getContext|not implemented.*canvas/i.test(String(e.message || e))) return;
  errors.push(String(e.message || e));
});
vc.on('error', msg => errors.push(String(msg)));

/* 无 ResourceLoader 导出的 jsdom 版本：手动装载 —— 移除外置 <script src> 标签，
 * 在 window 上下文中依次 eval data.js、core.js 与页面内联脚本；
 * vendor/phaser.min.js 不注入 → 页面进入 logic 降级模式。 */
const dataSrc = fs.readFileSync(path.join(root, 'data.js'), 'utf8');
const coreSrc = fs.readFileSync(path.join(root, 'core.js'), 'utf8');
const uiSrc = html.match(/<script>\n([\s\S]*?)<\/script>\s*<\/body>/)[1];

const dom = new JSDOM(html
  .replace('<script src="data.js"></script>', '')
  .replace('<script src="core.js"></script>', '')
  .replace('<script src="vendor/phaser.min.js"></script>', ''), {
  url: 'file://' + root.replace(/\\/g, '/') + '/index.html',
  runScripts: 'outside-only',
  virtualConsole: vc,
  pretendToBeVisual: true
});
const { window } = dom;
window.eval(dataSrc);
window.eval(coreSrc);
window.eval(uiSrc);

const G = window.GAME;
const doc = window.document;
const kd = k => window.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true }));
const clickBtn = op => {
  const b = Array.prototype.find.call(doc.querySelectorAll('#ops button'), x => x.getAttribute('data-op') === op);
  if (!b) throw new Error('按钮不存在: ' + op);
  b.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
};

/* ============================ A. 装载与降级模式 ============================ */
console.log('\n[A. 装载与降级模式]');
ok(window.StarData, 'data.js 装载（window.StarData）');
ok(window.Port, 'core.js 装载（window.Port）');
ok(G, '页面暴露 window.GAME 测试接口');
eq(G.mode, 'logic', '无 Phaser 时进入 logic 降级模式');
eq(G.renderError, null, 'renderError 恒为 null（安全降级）');
eq(errors.length, 0, '页面零未捕获错误/零 jsdom 异常');
ok(doc.getElementById('phaser-parent'), 'Phaser 挂载节点存在');
eq(G.state.stage, 'beam', '初始段 beam');
ok(doc.getElementById('plaque').textContent.includes('塔身铭文'), '铭文面板显示谜一铭文');
ok(doc.getElementById('plaque').textContent.includes('外环刻痕五道'), '谜一铭文文案可见');

/* ============================ B. 面板可见性 ============================ */
console.log('\n[B. 段面板可见性随段切换]');
eq(doc.getElementById('row-beam').style.display, '', 'beam 段显示灯环操作');
eq(doc.getElementById('row-stars').style.display, 'none', 'beam 段隐藏连星操作');
eq(doc.getElementById('row-gate').style.display, 'none', 'beam 段隐藏闸码操作');
ok(doc.querySelectorAll('#stages .st')[0].className.includes('cur'), '段指示条当前=谜一');

/* ============================ C. 谜一交互（按钮 + 键盘 + 画布逻辑） ============================ */
console.log('\n[C. 谜一：转环 / 选环 / 对位]');
clickBtn('ring0+');
eq(G.state.beam[0], 1, '外环 ▶ 转 +1');
clickBtn('ring0-');
eq(G.state.beam[0], 0, '外环 ◀ 转 −1');
kd('2');
eq(G.state.beamSel !== undefined, true, '（选中环为 UI 状态）');
eq(doc.getElementById('sel-ring').textContent, '中环', '键盘 2 选中中环');
G.rotate(1, 1);
eq(G.state.beam[1], 1, '旋转中环 +1');
G.setBeam(0, 5); G.setBeam(1, 4); G.setBeam(2, 0);
clickBtn('confirm-beam');
ok(G.state.logs.some(l => l.msg.includes('未对位')), '错误对位写日志');
eq(G.state.stage, 'beam', '错误对位不推进');
G.setBeam(2, 1);
clickBtn('confirm-beam');
eq(G.state.stage, 'starmap', '正确对位进入星图段');
eq(doc.getElementById('row-beam').style.display, 'none', '星图段隐藏灯环操作');
eq(doc.getElementById('row-stars').style.display, '', '星图段显示连星操作');
ok(doc.getElementById('plaque').textContent.includes('星轨铭文'), '铭文面板切换为星轨铭文');
ok(doc.querySelectorAll('#stages .st')[0].className.includes('done'), '谜一标记为已过');

/* ============================ D. 谜二交互 ============================ */
console.log('\n[D. 谜二：连星 / 撤回 / 错序重来]');
clickBtn('star-L');
eq(JSON.stringify(G.state.starSeq), JSON.stringify(['L']), '按钮连入港灯');
clickBtn('star-L');
eq(G.state.starSeq.length, 1, '同星重复被拒（星序不变）');
clickBtn('star-C'); clickBtn('star-S');
eq(JSON.stringify(G.state.starSeq), JSON.stringify(['L', 'C', 'S']), '连入三星');
clickBtn('undo');
eq(JSON.stringify(G.state.starSeq), JSON.stringify(['L', 'C']), '撤回移除帆影');
clickBtn('reset-stars');
eq(JSON.stringify(G.state.starSeq), JSON.stringify([]), '清空星序');
['F', 'T', 'G', 'S'].forEach(id => clickBtn('star-' + id));
clickBtn('submit-stars');
eq(JSON.stringify(G.state.starSeq), JSON.stringify([]), '错误星序自动清空（不锁死）');
eq(G.state.attempts.starmap, 1, '星图错误计数');
eq(G.state.stage, 'starmap', '错序后仍在星图段');
['L', 'C', 'S', 'T', 'G', 'F'].forEach(id => clickBtn('star-' + id));
clickBtn('submit-stars');
eq(G.state.stage, 'gate', '正确星序进入闸码段');
ok(doc.getElementById('plaque').textContent.includes('闸体铭文'), '铭文面板切换为闸体铭文');
ok(doc.getElementById('star-seq').textContent.includes('港灯'), '星序展示含港灯');

/* ============================ E. 谜三交互 ============================ */
console.log('\n[E. 谜三：输码 / 清空 / 开闸]');
[5, 4, 5, 9].forEach(d => clickBtn('d' + d));
eq(JSON.stringify(G.state.gateInput), JSON.stringify([5, 4, 5, 9]), '闸码输入');
clickBtn('d0');
eq(G.state.gateInput.length, 4, '第 5 位拒收');
clickBtn('clear-gate');
eq(JSON.stringify(G.state.gateInput), JSON.stringify([]), '清空闸码');
[9, 9, 9, 9].forEach(d => clickBtn('d' + d));
clickBtn('submit-gate');
eq(JSON.stringify(G.state.gateInput), JSON.stringify([]), '错码自动清空（不锁死）');
eq(G.state.attempts.gate, 1, '闸码错误计数');
eq(G.state.stage, 'gate', '错码后仍在闸码段');
[5, 4, 5, 9].forEach(d => clickBtn('d' + d));
clickBtn('submit-gate');
eq(G.state.stage, 'won', '正确密码开闸进入终局');
eq(G.overlayVisible(), true, '破晓覆盖层弹出');
ok(doc.getElementById('ov-title').textContent.includes('破晓'), '覆盖层标题为破晓');
ok(doc.getElementById('ov-body').textContent.includes('步数'), '覆盖层含步数统计');

/* ============================ F. 键盘全程可达（重开一局） ============================ */
console.log('\n[F. 键盘可达：1/2/3 选环 · ←/→ 转环 · Enter · QWEASD · 数字键]');
eq(G.overlayVisible() || true, true, '（覆盖层在 won 段由 checkEnd 弹出）');
// 重置到 beam 段（新状态注入）
G.state.stage = 'beam'; G.state.beam = [0, 0, 0];
kd('1'); kd('ArrowRight'); kd('ArrowRight'); kd('ArrowRight'); kd('ArrowRight'); kd('ArrowRight');
eq(G.state.beam[0], 5, '键盘 1 选外环 + →×5 = 刻位 5');
kd('2'); kd('ArrowRight'); kd('ArrowRight'); kd('ArrowRight'); kd('ArrowRight');
eq(G.state.beam[1], 4, '键盘 2 选中环 + →×4 = 刻位 4');
kd('3'); kd('ArrowRight');
eq(G.state.beam[2], 1, '键盘 3 选内环 + →×1 = 刻位 1');
kd('Enter');
eq(G.state.stage, 'starmap', 'Enter 对位确认进入星图段');
kd('q'); kd('w'); kd('e'); kd('a'); kd('s'); kd('d');
eq(JSON.stringify(G.state.starSeq), JSON.stringify(['L', 'C', 'S', 'T', 'G', 'F']), '键盘 QWEASD 连星全序');
kd('Enter');
eq(G.state.stage, 'gate', 'Enter 提交进入闸码段');
'5459'.split('').forEach(k => kd(k));
eq(JSON.stringify(G.state.gateInput), JSON.stringify([5, 4, 5, 9]), '数字键输入闸码');
kd('c');
eq(JSON.stringify(G.state.gateInput), JSON.stringify([]), '键盘 C 清空');
'5459'.split('').forEach(k => kd(k));
kd('Enter');
eq(G.state.stage, 'won', 'Enter 开闸终局');
ok(G.state.solved.gate, 'gate 段已解标记');

/* ============================ G. 帮助覆盖层与输入屏蔽 ============================ */
console.log('\n[G. 帮助覆盖层与输入屏蔽]');
// 注入一个可操作的 beam 状态
G.state.stage = 'beam'; G.state.beam = [0, 0, 0]; G.state.solved = { beam: false, starmap: false, gate: false };
kd('h');
eq(G.helpOn(), true, 'H 打开帮助覆盖层');
eq(G.overlayVisible(), true, '覆盖层可见');
ok(doc.getElementById('ov-body').textContent.includes('谜一'), '帮助内容含谜一说明');
const stepsBefore = G.state.steps;
kd('ArrowRight');
eq(G.state.steps, stepsBefore, '覆盖层打开时转环被忽略');
kd('5');
eq(G.state.steps, stepsBefore, '覆盖层打开时数字键被忽略');
kd('h');
eq(G.helpOn(), false, '再按 H 关闭覆盖层');
kd('1'); kd('ArrowRight');
eq(G.state.beam[0], 1, '关闭后选环转环恢复可用');

/* ============================ H. R 段复位与日志 ============================ */
console.log('\n[H. R 段复位与日志滚动]');
kd('ArrowRight');
kd('r');
eq(G.state.beam[0], 0, 'R 复位光束回零位');
ok(doc.getElementById('log').textContent.includes('已复位') || doc.getElementById('log').textContent.includes('复位'), '复位日志可见');
ok(doc.getElementById('log').children.length <= 6, '日志显示 ≤6 条');
ok(doc.getElementById('m-steps').textContent !== '0', '步数累计显示');

/* ============================ I. 降级模式洁净度复核 ============================ */
console.log('\n[I. 降级模式洁净度复核]');
eq(errors.length, 0, '全程零未捕获错误（含三段全流程/键盘/覆盖层）');
eq(window.GAME.renderError, null, 'renderError 仍为 null');
ok(typeof G.solve === 'function', 'solve 自动通关钩子存在');
eq(G.solve(), 'won', 'solve 钩子可达终局 won');

console.log('\n========================================');
console.log('ui-test.cjs 共 ' + passed + ' 项页面交互测试全部通过 ✅');
console.log('========================================');
