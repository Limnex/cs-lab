# CS Lab · 编程知识交互实验室

**CS Lab** 是一款面向编程学习者的**数据结构与算法交互式可视化学习平台**。项目采用原生 HTML / CSS / JavaScript 实现，**零构建工具、零外部运行时依赖、零网络请求**，直接双击 `index.html` 即可在本地离线使用。

---

## 核心特性

- **零依赖离线运行**：基于原生前端技术与 IIFE 模块化设计，通过 `<script>` 动态按需加载专题包，支持 `file://` 协议直开。
- **55 个交互专题覆盖全阶知识**：涵盖四大领域（基础数据结构 12、基础算法 21、进阶数据结构 9、进阶算法 13），完整对应 66 项知识点，并标注 `L1`（入门必修）/ `L2`（面试进阶）/ `L3`（竞赛拓展）三级难度。
- **8 阶段 56 节点零倒置学习路线**：目录分类与学习路径解耦，按真实前置依赖拓扑排序（0 倒置），支持分阶段进度追踪（基于浏览器 `localStorage` 的 `cslab_progress_v1`）、非阻断式前置缺失提醒及关键前置微提示（位运算、二进制倍增）。
- **逻辑与底层存储同步可视化**：
  - 数据结构专题同步展示逻辑视图与物理存储形式，支持核心增删改查及专项操作（如循环队列取模、图三视图存储对比、AVL 旋转、红黑树变色旋转、树状数组 `lowbit`、线段树懒标记下传等）及边界异常反馈。
  - 算法专题支持多组预设用例、高频专题自定义输入校验、多档自动播放、单步前进/回退（含键盘 `ArrowLeft` / `ArrowRight` 步进），并与伪代码高亮行、辅助状态面板和中文步骤解说联动。
- **专题讲解试点（T05 队列）**：区分 FIFO 和存储实现，用同一道打印任务对照顺序、循环和链式队列；有逐步例题、可展开的自测答案及三种交互实验。
- **C++17 / Python 3.9+ 双语对照**：支持单语与双语并排查看，明确区分“标准库直接支持”与“手写模板实现”，附带应用场景、避坑清单与 5 组横向对比选型矩阵。
- **双主题与响应式体验**：支持浅色/深色主题切换、桌面端与移动端窄屏抽屉适配，以及 Hash 深链路由（`#overview`、`#roadmap`、`#topic/<id>?mode=<submode>`）。

---

## 快速开始

### 方式一：直接离线打开（推荐）

在文件管理器中直接双击根目录的 [index.html](index.html)，即可在现代 Chromium 内核浏览器（Chrome / Edge）中通过 `file://` 协议完整运行。

### 方式二：通过本地静态服务器访问

```powershell
python -m http.server 8000
```

随后在浏览器访问 `http://localhost:8000`。

---

## 知识体系与专题概览

| 知识领域 | 专题范围 | 专题数量 | 按需 Bundle 数量 | 核心内容 |
| :--- | :---: | :---: | :---: | :--- |
| **基础数据结构** | `T01`–`T12` | 12 | 3 | 顺序表、单/双链表、栈、普通/循环队列、双向队列、串、哈希表、普通树、二叉树、BST、图的三种存储 |
| **基础算法** | `T13`–`T33` | 21 | 4 | 枚举、模拟递推、高精度、递归分治、各经典与线性排序、前缀和、双指针、滑动窗口、二分、离散化、贪心、DFS/BFS、拓扑排序、最短路与最小生成树 |
| **进阶数据结构** | `T34`–`T42` | 9 | 4 | 二叉堆/优先队列、单调栈、单调队列、并查集、字典树、树状数组、线段树、AVL 树、红黑树 |
| **进阶算法** | `T43`–`T55` | 13 | 3 | 记忆化搜索、线性 DP、五大背包模型、区间 DP、树形 DP、状压 DP、数位 DP、KMP、字符串哈希、Manacher、LCA、Tarjan SCC、二分图匹配 |

---

## 项目目录结构

```text
cs-lab/
├── index.html                        # 单一入口（加载常驻核心、渲染原语、注册索引与外壳）
├── docs/                             # 产品与工程文档
│   ├── prd.md                        # 产品需求文档
│   ├── spec.md                       # 功能与内容规格文档
│   ├── design.md                     # 系统架构、数据模型与交互设计文档
│   └── dev.md                        # 工程规范、开发 SOP 与校验指南
├── scripts/                          # 本地离线自动化校验工具链（不随前端加载）
│   ├── verify-all.mjs                # 统一校验 CLI 入口
│   ├── check-metadata.mjs            # 专题索引、详情字段与对比矩阵校验
│   ├── check-dag.mjs                 # 56 节点学习路线零前置倒置拓扑校验
│   ├── check-code-smoke.mjs          # C++17 / Python 3.9+ 示例代码编译与运行测试
│   ├── check-frames.mjs              # 算法预设用例帧序列生成校验
│   └── lib/sandbox-loader.mjs        # Node vm 离线沙箱加载器
└── src/
    ├── css/style.css                 # 主题变量、全局外壳、原语及响应式样式
    └── js/
        ├── core/                     # 核心引擎与路由外壳
        │   ├── app-core.js           # CSLab 命名空间、工具函数与异步运行器
        │   ├── loader.js             # 离线 <script> 动态懒加载与并发去重
        │   ├── timeline-player.js    # 算法帧序列播放器
        │   ├── roadmap-progress.js   # DAG 路线查询、前置检查与本地进度持久化
        │   ├── validator.js          # 自定义输入解析与规模上限校验
        │   └── router-ui.js          # 全局外壳、Hash 路由与页面渲染
        ├── primitives/               # 6 套可复用可视化渲染原语
        │   ├── array-bar-view.js     # 数组 / 柱状图视图
        │   ├── matrix-table-view.js  # 二维矩阵 / DP 表格视图
        │   ├── tree-svg-view.js      # 树形 SVG 视图
        │   ├── graph-svg-view.js     # 图结构 SVG 视图
        │   ├── aux-state-panel.js    # 辅助状态面板
        │   └── pseudo-code-panel.js  # 伪代码联动高亮面板
        ├── registry/                 # 首屏常驻轻量元数据
        │   ├── domains.js            # 四大知识领域与决策指南
        │   ├── topic-index.js        # 55 个专题轻量索引
        │   ├── roadmap-data.js       # 8 阶段 56 节点 DAG 路线数据
        │   ├── matrices-data.js      # 5 组横向对比矩阵元数据
        │   └── bundles-manifest.js   # 14 个懒加载 Bundle 注册清单
        └── modules/                  # 按领域与子域切分的 14 个懒加载专题包
            ├── basic-ds/
            ├── basic-algo/
            ├── advanced-ds/
            └── advanced-algo/
```

---

## 本地离线校验

项目在 `scripts/` 目录下提供基于 Node.js 原生模块（零第三方 npm 包）的自动化验收门禁，用于验证元数据完整性、学习路线拓扑、算法帧生成及 C++17 / Python 示例可运行性。

### 环境依赖（仅本地校验需要）

- **Node.js**：`v24+`
- **C++17 编译器**：`g++`（支持 `-std=c++17`）
- **Python**：`3.9+`

### 常用校验命令

```powershell
# 全量严格校验（元数据 + DAG 拓扑 + C++17/Python Smoke Test + 算法帧序列）
node scripts/verify-all.mjs --strict

# 仅校验元数据与学习路线拓扑（毫秒级）
node scripts/verify-all.mjs --only=meta,dag

# 针对单个专题执行校验（支持专题 id 或编号如 dijkstra / T30）
node scripts/verify-all.mjs --topic=dijkstra --only=meta,smoke,frames
```
