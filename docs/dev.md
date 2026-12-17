# CS Lab（编程知识交互实验室）工程规范与开发实施指南（Dev）

## 1. 工程定位与开发环境要求

### 1.1 运行零依赖原则
本文档承接 [prd.md](file:///d:/Projects/Code/cs-lab/docs/prd.md)、[spec.md](file:///d:/Projects/Code/cs-lab/docs/spec.md) 与 [design.md](file:///d:/Projects/Code/cs-lab/docs/design.md)，作为项目工程落地与质量门禁指南。
- **用户端零构建、零网络依赖**：保持双击根目录 [index.html](file:///d:/Projects/Code/cs-lab/index.html)（`file://` 协议）直接离线可用，不引入 Webpack/Vite 打包、不引入 npm 运行时库或外部 CDN。

### 1.2 本地开发与校验环境清单
本机开发与自动化验收工具链（已验证可用）：
- **浏览器**：现代 Chromium 内核浏览器（Chrome / Edge），重点在 `file://` 直开下验证离线加载、深浅主题与窄屏抽屉交互。
- **Node.js（`v24+`）**：仅用于 `scripts/` 下本地离线校验脚本通过 `vm` 沙箱加载原生 JS 注册数据并调度外部编译器，不参与浏览器端构建。
- **C++17 编译器（`g++` / MinGW64，支持 `-std=c++17`）** 与 **Python 3.9+**：用于全量示例代码 Smoke Test 编译与运行验证。
- **PowerShell 7（`pwsh`）**：Windows 环境下统一命令执行 Shell。

---

## 2. 项目物理目录结构与 Bundle 切分清单

### 2.1 目标物理目录树

```text
d:\Projects\Code\cs-lab\
├── index.html                              # 单一入口（仅加载常驻核心、原语、索引与外壳）
├── docs\
│   ├── prd.md                              # 产品需求文档
│   ├── spec.md                             # 功能与内容规格文档
│   ├── design.md                           # 系统架构、数据结构与接口设计文档
│   └── dev.md                              # 本文档：工程规范与实施指南
├── scripts\                                # 本地离线校验工具链（不随前端加载）
│   ├── verify-all.mjs                      # 统一校验入口（支持子命令与 --topic 过滤）
│   ├── check-metadata.mjs                  # 专题字段、覆盖率、场景/矩阵完整性检查
│   ├── check-dag.mjs                       # 56 节点学习路线零前置倒置检查
│   ├── check-code-smoke.mjs                # C++17 / Python 3.9+ 示例代码抽取与 Smoke Test
│   ├── check-frames.mjs                    # 算法预设用例帧序列生成健壮性检查
│   └── lib\
│       └── sandbox-loader.mjs              # Node vm 沙箱（加载 index 与全部懒加载 Bundle）
└── src\
    ├── css\
    │   └── style.css                       # 语义主题变量、通用外壳、原语与响应式样式
    └── js\
        ├── core\                           # 核心引擎与服务
        │   ├── app-core.js                 # 全局 CSLab 命名空间、工具函数、兼容 AsyncRunner
        │   ├── loader.js                   # 离线 <script> 动态按需加载与并发去重
        │   ├── timeline-player.js          # FrameTape 播放器（IPlaybackController 实现）
        │   ├── roadmap-progress.js         # DAG 路线查询、前置检查与 cslab_progress_v1
        │   ├── validator.js                # 自定义输入解析与规模上限校验
        │   └── router-ui.js                # Shell 外壳、Hash 路由与四类页面渲染
        ├── primitives\                     # 6 套可复用可视化渲染原语
        │   ├── array-bar-view.js           # ArrayBarView
        │   ├── matrix-table-view.js        # MatrixTableView
        │   ├── tree-svg-view.js            # TreeSvgView
        │   ├── graph-svg-view.js           # GraphSvgView
        │   ├── aux-state-panel.js          # AuxStatePanel
        │   └── pseudo-code-panel.js        # PseudoCodePanel
        ├── registry\                       # 首屏常驻轻量元数据
        │   ├── domains.js                  # 领域描述符与决策指南
        │   ├── topic-index.js              # 55 专题轻量索引（TopicIndexEntry[]）
        │   ├── roadmap-data.js             # 8 阶段 56 节点 DAG 数据
        │   ├── matrices-data.js            # 5 组横向对比矩阵元数据
        │   └── bundles-manifest.js         # 14 个懒加载 Bundle 清单
        └── modules\                        # 按领域与子域打包的懒加载插件包
            ├── basic-ds\
            │   ├── linear.bundle.js
            │   ├── string-hash.bundle.js
            │   └── tree-graph.bundle.js
            ├── basic-algo\
            │   ├── foundations.bundle.js
            │   ├── sorting.bundle.js
            │   ├── linear-tech.bundle.js
            │   └── graph-basic.bundle.js
            ├── advanced-ds\
            │   ├── heap-mono.bundle.js
            │   ├── dsu-trie.bundle.js
            │   ├── range-tree.bundle.js
            │   └── balanced-bst.bundle.js
            └── advanced-algo\
                ├── dp-core.bundle.js
                ├── dp-complex.bundle.js
                └── string-graph-adv.bundle.js
```

### 2.2 存量 14 专题平滑迁移规则
当前 `src/js/modules/data-structures/` 下共有 5 个存量文件（`data-linear.js`、`data-nonlinear.js`、`viz-linear.js`、`viz-tree.js`、`viz-hash-graph.js`），包含 14 个已完成的数据结构专题。迁移原则如下：
1. **保持既有 `topic.id` 不变**：继续沿用 `array`、`singly-linked-list`、`doubly-linked-list`、`stack`、`queue`、`circular-queue`、`deque`、`hash-table`、`general-tree`、`bst`、`min-heap`、`trie`、`graph`、`union-find`，确保既有锚点链接与引用平滑衔接。
2. **存量整合归位**：`queue` 与 `circular-queue` 在 `T05` 队列专题中以子模式形式呈现（或保留兼容别名跳转）；其余专题按 2.3 节归属分别迁入 `basic-ds/` 与 `advanced-ds/` 对应 Bundle。
3. **保留存量渲染引擎**：既有 14 专题的可视化挂载继续保留 `LegacyMountFn` 与 `CSLab.createRunner`，通过适配器接入统一播放栏，无需重写已有交互动画。
4. **M0.3 立即清理旧目录**：存量 14 专题迁入新 Bundle 并通过 `verify-all.mjs --stage=progressive` 与人工走查后，在 **M0.3 基线封板时立即移除**旧 `src/js/modules/data-structures/` 目录，禁止旧目录跨阶段滞留。

### 2.3 全部 14 个懒加载 Bundle 映射表（覆盖 `T01`–`T55`）

| 序号 | `bundleId` | 物理文件路径 | 包含专题编号 |
| :---: | :--- | :--- | :--- |
| 1 | `basic-ds-linear` | `src/js/modules/basic-ds/linear.bundle.js` | `T01`, `T02`, `T03`, `T04`, `T05`, `T06` |
| 2 | `basic-ds-str-hash` | `src/js/modules/basic-ds/string-hash.bundle.js` | `T07`, `T08` |
| 3 | `basic-ds-tree-graph` | `src/js/modules/basic-ds/tree-graph.bundle.js` | `T09`, `T10`, `T11`, `T12` |
| 4 | `basic-algo-foundations` | `src/js/modules/basic-algo/foundations.bundle.js` | `T13`, `T14`, `T15`, `T16` |
| 5 | `basic-algo-sorting` | `src/js/modules/basic-algo/sorting.bundle.js` | `T17`, `T18`, `T19`, `T20`, `T29` |
| 6 | `basic-algo-linear-tech` | `src/js/modules/basic-algo/linear-tech.bundle.js` | `T21`, `T22`, `T23`, `T24`, `T25`, `T26` |
| 7 | `basic-algo-graph` | `src/js/modules/basic-algo/graph-basic.bundle.js` | `T27`, `T28`, `T30`, `T31`, `T32`, `T33` |
| 8 | `adv-ds-heap-mono` | `src/js/modules/advanced-ds/heap-mono.bundle.js` | `T34`, `T35`, `T36` |
| 9 | `adv-ds-dsu-trie` | `src/js/modules/advanced-ds/dsu-trie.bundle.js` | `T37`, `T38` |
| 10 | `adv-ds-range-tree` | `src/js/modules/advanced-ds/range-tree.bundle.js` | `T39`, `T40` |
| 11 | `adv-ds-balanced-bst` | `src/js/modules/advanced-ds/balanced-bst.bundle.js` | `T41`, `T42` |
| 12 | `adv-algo-dp-core` | `src/js/modules/advanced-algo/dp-core.bundle.js` | `T43`, `T44`, `T45` |
| 13 | `adv-algo-dp-complex` | `src/js/modules/advanced-algo/dp-complex.bundle.js` | `T46`, `T47`, `T48`, `T49` |
| 14 | `adv-algo-str-graph` | `src/js/modules/advanced-algo/string-graph-adv.bundle.js` | `T50`, `T51`, `T52`, `T53`, `T54`, `T55` |

### 2.4 `index.html` 首屏脚本加载顺序约束
[index.html](file:///d:/Projects/Code/cs-lab/index.html) 仅静态引入常驻脚本，**严禁将任何 `modules/**/*.bundle.js` 写入 `<script>`**：
1. 核心基座：`app-core.js` → `loader.js` → `timeline-player.js` → `roadmap-progress.js` → `validator.js`
2. 可视化原语：`primitives/*.js`（6 个文件，彼此独立无先后依赖）
3. 轻量注册索引：`registry/domains.js` → `topic-index.js` → `roadmap-data.js` → `matrices-data.js` → `bundles-manifest.js`
4. 启动外壳：`router-ui.js`（必须置于最后，在 `DOMContentLoaded` 后初始化路由并挂载首屏）

---

## 3. 编码、安全与模块注册规范

### 3.1 JavaScript 工程规范
- **作用域隔离**：每个浏览器脚本文件必须使用 IIFE 包裹并启用严格模式：
  ```js
  (function (global) {
    'use strict';
    var CSLab = global.CSLab;
    if (!CSLab) return;
    // 模块注册逻辑
  })(window);
  ```
- **禁用特性**：禁止使用 ES Module（`import`/`export`）、禁止使用 `fetch()`/`XMLHttpRequest` 读取本地资源，保证 `file://` 协议稳定运行。
- **文件编码**：所有 `.html`、`.css`、`.js`、`.mjs`、`.md` 文件统一保存为 **UTF-8（无 BOM）**。

### 3.2 DOM/SVG 与样式安全规范
- **防 XSS 转义**：凡是拼接到 `innerHTML` 的动态数据、用户输入、节点标签、错误提示，**必须**经过 `CSLab.escapeHtml(...)` 处理。
- **SVG 构建**：SVG 节点必须使用 `CSLab.createSvgEl(tag, attrs)` 创建，不得手拼裸 SVG 字符串再混入未转义变量。
- **主题与语义配色**：禁止在 JS 内联样式中写死 `#fff`、`#000` 等单主题颜色；所有状态着色必须使用 [style.css](file:///d:/Projects/Code/cs-lab/src/css/style.css) 定义的 `--viz-*` 与主题语义 CSS 变量。

### 3.3 算法帧生成与资源回收规范
- **纯函数与熔断保护**：算法专题的 `buildFrames(input, options)` 必须是无 DOM 副作用的纯函数（方便 `scripts/check-frames.mjs` 在 Node `vm` 中直接调用）。循环体必须内置步数计数器，超过 `maxSteps = 2000` 时立即终止并在 `FrameTape` 中标记 `truncated: true`。
- **完整销毁清理**：每个可视化器返回的 `VisualizerHandle.destroy()` 必须销毁所创建的 `TimelinePlayer` / `Runner`、各原语实例、内部 `setTimeout` 及局部事件监听器，防止专题切换后内存泄漏或定时器串台。

### 3.4 双语示例代码编写规范（Smoke Test 契约落地）
- **C++17 规范**：
  - 必须显式 `#include` 所有依赖的标准库头文件及 `<cassert>`，**禁止使用 `#include <bits/stdc++.h>`**（确保跨编译器与标准 C++17 可移植）。
  - 必须包含 `int main()`，使用内置样例数据直接驱动逻辑，附带 1–3 条 `assert(...)` 核心断言，并以 `return 0;` 结束。
- **Python 3.9+ 规范**：
  - 使用标准库类型注解（如 `list[int]`），包含可运行调用入口（如 `if __name__ == "__main__":`），附带 1–3 条 `assert` 自检。
- **禁止交互输入**：两类语言的全部示例代码（`builtinCode`、`customCode`、`templateCode`）一律禁止出现 `std::cin`、`scanf`、`getline(cin, ...)` 或 `input()`。

---

## 4. 新增专题开发 SOP（标准实操流程）

### 4.1 新增算法专题 6 步 SOP
1. **核对元数据登记**：在 `registry/topic-index.js`、`registry/bundles-manifest.js` 与 `registry/roadmap-data.js` 核对 `id`、`code`、`aliases`、`codePolicy`、`hasCustomInput` 与 `bundleId` 是否已就位。
2. **编写专题知识与双语代码**：在对应 `*.bundle.js` 中调用 `CSLab.registerTopic({...})`，完整填写 `coreIdea`、`complexity`、`microTips`（如适用）、`presets`（$\ge 3$ 组，覆盖边界）、`inputSpec`（若开放自定义输入）、`cpp`/`python`（按 `codePolicy` 类型 A/B）、`scenarios`（$\ge 3$）、`keyTakeaway` 与 `pitfalls`（$\ge 2$）。
3. **实现纯函数帧序列生成器**：编写 `buildFrames(input, submode)`，确保 `frames[0]` 为初始态，每帧提供 `activePseudoLines`（1-based）、单句中文 `explanation`、主画布 `stageState` 与辅助面板 `auxState`。
4. **装配可视化工厂**：调用 `CSLab.registerAlgoVisualizer(topicId, factory)`，接入 `CSLab.primitives` 原语（如 `ArrayBarView`、`MatrixTableView`、`GraphSvgView`、`AuxStatePanel`、`PseudoCodePanel`）与 `CSLab.validator` 输入校验。
5. **离线端到端自测**：直接双击 `index.html` 打开页面，检查懒加载、`?mode=` 子模式深链、预设切换、自定义输入边界报错、单步前进/回退、进度条跳转、键盘 `ArrowLeft`/`ArrowRight`、双主题与窄屏布局。
6. **跑通本地自动化门禁**：执行 `pwsh -NoProfile -Command "node scripts/verify-all.mjs --topic=<id>"` 确认全绿。

### 4.2 新增/扩展数据结构专题 5 步 SOP
1. 核对 `topic-index.js`、`bundles-manifest.js` 与 `roadmap-data.js` 登记信息。
2. 补齐 `TopicDetail`（含 `memoryModel`、`DSComplexity`、双语代码与 Smoke Test 断言）。
3. 挂载逻辑视图 + 物理存储视图双联动界面与方法操作按钮，为异常操作（空结构、越界、重键、扩容）添加清晰报错条与高复杂度结构专项动画（如 `T12` 三视图、`T39` `lowbit`、`T40` 懒标记、`T41` AVL 四旋转、`T42` 红黑树变色旋转与黑高校验）。
4. 绑定 `TimelinePlayer` 或 `AsyncRunner` 实现单步回溯与播放控制。
5. 双击离线联调 + 运行 `verify-all.mjs --topic=<id>` 门禁验收。

### 4.3 存量 14 专题 Smoke Test 补齐清单
现有 [data-linear.js](file:///d:/Projects/Code/cs-lab/src/js/modules/data-structures/data-linear.js) 与 [data-nonlinear.js](file:///d:/Projects/Code/cs-lab/src/js/modules/data-structures/data-nonlinear.js) 中的 `builtinCode` 已含运行入口，但多数 `customCode` 仅定义了类而无 `main()` / `__main__`。M0 阶段需逐一补齐：
- 为每个存量 `customCode` 补充最小演示入口（实例化对象 → 执行核心增删改查 → 补充 1–3 条 `assert` 断言验证结果，不破坏原有类接口与教学可读性）；
- 为既有的 `builtinCode` 同样补充 1–3 条关键 `assert`（替换或保留原有 `print`/`cout` 输出），统一纳入 `check-code-smoke.mjs` 自动化覆盖。

---

## 5. 本地自动化校验工具链设计（Node.js + `g++` + `python`）

校验套件全部放在 `scripts/` 目录，通过 Node.js 原生模块实现（零第三方 npm 包），对应 `spec.md` 第 6 章验收标准。

### 5.1 核心脚本模块分工

| 脚本文件 | 对应验收项 | 核心校验内容 |
| :--- | :---: | :--- |
| `scripts/lib/sandbox-loader.mjs` | 基础 | 使用 `node:vm` 构造模拟 `window` 与内存版 `localStorage`，按顺序加载 `core`、`registry` 与 `bundles-manifest.js` 声明的全部 14 个 Bundle，直接获取内存对象而非正则解析 JS 源码。 |
| `scripts/check-metadata.mjs` | `AC-01`, `AC-06` | 检查 `T01`–`T55` 索引与已加载 `TopicDetail` 一一对应；检查 `bundleId` 无悬空；检查 `scenarios >= 3`（4 字段非空）、`pitfalls >= 2`、算法 `presets >= 3`、类型 A/B 字段完整、5 组对比矩阵齐全。 |
| `scripts/check-dag.mjs` | `AC-02` | 调用 `CSLab.roadmap.validateTopology()` 检查 `S01`–`S56` 全部 56 个节点：`prereqNodeIds` 零倒置（倒置数 = 0）、55 个专题全部被覆盖、`S48` 排在 `S47` 之后且指向合法 `submode`。 |
| `scripts/check-code-smoke.mjs` | `AC-05` | 抽取全量 C++/Python 代码块至系统临时目录（执行完毕后自动清理）：<br>1. 静态拦截非注释行中的阻塞输入（`cin >>`、`std::cin`、`scanf`、`input(`）与无 `assert` 片段；<br>2. C++ 调用 `g++ -std=c++17 -finput-charset=UTF-8 -Wall -Wextra -Werror=return-type -O1` 编译并限时 `3000ms` 运行，校验退出码 `0`；<br>3. Python 调用 `python` 限时 `3000ms` 运行，校验退出码 `0`。 |
| `scripts/check-frames.mjs` | `AC-04`, `AC-09` | 对所有注册的算法 `buildFrames`，逐个传入其全部 `presets` 执行一次，校验不抛异常、`frames.length >= 2`、`truncated === false` 且每帧 `activePseudoLines` 均不越出 `pseudoCode` 行范围。 |
| `scripts/verify-all.mjs` | 全部 | 统一 CLI 入口，按顺序执行上述检查并汇总 PASS/FAIL 报表；支持两种阶段模式：<br>• `--stage=progressive`（M0–M3 默认）：全量校验 56 节点 DAG 零倒置与全部 55 专题常驻索引完整性，仅对物理文件已落地的 Bundle 强制执行 `check-metadata`（详情字段）、`check-code-smoke` 与 `check-frames`；<br>• `--strict`（M4 终版必跑）：强制要求全部 14 个 Bundle、55 个专题均已实装并通过所有门禁，无任何占位专题。<br>另支持 `--topic=<id>` 单专题回归、`--only=meta|dag|smoke|frames` 与 `--concurrency=4`。 |

### 5.2 标准命令行用法（PowerShell 7）

```powershell
# M0–M3 渐进开发阶段门禁（全量 DAG/索引 + 已落地 Bundle 强校验）
pwsh -NoProfile -Command "node scripts/verify-all.mjs --stage=progressive"

# M4 终版收口全量严格门禁（55 专题 & 14 Bundle 零占位通过）
pwsh -NoProfile -Command "node scripts/verify-all.mjs --strict"

# 开发单个专题时快速校验（只检查目标专题的元数据与 C++/Python Smoke Test）
pwsh -NoProfile -Command "node scripts/verify-all.mjs --topic=dijkstra --only=meta,smoke,frames"

# 仅跑 DAG 拓扑与元数据检查（毫秒级）
pwsh -NoProfile -Command "node scripts/verify-all.mjs --only=meta,dag"
```

---

## 6. 分期开发实施计划（M0.0–M4 里程碑）

> 基线期未实装专题策略：在 `M0.2`–`M3` 期间，常驻索引与 56 节点路线图已包含全部 55 个专题；点击尚未落地的专题（归属 `M1`–`M4`）时，主工作区渲染“建设中（标注所属里程碑）”优雅占位页，不白屏、不报错。

| 里程碑 | 建设主题 | 核心交付范围 | 量化准出条件（Exit Criteria） | 当前状态 |
| :---: | :--- | :--- | :--- | :--- |
| **M0.0** | 仓库初始化与原始快照 | 1. `git init` 并创建 `.gitignore`；<br>2. **Commit 1** 提交未改动的原始代码（[index.html](file:///d:/Projects/Code/cs-lab/index.html)、`src/`），留存 `git diff`/回滚锚点；<br>3. **Commit 2** 提交 `docs/` 四文档。 | • Git 工作区干净，提交历史清晰分离原始代码快照与四文档。 | 已完成（`fcef21e`、`fdb86f3`） |
| **M0.1** | 质量门禁先行 + 存量 Smoke Test 补齐 | 1. 落地 `scripts/` 全套离线校验脚本（支持 `--stage=progressive` 与兼容存量结构）；<br>2. 为存量 14 个专题补齐 `customCode` 运行入口与 `assert` 自检并提交。 | • 存量 14 专题 C++17 / Python 3.9+ 代码经 `check-code-smoke.mjs` 100% 编译运行退出码 `0`。 | 已完成（`c74d9ac`） |
| **M0.2** | Core / Primitives / Registry / Router 升级 | 1. 实现 `loader.js`、`timeline-player.js`、`roadmap-progress.js`、`validator.js`；<br>2. 实现 6 套 `primitives/` 渲染原语；<br>3. 建立 `registry/`（55 专题常驻索引、56 节点 DAG、14 Bundle 清单、对比矩阵骨架）；<br>4. 升级 `router-ui.js` 双视图、`?mode=` 路由与未实装专题优雅占位页。 | • `check-dag.mjs` 校验 56 节点 0 倒置通过；<br>• 存量 14 专题零退化运行；<br>• 点击未实装专题优雅展示“建设中”占位页不报错。 | 已完成（`8bb8f8b`） |
| **M0.3** | 存量迁入新 Bundle + 清理旧目录 + 基线封板 | 1. 将存量 14 专题迁入 `basic-ds/` 与 `advanced-ds/` 对应 Bundle；<br>2. **立即移除旧 `src/js/modules/data-structures/` 目录**；<br>3. 双击 `index.html` 验证 `file://` 离线懒加载与全流程门禁，打基线标签 `v0.1.0-baseline`。 | • 旧 `data-structures/` 目录已移除；<br>• `file://` 双击首屏与存量 14 专题懒加载零报错；<br>• `verify-all.mjs --stage=progressive` 全绿通过并完成 `v0.1.0-baseline` 封板。 | 已完成（`545c7ff` · `v0.1.0-baseline`） |
| **M1** | 基础结构补齐 + L1 基础算法 | 1. 补齐与扩展基础数据结构：`T07` 串、`T08` 哈希表（含哈希算法）、`T10` 二叉树、`T12` 图存储三视图（含链式前向星）；<br>2. 完成 15 个基础算法专题：`T13`–`T27`（枚举/模拟递推/高精度/递归分治/简单排序/归并/快排/线性时间排序/前缀和/双指针/滑动窗口/二分/离散化/贪心/DFS+BFS）。 | • 阶段 1–4 路线节点全部可点击交互闭环；<br>• `T12` 三视图同步高亮与 `T13`–`T27` 自定义输入校验无误；<br>• `verify-all.mjs --stage=progressive` 全绿通过（`T01`–`T27` C++/Python 全通过）。 | 已完成（`921ad3f`） |
| **M2** | 经典图论 + 进阶数据结构核心 | 1. 完成基础阶段剩余图论与堆排序：`T28` 拓扑排序、`T29` 堆排序、`T30` Dijkstra（朴素/堆优化）、`T31` Bellman-Ford/SPFA、`T32` Floyd-Warshall、`T33` Prim/Kruskal；<br>2. 完成进阶数据结构：`T35` 单调栈、`T36` 单调队列、`T39` 树状数组、`T40` 线段树（含 Lazy Tag）、`T41` AVL 树、`T42` 红黑树。 | • 满足 `spec.md` 4.2 节重点交互：`T39` `lowbit`、`T40` 懒标记下传、`T41` LL/RR/LR/RL 旋转、`T42` 红黑变色旋转与黑高校验；<br>• 阶段 5–6 全部专题通过 `verify-all.mjs --stage=progressive`。 | 已完成（`11bdd65`、`be40ee3`、`cb922d5`） |
| **M3** | 动态规划完整体系 | 完成阶段 7 全部 DP 专题：`T43` DP 基础与记忆化搜索、`T44` 线性 DP、`T45` 背包 DP 体系（01/完全/多重/分组/依赖 5 模式）、`T46` 区间 DP、`T47` 树形 DP、`T48` 状压 DP、`T49` 数位 DP。 | • `S48` 依赖背包跳转 `#topic/knapsack-dp?mode=dependency` 与前置提醒联动准确；<br>• `MatrixTableView` 前驱格联动高亮清晰；<br>• 阶段 7 全部专题通过 `verify-all.mjs --stage=progressive`。 | 已完成（`fee3f22`、`848a745`） |
| **M4** | 进阶字符串、高级图论与全量收口验收 | 1. 完成阶段 8：`T50` KMP、`T51` 字符串哈希、`T52` Manacher、`T53` LCA、`T54` 强连通分量（Tarjan）、`T55` 二分图匹配（匈牙利算法）；<br>2. 完善总览页 5 组横向对比矩阵终版；<br>3. 执行全量人工走查（深浅主题、移动端、无障碍双通道、离线断网）。 | • 55 个专题、14 个 Bundle 100% 实装交付；<br>• `verify-all.mjs --strict` 全量 0 错误退出；<br>• 逐项通过 [spec.md](file:///d:/Projects/Code/cs-lab/docs/spec.md) `AC-01`–`AC-09` 验收。 | 已完成（`b59e55b`） |

### 6.1 当前开发进度快照（截至 `main@b59e55b`）
- **已落地 Bundle（14 / 14）**：
  - `basic-ds/`（3/3 完整实装）：`linear.bundle.js`（`T01`–`T06`，`T05` 整合普通/循环队列并保留兼容跳转）、`string-hash.bundle.js`（`T07`、`T08`）、`tree-graph.bundle.js`（`T09`–`T12`）；
  - `basic-algo/`（4/4 完整实装）：`foundations.bundle.js`（`T13`–`T16`）、`sorting.bundle.js`（`T17`–`T20`、`T29`）、`linear-tech.bundle.js`（`T21`–`T26`）、`graph-basic.bundle.js`（`T27`、`T28`、`T30`–`T33`）；
  - `advanced-ds/`（4/4 完整实装）：`heap-mono.bundle.js`（`T34` 含小顶堆/大顶堆切换、`T35`、`T36`）、`dsu-trie.bundle.js`（`T37`、`T38`）、`range-tree.bundle.js`（`T39`、`T40`）、`balanced-bst.bundle.js`（`T41`、`T42`）；
  - `advanced-algo/`（3/3 完整实装）：`dp-core.bundle.js`（`T43`–`T45`）、`dp-complex.bundle.js`（`T46`–`T49`）、`string-graph-adv.bundle.js`（`T50`–`T55`）。
- **已实装专题（55 / 55）**：`T01`–`T55` 全部完成实装交付；`bundles-manifest.js` 中全部 14 个 Bundle 均为激活状态，总览页 55 张专题卡片均显示“已实装”（0 个“建设中”或“待扩展”）。
- **最近一次自动化门禁与离线端到端实测（`main@b59e55b`）**：
  - `node scripts/verify-all.mjs --strict` 四项全绿：`meta`（55 索引 / 55 详情 / 5 矩阵）、`dag`（56 节点 / 55 专题 / 0 倒置）、`smoke`（148/148 段 C++17 与 Python 3.9+ 通过）、`frames`（34 生成器 / 193 预设通过）；
  - Edge `file://` 无网络离线验收通过 `AC-01`–`AC-09`：全量 55/55 专题路由与 5 组横向对比矩阵正常渲染、56 节点路线与 `S48`/`T53` 微提示联动准确、`T50`–`T55`（21 组预设）及重点交互正常、非法输入拒绝报错并保留旧帧、键盘 `ArrowLeft`/`ArrowRight` 步进、深浅主题切换、390px 窄屏抽屉开关无横向溢出，控制台与请求 0 错误。
- **M1–M4 交付状态**：[spec.md](file:///d:/Projects/Code/cs-lab/docs/spec.md) 规划的全部 55 个专题与 14 个按需 Bundle 已在 `main` 收口交付。

---

## 7. 日常维护与常见问题排查

1. **`file://` 离线懒加载失败或命中浏览器旧缓存**：
   - 检查 `bundles-manifest.js` 中的 `scriptPath` 是否为相对于根目录 `index.html` 的相对路径（不得以 `/` 开头，否则 `file://` 下会指向盘符根目录）。
   - 修改某个 `*.bundle.js` 后若浏览器未刷新脚本，执行强制刷新（`Ctrl + F5`）。
2. **Windows MinGW64 `g++` 编译或运行异常**：
   - 源码注释或测试字符串包含中文时，校验脚本必须向 `g++` 显式传入 `-finput-charset=UTF-8`，避免按系统默认代码页解析引发编译警告或字符串截断。
   - 若出现未声明标准函数错误，确认示例代码中显式包含了对应头文件（如 `<algorithm>`、`<numeric>`、`<cassert>`）。
3. **算法帧数触及 `maxSteps = 2000` 熔断**：
   - 优先检查 `validator.js` 是否漏掉了该输入的规模上限拦截，或检查循环终止条件（如 SPFA 负权环检测上限未设 `cnt[v] >= n` 导致无限入队）。
4. **本地学习进度或偏好调试清理**：
   - 调试前置提醒逻辑或版本迁移时，可在浏览器开发者工具控制台执行 `localStorage.removeItem('cslab_progress_v1')` 重置进度，或通过页面“重置学习进度”按钮清空。


### 专题讲解数据

学习内容放在 `src/js/lessons/`，由 `bundles-manifest.js` 的 `guidePath` 按需加载。同一个讲解文件可以覆盖多个专题包，只请求一次；队列样板的讲解也可以随专题 Bundle 注册。

每课包含概念、至少两种方案的代价与适用条件、带具体输入和逐步结果的例题、至少两道自测。数据结构课要能区分逻辑关系、允许的操作和底层存储；算法课要说明适用条件、不变量或递推依据。对照表中可介绍页面没有实现动画的方案，避免把它写成已有按钮。

新增或调整可切换的实现后，逐个模式打开「底层手写实现」，检查两种语言的代码和演示对应，再运行 `node scripts/verify-all.mjs --strict`。
