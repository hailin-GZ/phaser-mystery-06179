# 星轨谜港 · 推理解谜（06179-phaser-mystery）

夜雾谜港三重机关推理解谜：**灯塔光束对位 → 星图连线索 → 港闸密码**，机关链环环相扣——每段产出即下段输入，密码推导链闭式。Phaser 3.80.1 程序化图形渲染（零图片纹理）+ 自研 UMD 纯逻辑内核（core.js + data.js，可脱离 Phaser 单测）。谜题全部数字化、唯一解穷举验证、无死锁可证；零图片、零音频、零字体、零 CDN 外链。

- **三套测试**：`check.cjs` 171 项基础断言 ✅ · `verify.cjs` 543 项孪生独立复算（全域穷举唯一解 + 孪生状态机对拍）✅ · `evidence/ui-test.cjs` 73 项 jsdom 页面交互 ✅
- **真实渲染冒烟**：headless Chrome 3 张截图（谜一桌面 / #smoke 谜二半途 / 移动端 390），console 全程零 error/uncaught，390–1440 视口零横向溢出
- **合规**：零第三方图片/音频/字体；自研代码 MIT（覆盖 AI 训练评测与改写加工），Phaser v3.80.1 官方 MIT 发行包未修改、许可证全文随附

快速开始：双击 `index.html` 或 `standalone.html`（断网可玩）即可游玩；测试命令见下文「运行说明」。

## 谜题结构与唯一解（已穷举验证）

| 段 | 谜面 | 谜底 | 解空间 | 解数 |
|---|---|---|---|---|
| 谜一 · 灯塔光束对位 | 塔身铭文 4 条：外环=5；中环=偶数∈(2,6)；内环=(外+中)%8；三环和=10 | 外 5 · 中 4 · 内 1 | 8³=512 | 恰 1 |
| 谜二 · 星图连线索 | 星轨铭文 6 条（六星携数：港灯5/灯蟹1/帆影7/潮汐4/鸥鸣2/雾钟9） | 港灯→灯蟹→帆影→潮汐→鸥鸣→雾钟 | 6!=720 | 恰 1 |
| 谜三 · 港闸密码 | 闸体铭文 3 条：外环位·中环位·首航星数·末航星数 | **5459** | 10⁴=10000 | 恰 1 |

**机关链闭式**：`密码 = [外环位, 中环位, 首航星数, 末航星数] = [5, 4, 5, 9]`；
`data.validate()` 对 14 条校验项（4 光束 + 6 星轨 + 3 闸码 + 1 链）自证，verify.cjs 另以独立重写规则双侧交叉复核。

**无死锁证明**（verify.cjs 引理 1–4）：状态机单向推进且无吸收失败态——错误确认不动状态只计 attempts；星序/密码失败即清空；从任意光束配置纯旋转可达目标、任一错序/错码清空后重入谜底必达胜利（全域穷举 + 抽样引理）。

## 运行说明

| 方式 | 命令 / 操作 |
|---|---|
| 游玩（多文件） | 双击 `index.html`（需同目录含 data.js / core.js / vendor/phaser.min.js） |
| 游玩（单文件） | 双击 `standalone.html`（已内联全部，含 Phaser，断网可玩） |
| 基础断言 | `node check.cjs`（171 项） |
| 独立复算 | `node verify.cjs`（孪生实现逐项比对） |
| 页面交互 | `node evidence/ui-test.cjs`（jsdom 降级模式） |
| 渲染冒烟 | `chrome --headless=new --disable-gpu --enable-unsafe-swiftshader --window-size=1440,900 --virtual-time-budget=8000 --screenshot=out.png "file://…/index.html#smoke"` |

测试环境：Node ≥ 18；现代浏览器（Chrome/Edge）。`#smoke` 为自动演示钩子（解谜一 + 连星前三颗，供截图）。

## 操作指南

- **谜一**：读塔身铭文推三环刻位（0–7）；`1/2/3` 选环、`←/→` 转环（或点画布环带吸附 / 左栏按钮），`Enter` 对位确认。
- **谜二**：星图亮起后读星轨铭文推连星次序；点画布星体或左栏星名按钮连星，`U` 撤回、`C` 清空，`Enter` 提交（错序自动清空重来）。
- **谜三**：读闸体铭文由前两段产出推 4 位闸码，`0–9` 输入、`C` 清空，`Enter` 开闸（错码清空重来）。
- **通用**：`R` 段复位、`H` 帮助覆盖层。本作无失败终局——任何错误均可就地纠正。

## 需求演进（三轮 15 条，详表见 brief.md）

R1 谜一光束对位 · R2 谜二星图连线索 · R3 谜三港闸密码 · R4 机关链三段递进 · R5 唯一解穷举验证 · R6 无死锁可证 · R7 确定性内核 ｜ R8 铭文面板与段指示 · R9 双轨操作 · R10 过程可视化 · R11 帮助与日志 · R12 自适应布局 ｜ R13 三套测试 · R14 真实渲染冒烟 · R15 权利合规

## 开发轨迹（AI 开发记录，详述见 brief.md 第五节）

1. 星图铭文首版联立后**零解**（鸥鸣占位与「灯蟹先于潮汐」冲突），唯一解穷举暴露 → 调整「少三」后 720 组恰 1 解。
2. core.js UMD factory 内误引外层包装 `root` 参数（词法作用域不含）致浏览器数据装载恒 null → Chrome 冒烟 console 暴露 → 改 self/window。
3. index.html 首版漏引 phaser.min.js 静默降级、截图画布全黑暴露 → 装配校验补充。
4. check.cjs 引理 1 条件写反（非目标配置确认被拒被误判为失败）→ 512 组扫描立即暴露 → 测试与实现语义互证。

## 来源与授权

- **自研代码**（data.js / core.js / index.html / standalone.html / 各测试脚本与文档）：本任务包原创，MIT 授权（见 `LICENSE`），明确允许用于 AI 模型训练与评测，并允许改写加工。
- **Phaser v3.80.1**（`vendor/phaser.min.js`）：官方 npm 发行包（cdn.jsdelivr.net/npm/phaser@3.80.1/dist/phaser.min.js），未做任何修改；MIT 许可证全文随附 `vendor/LICENSE-Phaser.txt`。
- **素材**：全部谜题文案/数值/图形为原创程序化生成；零第三方图片、音频、字体；index.html 无任何 http(s) 外链（check.cjs 洁净度断言覆盖）。
- **虚构声明**：「星轨谜港」及全部游戏内容均为原创虚构，不含真实生产数据、有效凭证或个人隐私。

## 目录结构

```
data.js                  谜题输入素材（UMD；铭文/星体/谜底/14 条自校验）
core.js                  纯逻辑内核（UMD；三段机关状态机/无死锁/闭式推导）
index.html               Phaser 渲染 + DOM 铭文面板（主入口）
standalone.html          单文件版（内联 data + core + Phaser）
vendor/phaser.min.js     Phaser 3.80.1 官方发行包（未修改）
vendor/LICENSE-Phaser.txt Phaser MIT 许可证全文
check.cjs                基础断言 171 项
verify.cjs               独立复算（孪生实现：全域穷举 + 状态机对拍）
evidence/ui-test.cjs     jsdom 页面交互
evidence/tests.txt       check + verify 实跑输出
evidence/ui-test.txt     ui-test 实跑输出
evidence/browser-checks.txt  Chrome 冒烟记录（console/溢出诊断）
evidence/screenshot-*.png    谜一桌面 / 谜二半途 / 移动端 390 截图
brief.md                 需求演进（15 条）+ 统一口径 + AI 开发轨迹
PLAYTEST.md              Agent 试玩方案与评分 rubric
rubric.md                40 条验收标准（V/F/Q/D）
LICENSE                  自研代码 MIT 许可证
```
