'use strict';
/* ============================================================================
 * 《星轨谜港》 data.js —— 输入素材（UMD）
 * ----------------------------------------------------------------------------
 * 浏览器挂到 window.StarData，Node 用 module.exports。
 * 全部文案、数字均为原创虚构；谜题为确定性设计（无随机数、无时钟）。
 *
 * 机关链三段（每段产出为下段输入）：
 *   谜一 · 灯塔光束对位：三道可旋转灯环（外环·风 / 中环·潮 / 内环·星），
 *          各 8 个刻位（0–7）。塔身四条铭文唯一确定对位 [5,4,1]。
 *          对位成功 → 星图亮起，星轨铭文显现（谜一产出：三环刻位）。
 *   谜二 · 星图连线索：六颗星各携一数。按「星轨铭文」推得唯一连星次序，
 *          依序连成航线。连成后首航星与末航星之数入密码。
 *   谜三 · 港闸密码：闸铭三条给出闭式推导——密码 = 外环位 · 中环位 ·
 *          首航星数 · 末航星数 = 5 · 4 · 5 · 9 = 「5459」。
 * 唯一解已穷举验证：光束 8³=512 组恰 1 解、星序 6!=720 组恰 1 解、
 * 密码域 10⁴=10000 组恰 1 解（verify.cjs 双侧独立穷举）。
 * 无死锁：任何错误输入均可就地纠正（灯环可自由转动、星序错则清空重连、
 * 密码错则清空重输），状态机无吸收态——不存在无法到达胜利的局面。
 * ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.StarData = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var META = {
    title: '星轨谜港',
    subtitle: '雾港灯塔 · 三重机关夜航',
    en: 'STARTRAIL HARBOR',
    version: '1.0.0',
    blurb: '夜雾中的谜港只剩灯塔微光。对位光束、连起星轨、合出闸码——三重机关环环相扣，解开谜港之夜。'
  };

  /* ---------------- 谜一 · 灯塔光束对位 ---------------- */
  var BEAM = {
    size: 8,                       // 每环刻位数 0–7
    ringNames: ['外环 · 风', '中环 · 潮', '内环 · 星'],
    target: [5, 4, 1],             // 唯一对位
    plaqueTitle: '塔身铭文（谜一 · 光束对位）',
    clues: [
      { id: 'B1', ring: 0, text: '外环刻痕五道，风自东来。', rule: 'ring0 == 5' },
      { id: 'B2', ring: 1, text: '中环之数为偶，居于二与六之间（不含两端）。', rule: 'ring1 ∈ {4}' },
      { id: 'B3', ring: 2, text: '内环随行：其位为外环与中环之和，对八取余。', rule: 'ring2 == (ring0 + ring1) % 8' },
      { id: 'B4', ring: -1, text: '三环相合，其和为十。', rule: 'sum == 10' }
    ]
  };

  /* ---------------- 谜二 · 星图连线索 ---------------- */
  /* pos 为星图坐标（800×480 画布）；digit 随星名刻于星旁（可见）。 */
  var STARS = [
    { id: 'L', name: '港灯', digit: 5, x: 140, y: 120 },
    { id: 'C', name: '灯蟹', digit: 1, x: 300, y: 80 },
    { id: 'S', name: '帆影', digit: 7, x: 540, y: 130 },
    { id: 'T', name: '潮汐', digit: 4, x: 430, y: 300 },
    { id: 'G', name: '鸥鸣', digit: 2, x: 180, y: 330 },
    { id: 'F', name: '雾钟', digit: 9, x: 660, y: 330 }
  ];
  /* 唯一连星次序（由铭文推得）：港灯 → 灯蟹 → 帆影 → 潮汐 → 鸥鸣 → 雾钟。 */
  var STAR_ORDER = ['L', 'C', 'S', 'T', 'G', 'F'];
  var STARMAP = {
    plaqueTitle: '星轨铭文（谜二 · 连星成航）',
    clues: [
      { id: 'S1', text: '首航之星，其数等于灯塔外环之位。', rule: 'order[0].digit == beam.target[0]' },
      { id: 'S2', text: '帆影既落，潮汐紧跟。', rule: 'pos(T) == pos(S) + 1' },
      { id: 'S3', text: '雾钟不在第三位。', rule: 'pos(F) != 3' },
      { id: 'S4', text: '末航之星，其数冠于群星。', rule: 'order[5] 是 digit 最大的星' },
      { id: 'S5', text: '灯蟹之数等于内环之位，且其航先于潮汐。', rule: 'C.digit == beam.target[2] && pos(C) < pos(T)' },
      { id: 'S6', text: '鸥鸣之星，其数较其序位少三。', rule: 'G.digit == pos(G) - 3（序位为 1–6）' }
    ]
  };

  /* ---------------- 谜三 · 港闸密码 ---------------- */
  var GATE = {
    codeLen: 4,
    plaqueTitle: '闸体铭文（谜三 · 港闸密码）',
    clues: [
      { id: 'G1', text: '闸码首二位：取光束外环与中环之位。', rule: 'code[0] == beam.target[0] && code[1] == beam.target[1]' },
      { id: 'G2', text: '第三位：首航星之数。', rule: 'code[2] == order[0].digit' },
      { id: 'G3', text: '末位：末航星之数。', rule: 'code[3] == order[5].digit' }
    ]
  };
  var PASSWORD = [5, 4, 5, 9];     // 外环5 · 中环4 · 首航港灯5 · 末航雾钟9

  /* ---------------- 数据自校验 ----------------
   * 每条线索的 rule 在此实现为谓词，逐条校验谜底满足：
   * 返回 { ok, results:[{id, ok}] }；verify.cjs 另以独立重写的规则实现交叉复核。 */
  function byId(id) {
    for (var i = 0; i < STARS.length; i++) if (STARS[i].id === id) return STARS[i];
    return null;
  }
  function posOf(id) { return STAR_ORDER.indexOf(id) + 1; }   // 1–6
  function validate() {
    var results = [], t = BEAM.target, order = STAR_ORDER.map(byId);
    function add(id, ok) { results.push({ id: id, ok: ok }); }
    // 谜一
    add('B1', t[0] === 5);
    add('B2', t[1] % 2 === 0 && t[1] > 2 && t[1] < 6);
    add('B3', t[2] === (t[0] + t[1]) % 8);
    add('B4', t[0] + t[1] + t[2] === 10);
    // 谜二
    var digits = order.map(function (s) { return s.digit; });
    var maxDigit = Math.max.apply(null, STARS.map(function (s) { return s.digit; }));
    add('S1', order[0].digit === t[0]);
    add('S2', posOf('T') === posOf('S') + 1);
    add('S3', posOf('F') !== 3);
    add('S4', digits[5] === maxDigit);
    add('S5', byId('C').digit === t[2] && posOf('C') < posOf('T'));
    add('S6', byId('G').digit === posOf('G') - 3);
    // 谜三（闭式推导链）
    var code = [t[0], t[1], order[0].digit, order[5].digit];
    add('G1', code[0] === t[0] && code[1] === t[1]);
    add('G2', code[2] === order[0].digit);
    add('G3', code[3] === order[5].digit);
    add('CHAIN', JSON.stringify(code) === JSON.stringify(PASSWORD));
    var ok = results.every(function (r) { return r.ok; });
    return { ok: ok, results: results, derivedCode: code };
  }

  return {
    META: META,
    BEAM: BEAM,
    STARS: STARS,
    STAR_ORDER: STAR_ORDER,
    STARMAP: STARMAP,
    GATE: GATE,
    PASSWORD: PASSWORD,
    validate: validate
  };
});
