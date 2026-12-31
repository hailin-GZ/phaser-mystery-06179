'use strict';
/* ============================================================================
 * 《星轨谜港》 core.js —— 纯逻辑内核（引擎无关）
 * ----------------------------------------------------------------------------
 * · UMD：Node（module.exports，依赖 ./data.js）与浏览器全局（挂载为 Port，
 *   依赖前置加载的 window.StarData）双端可用；
 * · 不依赖 DOM / window / document；不读取系统时钟；不用任何随机源——
 *   谜题全部为确定性设计，同输入同操作 ⇒ 完全相同的状态轨迹；
 * · 机关链三段：光束对位 → 星图连线索 → 港闸密码，每段产出为下段输入；
 *   状态机只有单向推进（beam → starmap → gate → won），任何错误输入均可
 *   就地纠正（灯环自由转动 / 星序错则清空重连 / 密码错则清空重输），
 *   不存在任何吸收失败态——由 verify.cjs 全域穷举与可达性引理证明无死锁。
 *
 * 统一口径（brief.md「统一口径」同步记载，供独立复算参照）：
 *   1) 光束：三环各 8 刻位（0–7）；rotate 环加 / 减 1 对 8 取模；confirm 时
 *      beam == target 即进入星图段，否则记录失败（状态不变）。
 *   2) 星图：clickStar 追加序号；同一星不可重复（重复点击 = 无效操作）；
 *      undoLast 移除末位；submitStars 仅当星序 == STAR_ORDER 时进入闸码段，
 *      否则清空星序（进度可重来）。resetStars 主动清空。
 *   3) 密码：pressDigit 追加一位（已有 4 位时拒绝）；clearGate 清空；
 *      submitGate 仅当输入 == PASSWORD 时胜利，否则清空（可重来）。
 *   4) 密码闭式推导链（data.js 同载）：code = [外环位, 中环位, 首航星数,
 *      末航星数] = [5, 4, 5, 9]。
 *   5) 每段尝试次数与日志均入 state（attempts / logs，最多保留 60 条）。
 * ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Port = factory();
})(typeof self !== 'undefined' ? self : this, function () {

  /* ------------------------------------------------------------ 数据装载 */
  function resolveData() {
    if (typeof module === 'object' && module.exports && typeof require === 'function') {
      return require('./data.js');
    }
    // 注意：factory 的词法作用域不含外层 UMD 包装的 root 参数，此处直接用 self/window
    if (typeof self !== 'undefined' && self.StarData) return self.StarData;
    if (typeof window !== 'undefined' && window.StarData) return window.StarData;
    return null;
  }
  var D = resolveData();
  if (!D) throw new Error('[Port] StarData 未装载：浏览器端请先加载 data.js');

  /* ------------------------------------------------------------ 常量 */
  var VERSION = '1.0.0';
  var BEAM_SIZE = D.BEAM.size;            // 8
  var BEAM_TARGET = D.BEAM.target.slice(); // [5,4,1]
  var STAR_ORDER = D.STAR_ORDER.slice();  // ['L','C','S','T','G','F']
  var PASSWORD = D.PASSWORD.slice();      // [5,4,5,9]
  var MAX_LOGS = 60;
  var STAGES = ['beam', 'starmap', 'gate', 'won'];
  var STAGE_NAMES = { beam: '谜一 · 灯塔光束对位', starmap: '谜二 · 星图连线索', gate: '谜三 · 港闸密码', won: '谜港之夜 · 破晓' };

  /* ------------------------------------------------------------ 状态机 */
  function newGame(data) {
    var dd = data || D;
    return {
      version: VERSION,
      stage: 'beam',            // beam | starmap | gate | won
      beam: [0, 0, 0],          // 三环当前刻位
      beamSel: 0,               // UI 选中环（0–2，键盘操作用）
      starSeq: [],              // 已连星序（star id 数组）
      gateInput: [],            // 已输入密码位
      attempts: { beam: 0, starmap: 0, gate: 0 },  // 各段错误确认次数
      steps: 0,                 // 全部操作计数（确定性轨迹）
      logs: [],
      solved: { beam: false, starmap: false, gate: false }
    };
  }
  function log(state, msg) {
    state.logs.push({ step: state.steps, msg: msg });
    if (state.logs.length > MAX_LOGS) state.logs.shift();
  }

  function sameArr(a, b) {
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  /* ---------------- 谜一 · 光束对位 ---------------- */
  function rotateBeam(state, ring, dir) {
    if (state.stage !== 'beam') return false;
    if (ring < 0 || ring > 2) return false;
    dir = dir >= 0 ? 1 : -1;
    state.beam[ring] = ((state.beam[ring] + dir) % BEAM_SIZE + BEAM_SIZE) % BEAM_SIZE;
    state.steps++;
    return true;
  }
  function setBeam(state, ring, pos) {
    if (state.stage !== 'beam') return false;
    if (ring < 0 || ring > 2 || pos < 0 || pos >= BEAM_SIZE) return false;
    state.beam[ring] = pos;
    state.steps++;
    return true;
  }
  function beamMatches(state) { return sameArr(state.beam, BEAM_TARGET); }

  function confirmBeam(state) {
    if (state.stage !== 'beam') return { ok: false, msg: '当前不在光束段' };
    state.steps++;
    if (beamMatches(state)) {
      state.solved.beam = true;
      state.stage = 'starmap';
      log(state, '光束对位成功——星图亮起，星轨铭文显现。');
      return { ok: true, msg: '对位成功，进入星图段' };
    }
    state.attempts.beam++;
    log(state, '光束未对位（第 ' + state.attempts.beam + ' 次）。调整灯环后可再次确认。');
    return { ok: false, msg: '光束未对位，可调整重试' };
  }

  /* ---------------- 谜二 · 星图连线索 ---------------- */
  function clickStar(state, starId) {
    if (state.stage !== 'starmap') return { ok: false, msg: '当前不在星图段' };
    if (!starId || !D.STARS.some(function (s) { return s.id === starId; })) {
      return { ok: false, msg: '未知星体' };
    }
    if (state.starSeq.indexOf(starId) >= 0) {
      return { ok: false, msg: '该星已在航线中' };
    }
    state.starSeq.push(starId);
    state.steps++;
    return { ok: true, msg: '连入 ' + starId };
  }
  function undoLastStar(state) {
    if (state.stage !== 'starmap') return false;
    if (!state.starSeq.length) return false;
    var id = state.starSeq.pop();
    state.steps++;
    log(state, '撤回连星 ' + id);
    return true;
  }
  function resetStars(state) {
    if (state.stage !== 'starmap') return false;
    if (!state.starSeq.length) return false;
    state.starSeq = [];
    state.steps++;
    log(state, '航线已清空，可重新连星。');
    return true;
  }
  function starMatches(state) { return sameArr(state.starSeq, STAR_ORDER); }

  function submitStars(state) {
    if (state.stage !== 'starmap') return { ok: false, msg: '当前不在星图段' };
    state.steps++;
    if (starMatches(state)) {
      state.solved.starmap = true;
      state.stage = 'gate';
      log(state, '航线连成——港闸解锁，闸体铭文显现。');
      return { ok: true, msg: '连星成功，进入闸码段' };
    }
    state.attempts.starmap++;
    state.starSeq = [];              // 错序不锁死：清空可重来
    log(state, '航线不合星轨（第 ' + state.attempts.starmap + ' 次）——已清空，可重新连星。');
    return { ok: false, msg: '星序错误，已清空重来' };
  }

  /* ---------------- 谜三 · 港闸密码 ---------------- */
  function pressDigit(state, d) {
    if (state.stage !== 'gate') return false;
    if (!(d >= 0 && d <= 9 && d === Math.floor(d))) return false;
    if (state.gateInput.length >= D.GATE.codeLen) return false;
    state.gateInput.push(d);
    state.steps++;
    return true;
  }
  function clearGate(state) {
    if (state.stage !== 'gate') return false;
    if (!state.gateInput.length) return false;
    state.gateInput = [];
    state.steps++;
    return true;
  }
  function gateMatches(state) { return sameArr(state.gateInput, PASSWORD); }

  function submitGate(state) {
    if (state.stage !== 'gate') return { ok: false, msg: '当前不在闸码段' };
    state.steps++;
    if (gateMatches(state)) {
      state.solved.gate = true;
      state.stage = 'won';
      log(state, '港闸开启——星轨谜港之夜告破。');
      return { ok: true, msg: '港闸开启，谜港告破！' };
    }
    state.attempts.gate++;
    state.gateInput = [];            // 错码不锁死：清空可重来
    log(state, '闸码不合（第 ' + state.attempts.gate + ' 次）——已清空，可重新输入。');
    return { ok: false, msg: '密码错误，已清空重来' };
  }

  /* ---------------- 段内重置 ---------------- */
  function resetStage(state) {
    state.steps++;
    if (state.stage === 'beam') { state.beam = [0, 0, 0]; log(state, '光束段已复位。'); return true; }
    if (state.stage === 'starmap') { state.starSeq = []; log(state, '星图段已复位。'); return true; }
    if (state.stage === 'gate') { state.gateInput = []; log(state, '闸码段已复位。'); return true; }
    return false;
  }

  /* ---------------- 密码闭式推导（链口径，供测试与 README 复算） ---------------- */
  function derivePassword(data) {
    var dd = data || D;
    var order = dd.STAR_ORDER.map(function (id) {
      return dd.STARS.filter(function (s) { return s.id === id; })[0];
    });
    return [dd.BEAM.target[0], dd.BEAM.target[1], order[0].digit, order[5].digit];
  }

  /* ------------------------------------------------------------ 导出 */
  return {
    VERSION: VERSION,
    DATA: D,
    BEAM_SIZE: BEAM_SIZE,
    BEAM_TARGET: BEAM_TARGET,
    STAR_ORDER: STAR_ORDER,
    PASSWORD: PASSWORD,
    STAGES: STAGES,
    STAGE_NAMES: STAGE_NAMES,
    MAX_LOGS: MAX_LOGS,
    newGame: newGame,
    rotateBeam: rotateBeam,
    setBeam: setBeam,
    beamMatches: beamMatches,
    confirmBeam: confirmBeam,
    clickStar: clickStar,
    undoLastStar: undoLastStar,
    resetStars: resetStars,
    starMatches: starMatches,
    submitStars: submitStars,
    pressDigit: pressDigit,
    clearGate: clearGate,
    gateMatches: gateMatches,
    submitGate: submitGate,
    resetStage: resetStage,
    derivePassword: derivePassword
  };
});
