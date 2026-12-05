# CS Lab（编程知识交互实验室）系统架构与交互设计（Design）

## 1. 设计目标与文档边界

### 1.1 设计定位
本文档承接 [prd.md](file:///d:/Projects/Code/cs-lab/docs/prd.md) 的产品需求与 [spec.md](file:///d:/Projects/Code/cs-lab/docs/spec.md) 的功能规格，聚焦项目的**总体系统架构、离线加载与回放引擎机制、核心数据结构（Schema）、模块间接口契约、可复用可视化原语接口**，以及路由状态流与精炼的页面/无障碍设计约束。

### 1.2 核心设计原则
1. **100% 向后兼容存量资产**：保留既有全局命名空间 `window.CSLab`、`registerDomain`、`registerTopic`、`registerVisualizer`、`createRunner` 及 14 个存量数据结构专题的挂载签名与 `localStorage` 键名，实现平滑演进、零推倒重写。
2. **严格 `file://` 离线兼容**：不依赖服务端、ES Module 网络加载或 `fetch()` 读取本地文件，所有懒加载通过原生 `<script>` 注入完成。
3. **逻辑与渲染分离**：新增算法专题采用“纯函数预计算帧序列 + 统一播放器 + 可复用渲染原语”模式，消除异步竞态并避免 40+ 专题重复造轮子。

### 1.3 文档边界
物理仓库目录组织、代码书写与注册规范、新增专题开发流程、本地代码 Smoke Test 校验脚本实现及分期开发计划归属 `docs/dev.md`，不在本文中展开。

---

## 2. 项目总体架构设计

### 2.1 四层分层架构
系统自顶向下划分为四层，严格保持**单向依赖**（上层调用下层，领域插件通过 `CSLab` 契约向核心层注册，同层插件间互不直接耦合）：

```mermaid
flowchart TD
    Shell["Shell 与 Router 层<br/>(全局外壳、Hash 路由、双视图侧栏、四类页面编排)"]
    Core["Core Engine 与 Services 层<br/>(CSLab 注册表、Loader 懒加载、Playback 控制器、Roadmap/Progress、Validator、Highlight)"]
    Primitives["Visualization Primitives 层<br/>(ArrayBarView / MatrixTableView / TreeSvgView / GraphSvgView / AuxStatePanel / PseudoCodePanel)"]
    Bundles["Domain Plugins 与 Lazy Bundles 层<br/>(常驻轻量索引 Index + 按需加载的 4 大领域专题数据与可视化器包)"]

    Shell --> Core
    Shell --> Primitives
    Core --> Bundles
    Bundles --> Primitives
    Bundles --> Core
```

各层核心职责：
- **Shell & Router 层**：解析 URL Hash、管理全局视图切换（总览 / 学习路线 / 专题实验）、监听全局快捷键（如 `ArrowLeft` / `ArrowRight` 单步控制）、渲染非阻断前置提醒条与通用代码对照区，并调度 Core 加载目标专题。
- **Core Engine & Services 层**：维护领域/索引/详情/路线/矩阵注册表；管理动态 `<script>` 按需加载与并发去重；提供统一回放控制抽象；计算 DAG 缺失前置、学习进度与输入校验；提供单遍词法代码高亮与剪贴板工具。
- **Visualization Primitives 层**：封装 6 套无业务状态的高频渲染原语，屏蔽 SVG 布局计算、DP 表格前驱连线、指针角标定位、双主题语义着色等底层 DOM 操作。
- **Domain Plugins & Lazy Bundles 层**：包含首屏常驻的轻量索引（55 专题元数据 + 56 节点路线 DAG + 对比矩阵元数据）与按领域/子包切分的懒加载 JS Bundle（向核心注册 `TopicDetail`、`VisualizerMountFn` 与算法 `buildFrames` 工厂）。

### 2.2 离线按需懒加载架构（兼容 `file://`）
在双击本地 `index.html`（`file://` 协议）场景下，浏览器出于安全策略禁止 `fetch()` 本地 JSON 及跨域 `<script type="module">` 加载。因此系统采用**“轻量元数据常驻 + 动态 `<script>` 按需注入”**策略：

1. **首屏常驻**：仅加载核心引擎、外壳路由与轻量元数据索引（55 专题索引、56 节点 DAG、4 领域描述与对比矩阵概览），即可完成首屏渲染、总览筛选、模糊检索与学习路线图绘制。
2. **按需注入**：仅当用户导航至某一专题（或按域预加载）时，通过 `CSLab.loader` 动态创建 `<script src="...">` 节点插入 `document.head` 执行。
3. **注册回流与去重**：脚本执行时同步调用 `CSLab.registerTopic(...)` 与 `CSLab.registerVisualizer(...)`；`loader` 对相同 `bundleId` 缓存已加载状态并对在途并发请求复用同一个 `Promise`。

```mermaid
sequenceDiagram
    participant Router as "Shell & Router"
    participant Loader as "CSLab.loader"
    participant Cache as "已加载状态/在途Map"
    participant DOM as "document.head (script)"
    participant Bundle as "Lazy Bundle 脚本"

    Router->>Loader: ensureTopic(topicId)
    Loader->>Loader: 查 TopicIndexEntry 获取 bundleId
    Loader->>Cache: 检查 bundleId 状态
    alt 已加载 (loaded)
        Cache-->>Loader: 直接返回
    else 加载中 (loading)
        Cache-->>Loader: 复用在途 Promise
    else 未加载 (idle/error)
        Loader->>DOM: 动态注入 script 标签
        DOM->>Bundle: 同步执行脚本
        Bundle->>Loader: 调用 CSLab.registerTopic / registerVisualizer
        DOM-->>Loader: onload 触发，标记 loaded
    end
    Loader-->>Router: resolve({ topic, mount })
    Router->>Router: 挂载专题视图与可视化器
```

### 2.3 统一回放双引擎架构
针对“算法与复杂结构”与“存量 14 个交互数据结构”的差异，系统对外统一暴露 **`IPlaybackController`** 控制契约，内部并存两套实现：

| 引擎实现 | 适用范围 | 核心工作原理 | 控制能力差异 |
| :--- | :--- | :--- | :--- |
| **`TimelinePlayer`（帧序列播放器）** | 全部新增算法专题（`T13`–`T33`, `T43`–`T55`）及复杂度较高的动态结构（`T35`, `T36`, `T39`–`T42`） | 由纯函数 `buildFrames(input, options)` 一次性预生成不可变 `FrameTape`（设置最大步数熔断如 `maxSteps = 2000` 防死循环），播放器仅移动游标 `cursor` 并回调 `onFrame(frame)` 驱动渲染原语更新。 | 支持精准 `cursor / total`、进度条 `seekTo(index)` 任意跳转、零异步竞态前后步进与多档变速。 |
| **`AsyncRunner`（存量兼容适配器）** | 既有 14 个数据结构专题（保留 `CSLab.createRunner({ capture, restore })`） | 维持 `async/await + runner.sleep(ms, token)` 边执行动画边捕获深拷贝快照；通过轻量适配器包装为 `IPlaybackController`，使外壳播放栏无感统一接入。 | `canSeek: false`；`seekTo` 仅支持已捕获历史区间回看，其余自动/单步/变速接口完全一致。 |

---

## 3. 核心数据结构设计（Schema 定义）

> 说明：以下接口使用 TypeScript 类型语法精确描述结构约束；系统运行时均为原生 JavaScript  plain object，不引入任何运行时类型库或编译步骤。

### 3.1 领域与轻量常驻索引 Schema

```ts
type DomainId = 'basic-ds' | 'basic-algo' | 'advanced-ds' | 'advanced-algo' | 'data-structures';
type DifficultyLevel = 'L1' | 'L2' | 'L3';
type TopicKind = 'ds' | 'algo';
type CodePolicy = 'stdlib' | 'template-only'; // 对应 spec 5.2 类型 A 与类型 B

interface DomainDescriptor {
  id: DomainId;
  name: string;
  icon: string;
  order: number;
  description: string;
  decisionMatrix?: Array<{
    need: string;
    picks: Array<{ id: string; label: string; submode?: string }>;
    reason: string;
  }>;
}

interface SubmodeMeta {
  key: string;             // 例如 '01' | 'complete' | 'bounded' | 'group' | 'dependency'
  label: string;           // 例如 '依赖背包'
  difficulty?: DifficultyLevel;
}

/** 常驻内存的轻量索引项（约 55 条，用于侧栏、检索、总览与路由懒加载映射） */
interface TopicIndexEntry {
  id: string;              // 唯一 slug，如 'array' | 'dijkstra' | 'knapsack-dp' | 'avl-tree'
  code: string;            // 规格编号 'T01'..'T55'
  domainId: DomainId;
  category: string;        // 细分类，如 '线性结构' | '排序算法' | '最短路' | '动态规划'
  kind: TopicKind;
  difficulty: DifficultyLevel;
  name: string;
  enName: string;
  aliases: string[];       // 检索别名与容错词，如 ['BIT', 'Fenwick'] / ['floyed', 'Floyd']
  badge: string;
  summary: string;         // 简短摘要（供总览卡片与搜索匹配）
  submodes?: SubmodeMeta[];
  codePolicy: CodePolicy;
  hasCustomInput?: boolean; // 仅算法专题区分：true=24项开放自定义，false=预设+参数微调
  bundleId: string;        // 所属懒加载包标识
  statusTag?: 'existing' | 'extended' | 'new' | 'preserved' | 'recommended';
}
```

### 3.2 专题完整内容模型（`TopicDetail`）

```ts
type ComplexityLevel = 'good' | 'ok' | 'warn' | 'bad';

interface ComplexityBadge {
  text: string;
  level: ComplexityLevel;
}

interface DSComplexity {
  access: ComplexityBadge;
  search: ComplexityBadge;
  insert: ComplexityBadge;
  delete: ComplexityBadge;
  space: ComplexityBadge;
  note?: string;
}

interface AlgoComplexity {
  best: ComplexityBadge;
  average: ComplexityBadge;
  worst: ComplexityBadge;
  space: ComplexityBadge;
  stable?: boolean | null; // 排序算法专用，非排序为 null/undefined
  inPlace?: boolean | null;
  note?: string;
}

interface StdlibApiRow {
  api: string;             // 如 'vec.push_back(x)'
  desc: string;
  complexity: string;      // 如 '均摊 O(1)'
}

/** 类型 A：有原生标准库直接对应 */
interface StdlibLanguageSpec {
  header: string;          // 如 '#include <vector>' 或 'collections.deque'
  container: string;       // 如 'std::vector<T>' 或 'list'
  apis: Array<[string, string, string]> | StdlibApiRow[]; // 兼容存量三元组格式
  builtinCode: string;     // 须符合 spec 5.1 Smoke Test 契约（含入口与 assert）
  customCode: string;      // 手写原理实现（须含入口与 assert）
  tips: string[];
}

/** 类型 B：无原生标准库直接封装 */
interface TemplateLanguageSpec {
  noStdlibNotice: string;  // 显式声明“C++ STL / Python 标准库无直接开箱封装”
  underlyingHeaders: string[]; // 所需底层容器，如 ['<vector>', '<queue>']
  templateCode: string;    // 规范手写模板（须含入口与 assert）
  ecosystemRef?: {         // 生态扩展库参考（仅作拓展提示）
    library: string;       // 如 'networkx' / 'scipy.sparse.csgraph'
    apiHint: string;
    note: string;
  };
  tips: string[];
}

interface ScenarioCard {
  title: string;
  tag: string;
  why: string;
  example: string;
}

interface MicroTip {
  id: string;              // 如 'bitwise' | 'binary-lifting'
  title: string;           // 如 '前置微提示：二进制位运算与 lowbit'
  summary: string;
  bullets: string[];
  codeHint?: string;
}

interface AlgoPreset {
  id: string;
  label: string;           // 如 '常规示例' | '边界：含负权环'
  submode?: string;
  description?: string;
  input: Record<string, unknown>;
}

interface InputConstraintSpec {
  mode: 'custom-and-preset' | 'preset-with-params';
  fields: Array<{
    key: string;
    label: string;
    type: 'number-array' | 'string' | 'matrix' | 'graph' | 'knapsack' | 'bigint' | 'number' | 'select';
    maxLen?: number;
    minVal?: number;
    maxVal?: number;
    placeholder?: string;
    hint?: string;
  }>;
}

/** 懒加载注册的专题完整对象（向后兼容存量 14 专题全部字段） */
interface TopicDetail extends TopicIndexEntry {
  memoryModel?: string;    // DS 专用：底层内存/存储模型说明
  coreIdea?: string;       // Algo 专用：核心算法思想说明
  complexity: DSComplexity | AlgoComplexity;
  microTips?: MicroTip[];  // 位运算/倍增等折叠微提示卡
  cpp: StdlibLanguageSpec | TemplateLanguageSpec;
  python: StdlibLanguageSpec | TemplateLanguageSpec;
  scenarios: ScenarioCard[]; // 不少于 3 条
  keyTakeaway: string;
  pitfalls: string[];        // 不少于 2 条
  presets?: AlgoPreset[];    // 算法专题不少于 3 组
  inputSpec?: InputConstraintSpec;
}
```

### 3.3 学习路线与 DAG 依赖模型

```ts
interface LearningStage {
  id: string;              // 'stage-1' .. 'stage-8'
  order: number;           // 1 .. 8
  title: string;
  difficultyRange: string; // 如 'L1' 或 'L2 → L3'
  description: string;
}

interface LearningNode {
  nodeId: string;          // 'S01' .. 'S56'
  stageId: string;
  order: number;           // 1 .. 56
  title: string;
  topicId: string;         // 指向 TopicIndexEntry.id
  targetSubmode?: string;  // 如 S48 指向 'dependency'
  difficulty: DifficultyLevel;
  prereqNodeIds: string[]; // 严格满足每个 p 的 order < 当前 order
  microTipIds?: string[];  // 关联微提示卡 ID
  goal: string;
  isRecommendedExtra?: boolean;
}
```

### 3.4 横向对比矩阵模型

```ts
interface ComparisonMatrix {
  id: string;              // 'ds-overview' | 'sorting-family' | 'shortest-path' | 'knapsack-family' | 'balanced-bst'
  title: string;
  description: string;
  columns: Array<{ key: string; label: string }>;
  rows: Array<{
    topicId?: string;      // 支持点击行跳转对应专题
    submode?: string;
    cells: Record<string, string | ComplexityBadge>;
  }>;
}
```

### 3.5 帧序列与可视化快照模型

```ts
interface AuxStateSnapshot {
  variables?: Array<{ name: string; value: string; highlight?: boolean }>;
  stack?: Array<string | number>;
  queue?: Array<string | number>;
  deque?: Array<string | number>;
  priorityQueue?: Array<{ label: string; priority: number | string }>;
  dpTable?: {
    rowLabels?: string[];
    colLabels?: string[];
    values: Array<Array<string | number>>;
    activeCell?: [number, number];
    sourceCells?: Array<[number, number]>; // 前驱依赖格
    formulaText?: string;                  // 实时数值代入公式
  };
  logs?: Array<{ text: string; tone?: 'info' | 'success' | 'warn' | 'danger' }>;
}

interface AlgoFrame<TStage = unknown> {
  stepIndex: number;
  activePseudoLines: number[]; // 1-based 行号数组，对应 PseudoCodePanel
  explanation: string;         // 当前步骤单句中文解说
  complexityTag?: string;      // 可选局部操作复杂度角标
  tone?: 'info' | 'success' | 'warn' | 'danger';
  stageState: TStage;          // 传给主画布原语的纯状态快照
  auxState?: AuxStateSnapshot;
}

interface FrameTape<TStage = unknown> {
  topicId: string;
  submode?: string;
  pseudoCode: string[];        // 精简伪代码行数组
  frames: Array<AlgoFrame<TStage>>; // frames[0] 为初始状态
  truncated: boolean;          // 是否触及 maxSteps 保护熔断
}
```

### 3.6 全局状态与本地持久化模型

```ts
type ProgressStatus = 'unstarted' | 'learning' | 'mastered';

interface RouteState {
  view: 'overview' | 'roadmap' | 'topic';
  domainId: DomainId;
  topicId: string | null;
  submode: string | null;
  searchQuery: string;
  difficultyFilter: 'all' | DifficultyLevel;
  progressFilter: 'all' | ProgressStatus;
  sidebarView: 'catalog' | 'roadmap';
  codeLangMode: 'cpp' | 'python' | 'both';
  codeImplMode: 'primary' | 'secondary'; // 类型A: builtin/custom；类型B: template/ecosystem
}

/** localStorage 键 'cslab_progress_v1' 的持久化结构 */
interface ProgressStoreV1 {
  version: 1;
  updatedAt: string;       // ISO 时间戳
  nodes: Record<string, ProgressStatus>; // key 为 nodeId ('S01'..'S56')
}
```

> 既有偏好键名保持完全不变：`cslab_theme`（`'light' | 'dark'`）、`cslab_speed`（`'slow' | 'normal' | 'fast'`）、`cslab_play_mode`（`'auto' | 'step'`）。

---

## 4. 核心模块接口契约（APIs）

### 4.1 全局注册与导航接口（`window.CSLab`）

| 类别 | 方法签名 | 职责与行为说明 |
| :--- | :--- | :--- |
| **兼容保留** | `registerDomain(domain: DomainDescriptor): void` | 注册或更新知识领域；按 `order` 排序。 |
| **兼容保留** | `registerTopic(topic: TopicDetail): void` | 注册完整专题数据；同时自动补全或更新对应索引条目。 |
| **兼容保留** | `registerVisualizer(topicId: string, mountFn: LegacyOrModernMountFn): void` | 注册可视化挂载函数，供既有 14 专题与新专题共用。 |
| **兼容保留** | `createRunner(hooks: { capture: () => any; restore: (frame: any) => void }): AsyncRunner` | 保留既有异步抓帧引擎，并同步暴露 `IPlaybackController` 兼容态给全局播放栏。 |
| **兼容保留** | `highlightCode(code: string, lang: 'cpp' \| 'python'): string` | 单遍扫描词法高亮并转义 HTML，禁止二次替换已生成标签。 |
| **兼容保留** | `copyText(text: string): Promise<boolean>` / `escapeHtml(str)` / `createSvgEl(tag, attrs)` | 剪贴板复制、XSS 转义、SVG 元素创建辅助函数。 |
| **兼容保留** | `getSpeed / setSpeed / getPlayMode / setPlayMode / stepPrev / stepNext / getRunnerState / onRunnerStateChange` | 全局回放偏好与当前活动控制器状态代理；同时代理 `TimelinePlayer` 与 `AsyncRunner`。 |
| **兼容保留** | `getTheme / setTheme / initPreferences` | 双主题读写与初始化。 |
| **新增扩展** | `registerTopicIndex(entries: TopicIndexEntry[]): void` | 首屏注册全部 55 专题轻量索引。 |
| **新增扩展** | `registerBundle(manifest: BundleManifest): void` | 向 Loader 注册懒加载 Bundle 元信息（`bundleId`、`scriptPath`、`topicIds`）。 |
| **新增扩展** | `registerRoadmap(stages: LearningStage[], nodes: LearningNode[]): void` | 注册 8 阶段 56 节点 DAG 路线数据。 |
| **新增扩展** | `registerComparisonMatrix(matrix: ComparisonMatrix): void` | 注册 5 组横向对比矩阵数据。 |
| **新增扩展** | `registerAlgoVisualizer(topicId: string, factory: AlgoVisualizerFactory): void` | 面向算法的声明式注册：提供 `buildFrames` 与渲染回调，由 Core 自动装配播放器、状态面板与伪代码联动。 |
| **扩展导航** | `navigateToOverview(domainId?: DomainId): void` | 跳转总览页；支持按领域过滤。 |
| **新增导航** | `navigateToRoadmap(): void` | 跳转学习路线图页面（`#roadmap`）。 |
| **扩展导航** | `navigateToTopic(topicId: string, submode?: string): void` | 跳转专题页，支持附带 `?mode=<submode>` 定位到指定子模式。 |

### 4.2 离线按需加载器接口（`CSLab.loader`）

```ts
interface BundleManifest {
  bundleId: string;
  scriptPath: string;      // 相对入口页面的路径，如 'src/js/modules/basic-algo/sorting.bundle.js'
  topicIds: string[];
}

interface LoaderService {
  registerBundle(manifest: BundleManifest): void;
  ensureBundle(bundleId: string, timeoutMs?: number): Promise<void>;
  ensureTopic(topicId: string): Promise<{
    index: TopicIndexEntry;
    topic: TopicDetail;
    mount: LegacyOrModernMountFn | null;
  }>;
  getBundleState(bundleId: string): 'idle' | 'loading' | 'loaded' | 'error';
  retryBundle(bundleId: string): Promise<void>;
}
```

- **并发去重**：多次调用 `ensureBundle(id)` 时，若该 `bundleId` 处于 `'loading'` 状态，直接返回同一个在途 `Promise`。
- **超时与错误模型**：默认超时 `8000ms`；加载超时或 `onerror` 时将状态置为 `'error'` 并清理失败 `<script>` 节点，允许用户通过界面“重试加载”调用 `retryBundle` 重新注入。
- **同步注册校验**：`<script>` 触发 `onload` 后立即校验目标 `topicId` 是否已写入注册表，若未注册则抛出可捕获的结构化错误供页面降级提示。

### 4.3 统一回放控制器接口（`IPlaybackController` & `CSLab.createTimelinePlayer`）

```ts
interface PlaybackSnapshot {
  playMode: 'auto' | 'step';
  speed: 'slow' | 'normal' | 'fast';
  running: boolean;        // 是否正在自动播放中
  canPrev: boolean;
  canNext: boolean;
  canSeek: boolean;        // TimelinePlayer 为 true；AsyncRunner 为 false
  waitingNext: boolean;
  cursor: number;          // 当前帧索引，未加载时为 -1
  total: number;           // 总帧数
  truncated?: boolean;
}

interface IPlaybackController {
  play(): void;
  pause(): void;
  setMode(mode: 'auto' | 'step'): void;
  setSpeed(speed: 'slow' | 'normal' | 'fast'): void;
  stepPrev(): boolean;
  stepNext(): boolean;
  seekTo(index: number): boolean; // 越界钳位至 [0, total - 1]；AsyncRunner 返回 false
  reset(): void;                  // 回到第 0 帧并暂停
  getState(): PlaybackSnapshot;
  destroy(): void;
}
```

- **`CSLab.createTimelinePlayer(hooks)`**：
  - 入参 `hooks: { onFrame: (frame: AlgoFrame, index: number, tape: FrameTape) => void; onReset?: () => void }`。
  - 返回带 `loadTape(tape: FrameTape): void` 扩展方法的 `IPlaybackController` 实例，并自动接管当前全局 `activeController`，触发状态广播以刷新播放控制条与键盘 `ArrowLeft/ArrowRight` 监听。
- **与 `AsyncRunner` 的兼容映射**：`createRunner` 返回对象同时实现 `getState / stepPrev / stepNext / onModeChanged / destroy` 并补齐 `canSeek: false`、`seekTo: () => false`、`reset` 语义，外壳无需判断底层引擎类型即可统一渲染播放栏。

### 4.4 可视化器挂载与插件契约

系统支持两种挂载签名，由外壳在运行时自动适配：

1. **存量兼容签名（14 个既有数据结构继续直接运行）**：
   ```ts
   type LegacyMountFn = (
     host: HTMLElement,
     helpers: {
       navigateToTopic: (id: string, submode?: string) => void;
       createRunner: typeof CSLab.createRunner;
       escapeHtml: typeof CSLab.escapeHtml;
       createSvgEl: typeof CSLab.createSvgEl;
     }
   ) => { destroy: () => void } | void;
   ```
2. **新版扩展签名（新增数据结构与算法专题）**：
   ```ts
   interface MountContext {
     topic: TopicDetail;
     initialSubmode: string | null;
     playbackBarEl: HTMLElement;
     primitives: typeof CSLab.primitives;
     validator: typeof CSLab.validator;
     createTimelinePlayer: typeof CSLab.createTimelinePlayer;
     createRunner: typeof CSLab.createRunner;
     navigateToTopic: (id: string, submode?: string) => void;
     onSubmodeChange: (submode: string) => void; // 通知路由同步更新 ?mode=
     escapeHtml: typeof CSLab.escapeHtml;
     createSvgEl: typeof CSLab.createSvgEl;
   }

   interface VisualizerHandle {
     destroy: () => void;
     setSubmode?: (submode: string) => void;
     applyPreset?: (presetId: string) => void;
   }

   type ModernMountFn = (host: HTMLElement, ctx: MountContext) => VisualizerHandle;
   ```

### 4.5 DAG 路线与进度服务接口（`CSLab.roadmap` & `CSLab.progress`）

```ts
interface RoadmapService {
  getStages(): LearningStage[];
  getNodes(): LearningNode[];
  getNodeById(nodeId: string): LearningNode | null;
  getNodesByTopic(topicId: string, submode?: string): LearningNode[];
  getMissingPrereqs(nodeId: string): LearningNode[]; // 返回所有非 'mastered' 的前置节点
  getNextRecommendedNode(): LearningNode | null;     // 按 S01..S56 返回首个非 'mastered' 节点
  validateTopology(): { ok: boolean; inversions: Array<{ nodeId: string; prereqId: string }> };
}

interface ProgressSummary {
  total: number;
  mastered: number;
  learning: number;
  unstarted: number;
  percent: number;
  byStage: Record<string, { total: number; mastered: number; learning: number }>;
}

interface ProgressService {
  getStatus(nodeId: string): ProgressStatus;
  setStatus(nodeId: string, status: ProgressStatus): void;
  getSummary(): ProgressSummary;
  resetAll(): void;
  onProgressChange(cb: (summary: ProgressSummary) => void): () => void;
}
```

- **多节点同专题归属规则**：当多个学习节点指向同一专题时（如 `S45` 基础背包与 `S48` 依赖背包同指 `T45`），`getNodesByTopic('knapsack-dp', submode)` 根据当前激活 `submode` 精确锁定对应节点，确保前置提醒与状态切换精准不混淆。
- **存储降级**：若隐私模式或 `file://` 下浏览器禁用 `localStorage`，`ProgressService` 自动降级为会话内存 `Map`，不抛出未捕获异常。

### 4.6 自定义输入校验服务接口（`CSLab.validator`）

```ts
type ValidationResult<T> = { ok: true; data: T } | { ok: false; message: string };

interface InputValidatorService {
  parseNumberArray(raw: string, opts: { maxLen: number; minVal?: number; maxVal?: number; allowEmpty?: boolean; requireSorted?: boolean }): ValidationResult<number[]>;
  parseString(raw: string, opts: { maxLen: number; minLen?: number; pattern?: RegExp }): ValidationResult<string>;
  parseMatrix(raw: string, opts: { maxRows: number; maxCols: number; minVal?: number; maxVal?: number; squareOnly?: boolean }): ValidationResult<number[][]>;
  parseGraph(raw: string, opts: { maxNodes: number; maxEdges: number; directed: boolean; weighted: boolean; allowNegative?: boolean }): ValidationResult<{ nodes: string[]; edges: Array<{ u: number; v: number; w: number }> }>;
  parseKnapsack(rawItems: string, capacityRaw: string, opts: { maxItems: number; maxCapacity: number }): ValidationResult<{ capacity: number; weights: number[]; values: number[] }>;
  parseBigInt(raw: string, opts: { maxDigits: number; allowNegative?: boolean }): ValidationResult<string>;
}
```

所有校验失败均返回可读中文提示（如“元素个数 24 超出可视上限 20”“第 3 条边权为负，当前 Dijkstra 仅支持非负权”），直接渲染在输入控件旁。

---

## 5. 可复用可视化原语接口设计（`CSLab.primitives`）

6 套渲染原语均采用统一的生命周期模型：`createXxxView(host, options)` 返回 `{ render(data), destroy() }`，内部自动响应双主题 CSS 变量并执行最小化 DOM/SVG 更新。

### 5.1 `ArrayBarView`（序列、柱状与窗口原语）
- **适用范围**：顺序表、排序（`T17`–`T20`, `T29`）、线性枚举、前缀和、双指针、滑动窗口、二分查找、离散化、单调栈/队列数组源、KMP/字符串字符条。
- **数据输入结构与接口**：
  ```ts
  interface ArrayBarData {
    items: Array<{
      value: string | number;
      indexLabel?: string;
      state?: 'default' | 'active' | 'compare' | 'pivot' | 'sorted' | 'found' | 'danger' | 'muted';
      barHeightRatio?: number; // 0..1，用于排序柱状高度映射
    }>;
    pointers?: Array<{ index: number; label: string; colorRole?: 'primary' | 'accent' | 'warn' }>; // 如 l, r, mid, i, j
    ranges?: Array<{ start: number; end: number; label?: string; role?: 'window' | 'partition' | 'sorted' }>;
  }
  ```

### 5.2 `MatrixTableView`（二维网格与 DP 状态表原语）
- **适用范围**：二维前缀和、DP 状态表（`T44`–`T49`）、Floyd 距离矩阵、邻接矩阵（`T12`）、KMP `next` / Manacher `p[i]` 对照表。
- **数据输入结构与接口**：
  ```ts
  interface MatrixTableData {
    rowHeaders?: string[];
    colHeaders?: string[];
    cells: Array<Array<{
      text: string | number;
      state?: 'default' | 'active' | 'source' | 'updated' | 'unreachable';
      tooltip?: string;
    }>>;
    activeCell?: [number, number];
    sourceCells?: Array<[number, number]>; // 与 activeCell 联动高亮前驱来源
    interactiveClick?: (r: number, c: number) => void;
  }
  ```

### 5.3 `TreeSvgView`（通用树、堆、Trie 与平衡树 SVG 原语）
- **适用范围**：普通树、二叉树、BST、二叉堆、Trie、树状数组树形视图、线段树、AVL 树、红黑树、树形 DP、LCA。
- **数据输入结构与接口**：
  ```ts
  interface TreeNodeDatum {
    id: string;
    label: string;
    subLabel?: string;       // 如 AVL 的 'h=3 BF=-1'、线段树的 '[1,4] lazy=2'
    colorRole?: 'default' | 'active' | 'highlight' | 'danger' | 'rb-red' | 'rb-black';
    a11yBadge?: string;      // 显式非颜色符号，如红黑树节点 'R' / 'B'
    children?: TreeNodeDatum[];
    edgeLabel?: string;      // Trie 边字符或树形 DP 边权
  }
  ```
- **内置布局与动画支撑**：按 Reingold–Tilford 风格层次计算节点坐标，节点携带稳定 `id` 以支持旋转/重平衡时通过 CSS `transform` 平滑过渡位置。

### 5.4 `GraphSvgView`（图拓扑与算法高亮原语）
- **适用范围**：图的存储三视图（`T12`）、DFS/BFS、拓扑排序、Dijkstra、Bellman-Ford/SPFA、Prim/Kruskal、Tarjan SCC、匈牙利二分图匹配。
- **数据输入结构与接口**：
  ```ts
  interface GraphSvgData {
    directed: boolean;
    weighted: boolean;
    nodes: Array<{
      id: string;
      label: string;
      x: number; y: number;  // 归一化或画布坐标
      badge?: string;        // 如 'dist=5'、'in=0'、'dfn:2 low:1'、分组颜色号
      state?: 'default' | 'visiting' | 'visited' | 'active' | 'group-a' | 'group-b' | 'scc';
      sccGroup?: number;
    }>;
    edges: Array<{
      id: string;
      u: string; v: string;
      weight?: number | string;
      state?: 'default' | 'candidate' | 'relaxing' | 'tree' | 'matched' | 'rejected';
      dashed?: boolean;      // 非颜色辅助区分未选/交替边
    }>;
    onSelectNode?: (id: string) => void;
    onSelectEdge?: (edgeId: string) => void; // 用于 T12 三视图同步高亮
  }
  ```

### 5.5 `AuxStatePanel`（辅助容器与松弛日志原语）
- **适用范围**：算法执行时的辅助队列、单调栈/队列、优先队列堆快照、调用栈帧、变量监控与松弛日志。
- **接口**：接收 `AuxStateSnapshot`（见 3.5 节），按实际存在字段分区块渲染，保持固定区域高度与内部滚动，避免主画布上下跳动。

### 5.6 `PseudoCodePanel`（伪代码同步高亮与步骤解说原语）
- **接口**：
  - `setLines(lines: string[])`：初始化伪代码行与 1-based 行号；
  - `highlight(activeLines: number[], explanation: string, tone?: string)`：高亮当前执行行并自动滚动至可视区域，同步刷新单句中文解说条。

---

## 6. 路由协议与状态流设计

### 6.1 Hash 路由规范
系统支持五类标准 Hash URL，全部兼容 `file://` 本地浏览器的前进/后退历史记录：

| Hash 格式 | 目标视图 | 解析行为与示例 |
| :--- | :--- | :--- |
| `#overview` 或空 Hash | 横向对比与选型总览页 | 展示当前激活领域或全平台概览。 |
| `#overview?domain=<domainId>` | 指定领域总览页 | 如 `#overview?domain=basic-algo`，自动切换顶部领域标签。 |
| `#roadmap` | 8 阶段推荐学习路线页 | 展示 `S01`–`S56` 拓扑阶段看板与整体进度。 |
| `#topic/<topicId>` | 指定专题实验页 | 如 `#topic/avl-tree`；触发 Loader 按需加载并挂载。 |
| `#topic/<topicId>?mode=<submode>` | 专题指定子模式直达 | 如 `#topic/knapsack-dp?mode=dependency`（由 `S48 依赖背包` 跳入）或 `#topic/graph?mode=forward-star`。 |

- **非法 Hash 回退**：若 `<topicId>` 不在 `TopicIndex` 中或查询参数非法，自动静默回退至 `#overview` 并重置状态，不产生死链。
- **子模式双向同步**：专题内切换子模式 tab 时通过 `history.replaceState` 或静默更新 `?mode=<submode>` 避免产生冗余回退栈，同时同步刷新顶部前置提醒条（例如在 `T45 背包` 中切到 `dependency` 时动态检查 `S48` 的前置 `S47 树形 DP`）。

### 6.2 页面跳转状态流

```mermaid
flowchart LR
    Hash["Hash 变更 / 导航调用"] --> Parse["解析 view, topicId, submode"]
    Parse --> Cleanup["销毁当前 VisualizerHandle 与 PlaybackController"]
    Cleanup --> ViewBranch{"目标视图?"}
    ViewBranch -->|overview| RenderOv["渲染总览页 + 对比矩阵"]
    ViewBranch -->|roadmap| RenderRm["渲染 8 阶段路线看板 + 进度摘要"]
    ViewBranch -->|topic| Load["CSLab.loader.ensureTopic(topicId)"]
    Load -->|加载中| Skeleton["显示轻量加载骨架"]
    Load -->|失败| ErrorRetry["显示重试按钮"]
    Load -->|就绪| CheckPrereq["Roadmap.getMissingPrereqs 判定前置"]
    CheckPrereq --> MountViz["挂载 Topic 内容 + Submode + Visualizer"]
```

---

## 7. 页面结构与视觉无障碍设计约束（精炼版）

### 7.1 全局外壳与四类页面区块契约

| 页面 / 区域 | 必须包含的核心区块（自上而下 / 由左至右） |
| :--- | :--- |
| **全局外壳** | Topbar（品牌回首页、5 大领域/路线入口、主题切换）+ Sidebar（搜索框、难度/状态筛选、分类/路线双视图切换）+ Workspace 主容器 |
| **总览页** | 领域导语与进度摘要 → 分类筛选条 → 专题卡片网格 → 同族横向对比矩阵（支持行点击跳专题） |
| **学习路线页** | 总体进度条与“继续下一推荐节点”引导 → 8 阶段分栏看板（阶段折叠、节点序号/难度/三态切换、前置徽标点击高亮/跳转） |
| **数据结构专题页** | 面包屑与进度状态栏 → 前置提醒条（按需） → 概览/内存模型/5维复杂度 → 交互存储与方法实验室（含通用播放条） → C++/Python 代码区 → 场景与避坑 → 上/下一步路线导航 |
| **算法专题页** | 面包屑与进度状态栏 → 前置提醒条（按需） → 折叠微提示卡（按需） → 思路与复杂度卡 → 交互实验室（预设/自定义输入 + 统一播放控制与进度条 + 主画布 + 辅助状态面板 + 伪代码同步高亮） → C++/Python 代码区 → 场景与避坑 → 上/下一步路线导航 |

### 7.2 双主题与无障碍语义约束
1. **CSS 语义变量分组**：延续浅色（`:root`）与深色（`[data-theme="dark"]`）双主题，抽象画布与状态语义 Token：`--viz-default`、`--viz-active`（焦点蓝）、`--viz-compare`（比较琥珀）、`--viz-success`（已确定/完成绿）、`--viz-danger`（冲突/失衡/负环红）、`--viz-muted`（已淘汰灰），保证双主题下文字与图形对比度达标。
2. **双通道无障碍规范**：任何状态不得仅靠颜色传递信息：
   - 红黑树节点必须同时渲染颜色与显式字符 `R` / `B`；
   - 算法指针与图边状态必须叠加文字角标（`l/r/mid`、`BF`）或线型差异（实线 vs 虚线）；
   - 键盘 `ArrowLeft` / `ArrowRight` 在聚焦非输入控件时全局触发单步回退/前进。
3. **响应式断点**：桌面端保持固定侧栏 + 画布/辅助面板左右或主次排布；窄屏断点（`<= 960px`）下侧栏转为滑出式抽屉并带遮罩，算法辅助状态面板与伪代码区自动折行至主画布下方，代码双语并排区自动堆叠为单列。
