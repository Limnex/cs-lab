(function (global) {
  'use strict';

  var CSLab = global.CSLab;
  if (!CSLab) return;

  [
    {
      ...CSLab.getTopicIndexEntry('string'),
      memoryModel: '串是一段带顺序的字符序列。定长字符数组预留固定容量，C 风格字符串靠首个 `\\0` 标明结束。变长存储显式记录长度，按需分配并可为后续增长预留容量。实验按 Unicode 码点建立槽位，用连续数组示意两种布局。',
      complexity: {
        access: { text: '数组索引 O(1)', level: 'good' },
        search: { text: '朴素匹配 O(nm)', level: 'warn' },
        insert: { text: '复制拼接 O(n + m)', level: 'ok' },
        delete: { text: '删除中段 O(n)', level: 'ok' },
        space: { text: 'O(容量)', level: 'ok' },
        note: 'n 为主串长度，m 为模式串长度。复制 k 个字符的子串需要 O(k) 时间与空间。'
      },
      cpp: {
        header: '#include <string>',
        container: 'std::string',
        apis: [
          ['s.size()', '查询存储的字节数', 'O(1)'],
          ['s.at(i)', '带边界检查地访问一个 char', 'O(1)'],
          ['s.substr(pos, count)', '自 pos 复制至多 count 个字节', 'O(复制长度)'],
          ['s + suffix', '构造拼接结果', 'O(n + m)'],
          ['s.find(pattern)', '返回首个匹配位置或 npos', '取决于实现']
        ],
        builtinCode:
`#include <cassert>
#include <string>

int main() {
    const std::string text = "ABABAC";
    // substr 的第二个参数是长度。
    assert(text.substr(2, 4) == "ABAC");
    assert(text + "!" == "ABABAC!");
    assert(text.find("ABAC") == 2);
    return 0;
}`,
        customCode:
`#include <cassert>
#include <cstddef>

int naive_find(const char* text, int n, const char* pattern, int m) {
    // 失配时把起点右移一格，模式下标重新从 0 开始。
    for (int start = 0; start <= n - m; ++start) {
        int j = 0;
        while (j < m && text[start + j] == pattern[j]) ++j;
        if (j == m) return start;
    }
    return -1;
}

int main() {
    const char fixed[16] = "ABABAC";
    const char pattern[] = "ABAC";
    char slice[5]{};
    for (std::size_t i = 0; i < 4; ++i) slice[i] = fixed[i + 2];
    assert(slice[0] == 'A' && slice[3] == 'C' && slice[4] == '\\0');
    assert(naive_find(fixed, 6, pattern, 4) == 2);
    assert(naive_find(fixed, 6, "ACX", 3) == -1);
    return 0;
}`,
        tips: ['std::string 的 char 下标按字节计。UTF-8 中文或表情通常占多个字节。', 'substr 的 pos 大于 size() 会抛出异常，count 超过剩余字节数会截至末尾。']
      },
      python: {
        header: '内置类型，无需 import',
        container: 'str',
        apis: [
          ['len(s)', '查询 Unicode 码点数', 'O(1)'],
          ['s[start:end]', '取左闭右开区间', 'O(复制长度)'],
          ['s + suffix', '构造拼接结果', 'O(n + m)'],
          ['s.find(pattern)', '返回首个匹配位置或 -1', '取决于实现']
        ],
        builtinCode:
`if __name__ == "__main__":
    text = "ABABAC"
    # 切片第二个参数是排除的结束下标。
    assert text[2:6] == "ABAC"
    assert text + "!" == "ABABAC!"
    assert text.find("ABAC") == 2`,
        customCode:
`def naive_find(text: str, pattern: str) -> int:
    n, m = len(text), len(pattern)
    for start in range(n - m + 1):
        j = 0
        while j < m and text[start + j] == pattern[j]:
            j += 1
        if j == m:
            return start
    return -1

if __name__ == "__main__":
    text = "ABABAC"
    # 字符数组按索引逐项复制，再合并为结果。
    part = [text[i] for i in range(2, 6)]
    assert "".join(part) == "ABAC"
    assert naive_find(text, "ABAC") == 2
    assert naive_find(text, "ACX") == -1`,
        tips: ['str 不可变。频繁拼接多段文本时可先收集片段，最后一次 join。', '原生切片会归一化负下标并截断超出范围的边界，实验使用显式边界检查。']
      },
      scenarios: [
        { title: '截取协议字段', tag: '网络通信', why: '固定偏移与已知长度可以直接定位字段。', example: '从文本消息头中读取固定宽度的版本号。' },
        { title: '组合文本片段', tag: '工程开发', why: '按顺序拼接前缀、内容与分隔符，保留各片段原有字符。', example: '生成带项目名、日期与扩展名的日志文件名。' },
        { title: '查找关键词', tag: '文本处理', why: '短模式可逐一尝试每个对齐起点，直接得到第一次出现的位置。', example: '在一行日志中定位 ERROR 的起始下标。' }
      ],
      keyTakeaway: '串的逻辑下标定位字符，实际存储的下标单位、长度信息与终止符由表示方式决定。',
      pitfalls: ['substr 的第二个参数是长度，slice 的第二个参数是排除的结束下标。', 'C 风格数组需给终止符留一个槽位，且内部的 NUL 会提前结束。', '码点、UTF-8 字节与用户看见的字形可能对应不同长度。']
    },
    {
      ...CSLab.getTopicIndexEntry('hash-table'),
      id: 'hash-table',
      code: 'T08',
      domainId: 'basic-ds',
      kind: 'ds',
      codePolicy: 'stdlib',
      bundleId: 'basic-ds-str-hash',
      memoryModel: '除留余数法将整数键映射到桶下标，多项式滚动哈希逐个处理字符串码点。链地址法把冲突键挂在同一个桶下，开放寻址法沿线性或二次探测序列寻找槽位。负载因子 α = size / cap 过高时，扩容须用新容量重新安置所有键。',
      complexity: {
        access: { text: '无位置索引', level: 'ok' },
        search: { text: '均 O(1) / 坏 O(n)', level: 'good' },
        insert: { text: '均摊 O(1) / 坏 O(n)', level: 'good' },
        delete: { text: '均 O(1) / 坏 O(n)', level: 'good' },
        space: { text: 'O(n + cap)', level: 'ok' },
        note: '表操作复杂度假定哈希分布均匀、负载受控，忽略计算哈希的成本。长度为 k 的键需 O(k) 计算滚动哈希，一次扩容须迁移所有存活键。'
      },
      cpp: {
        header: '#include <unordered_map> / <unordered_set>',
        container: 'std::unordered_map<K, V>',
        apis: [
          ['mp[k] = v', '插入或更新键值对（注意：读取不存在的键会自动插入默认值！）', '均摊 O(1)'],
          ['mp.insert({k, v})', '仅在键不存在时插入', '均摊 O(1)'],
          ['mp.find(k) / mp.count(k)', '查找键是否存在，不触发默认插入', '均摊 O(1)'],
          ['mp.erase(k)', '按键删除键值对', '均摊 O(1)'],
          ['mp.reserve(n)', '预设桶数量避免中途 Rehash', 'O(n)']
        ],
        builtinCode:
`#include <cassert>
#include <iostream>
#include <string>
#include <unordered_map>

int main() {
    std::unordered_map<std::string, int> scores;
    scores["Alice"] = 95;
    scores["Bob"] = 88;
    scores.emplace("Carol", 92);

    // 推荐用 find() 或 C++20 contains() 判断存在性
    if (auto it = scores.find("Bob"); it != scores.end()) {
        std::cout << "Bob 分数: " << it->second << "\\n";
    }
    scores.erase("Alice");
    std::cout << "当前人数: " << scores.size() << ", 负载因子: " << scores.load_factor() << "\\n";
    assert(scores.at("Bob") == 88 && scores.at("Carol") == 92);
    assert(scores.count("Alice") == 0 && scores.size() == 2);
    return 0;
}`,
        tips: [
          '极易踩坑：用 if (mp["ghost"] == 0) 查不存在的键时，operator[] 会静默创建一个键为 "ghost"、值为 0 的新条目！查找请务必用 mp.find(k) != mp.end()。',
          '若需要按键大小顺序遍历，应改用红黑树实现的 std::map（O(log n)）；若只需高速查找无需有序，用 unordered_map。',
          '标准库只给内置基础类型和 std::string 提供了默认 std::hash，用自定义结构体或 std::pair 做 Key 时需要自己写哈希仿函数。'
        ],
        customCode:
`#include <cassert>
#include <list>
#include <string>
#include <utility>
#include <vector>

class SimpleHashMap {
    std::vector<std::list<std::pair<std::string, int>>> buckets_;
    int count_ = 0;

    int hashIdx(const std::string& key) const {
        unsigned long h = 0;
        for (unsigned char c : key) h = h * 131 + c;
        return static_cast<int>(h % buckets_.size());
    }

public:
    explicit SimpleHashMap(int cap = 7) : buckets_(cap) {}

    void put(const std::string& key, int val) {
        int idx = hashIdx(key);
        for (auto& kv : buckets_[idx]) {
            if (kv.first == key) { kv.second = val; return; }
        }
        buckets_[idx].push_back({key, val});
        ++count_;
    }

    bool get(const std::string& key, int& out) const {
        int idx = hashIdx(key);
        for (const auto& kv : buckets_[idx]) {
            if (kv.first == key) { out = kv.second; return true; }
        }
        return false;
    }
};

int main() {
    SimpleHashMap scores(1);  // 所有键落入同一个桶，检验拉链法处理冲突。
    scores.put("Alice", 95);
    scores.put("Bob", 88);
    scores.put("Alice", 98);

    int alice = 0, bob = 0, unused = 0;
    const bool foundAlice = scores.get("Alice", alice);
    const bool foundBob = scores.get("Bob", bob);
    const bool foundMissing = scores.get("Carol", unused);
    assert(foundAlice && alice == 98);
    assert(foundBob && bob == 88);
    assert(!foundMissing);
    return 0;
}`
      },
      python: {
        header: '内置类型 dict / set（无需 import）',
        container: 'dict / set',
        apis: [
          ['d[k] = v', '写入或更新键值对', '均摊 O(1)'],
          ['d.get(k, default)', '安全取值（键不存在返回默认值而非报错）', '均摊 O(1)'],
          ['k in d', '判断键是否存在', '均摊 O(1)'],
          ['d.pop(k, None)', '删除并返回值', '均摊 O(1)'],
          ['collections.Counter', '基于 dict 封装的频次统计神器', 'O(n) 建表']
        ],
        builtinCode:
`# Python 内置 dict 采用优化后的“开放定址法”且从 3.7+ 起保持插入顺序
scores = {"Alice": 95, "Bob": 88}
scores["Carol"] = 92

print("Bob:", scores.get("Bob"))
print("David(安全缺省):", scores.get("David", 0))

if "Alice" in scores:
    scores.pop("Alice")

# 频次统计常用写法
words = ["apple", "banana", "apple", "orange"]
freq = {}
for w in words:
    freq[w] = freq.get(w, 0) + 1
print("词频:", freq)

assert scores == {"Bob": 88, "Carol": 92}
assert freq == {"apple": 2, "banana": 1, "orange": 1}`,
        tips: [
          '只有“可哈希（不可变）”对象才能做 dict 的键或 set 的元素：int, str, tuple 可以；list, dict, set 本身可变，不能做 Key（会报 TypeError: unhashable type）。',
          '遍历 dict 时不要直接对同一个 dict 执行添加或删除键操作，否则会触发 RuntimeError: dictionary changed size during iteration。'
        ],
        customCode:
`class ChainingHashTable:
    def __init__(self, cap: int = 7) -> None:
        self.cap = cap
        self.buckets = [[] for _ in range(cap)]
        self.size = 0

    def _index(self, key: str) -> int:
        # 教学用简单确定性哈希：字符 ASCII 累加取模
        return sum(ord(ch) for ch in str(key)) % self.cap

    def put(self, key: str, val: int) -> None:
        idx = self._index(key)
        for pair in self.buckets[idx]:
            if pair[0] == key:
                pair[1] = val
                return
        self.buckets[idx].append([key, val])
        self.size += 1

    def get(self, key: str):
        idx = self._index(key)
        for k, v in self.buckets[idx]:
            if k == key:
                return v
        return None

if __name__ == "__main__":
    scores = ChainingHashTable(1)  # 让两个键发生冲突，检验桶内查找。
    scores.put("Alice", 95)
    scores.put("Bob", 88)
    scores.put("Alice", 98)

    assert scores.get("Alice") == 98 and scores.get("Bob") == 88
    assert scores.get("Carol") is None
    assert scores.size == 2`
      },
      scenarios: [
        { title: '两数之和与海量数据去重/判重', tag: '高频算法', why: '把“在数组里遍历找配对”从 O(n) 降维成哈希表 O(1) 查询。', example: 'LeetCode 两数之和、爬虫 URL 去重布隆/哈希集合。' },
        { title: '内存键值缓存与 Session 会话存储', tag: '后端系统', why: '根据 SessionID / UserID 毫秒级换取用户信息。', example: 'Redis KV 存储、Memcached、接口防刷计数器。' },
        { title: '编译器符号表与对象属性字典', tag: '编程语言', why: '变量名、函数名需要快速映射到作用域地址。', example: 'Python 对象的 __dict__、JS 引擎属性映射表。' },
        { title: '词频统计与分组聚合（Group By）', tag: '数据处理', why: '按键归类累加或分组收集列表只需单趟线性扫描。', example: '日志状态码分布统计、倒排索引词项表。' }
      ],
      keyTakeaway: '哈希函数给出起始桶，链地址法沿链找键，开放寻址法按探测序列找槽。',
      pitfalls: [
        '在哈希表元素充当 Key 期间修改其内部参与哈希计算的字段，会导致原键无法找回。',
        '哈希表默认不按键大小排序。C++ unordered_map 也不保证插入顺序。',
        '开放寻址删除后应保留墓碑。直接清空槽位会截断后续键的查找路径。',
        '二次探测可能提前耗尽可达槽位。使用质数容量并在负载超过一半前扩容可避免此问题。'
      ]
    }
  ].forEach(function (topic) {
    CSLab.registerTopic(topic);
  });

  function makeStepBar(logEl, text, complexity, tone) {
    if (!logEl) return;
    logEl.className = 'viz-step-log' + (tone ? ' ' + tone : '');
    var compHtml = complexity ? '<span class="comp-badge comp-ok">' + CSLab.escapeHtml(complexity) + '</span>' : '';
    logEl.innerHTML = '<span>' + CSLab.escapeHtml(text) + '</span>' + compHtml;
  }

  CSLab.registerVisualizer('string', function (host, helpers) {
    const capacity = 16;
    const initial = 'ABABAC';
    let state = { value: initial, pattern: null, offset: 0, compared: -1, mark: '', message: '选择操作以观察逻辑下标和物理槽位。' };

    host.innerHTML = `
      <div class="viz-toolbar">
        <label>主串 <input class="input-sm" id="strText" value="ABABAC" size="16"></label>
        <button class="btn btn-sm" type="button" id="strLoad">载入主串</button>
        <label>起点 <input class="input-sm" id="strStart" type="number" value="2" style="width:4.5rem"></label>
        <label>长度 / 结束下标 <input class="input-sm" id="strBound" type="number" value="4" style="width:4.5rem"></label>
        <button class="btn btn-sm" type="button" id="strSubstr">substr</button>
        <button class="btn btn-sm" type="button" id="strSlice">slice</button>
      </div>
      <div class="viz-toolbar">
        <label>后缀 <input class="input-sm" id="strSuffix" value="!" size="8"></label>
        <button class="btn btn-sm" type="button" id="strConcat">拼接</button>
        <label>模式串 <input class="input-sm" id="strPattern" value="ABAC" size="8"></label>
        <button class="btn btn-primary btn-sm" type="button" id="strMatch">朴素匹配</button>
      </div>
      <div class="viz-stage">
        <div class="viz-subpanel-title">逻辑视图 <output id="strValue"></output></div>
        <div id="strLogical"></div>
        <div id="strAlignment" hidden>
          <div class="viz-subpanel-title">模式串对齐（与主串共用列）</div>
          <div id="strAlignedPattern"></div>
        </div>
        <div class="viz-subpanel-title">定长数组（16 槽，末尾保留 \\0）</div>
        <div id="strFixed"></div>
        <div class="viz-subpanel-title">变长数组 <output id="strLength"></output></div>
        <div id="strVariable"></div>
      </div>
      <div class="viz-step-log" id="strLog" role="status"></div>`;

    const at = (id) => host.querySelector('#str' + id);
    const view = (id, label) => helpers.primitives.createArrayBarView(at(id), { label: label });
    const logical = view('Logical', '逻辑字符下标');
    const pattern = view('AlignedPattern', '模式串对齐');
    const fixed = view('Fixed', '定长字符数组');
    const variable = view('Variable', '变长字符数组');

    function showChar(char) {
      return char === ' ' ? '␠' : char;
    }

    function render() {
      const chars = Array.from(state.value);
      const items = chars.map((char, index) => ({
        value: showChar(char),
        state: index === state.offset + state.compared && state.compared >= 0 ? state.mark : 'default'
      }));
      at('Value').textContent = state.value === '' ? '空串' : '「' + state.value + '」';
      at('Length').textContent = 'length = ' + chars.length + '，分配 ' + chars.length + ' 个字符槽';
      logical.render({ items: items });
      variable.render({ items: items });
      const tail = Array.from({ length: capacity - items.length - 1 }, () => ({ value: '空', state: 'muted' }));
      fixed.render({ items: items.concat({ value: '\\0' }, tail) });
      at('Alignment').hidden = state.pattern === null;
      if (state.pattern !== null) {
        const padding = Array.from({ length: state.offset }, (_, index) => ({ value: '·', indexLabel: '—', state: 'muted' }));
        const aligned = Array.from(state.pattern, (char, index) => ({
          value: showChar(char), indexLabel: index, state: index === state.compared ? state.mark : 'default'
        }));
        const endPadding = Array.from({ length: Math.max(0, chars.length - padding.length - aligned.length) },
          () => ({ value: '·', indexLabel: '—', state: 'muted' }));
        pattern.render({ items: padding.concat(aligned, endPadding) });
      }
      makeStepBar(at('Log'), state.message, state.complexity, state.tone);
    }

    const runner = helpers.createRunner({
      capture: () => state,
      restore: (frame) => { state = frame; render(); }
    });

    function report(message, complexity, tone) {
      Object.assign(state, { message: message, complexity: complexity, tone: tone });
      render();
    }

    function validate(text) {
      return Array.from(text).length < capacity && !text.includes('\0');
    }

    function setValue(value, message, complexity) {
      runner.recordInstant(function () {
        state = { value: value, pattern: null, offset: 0, compared: -1 };
        report(message, complexity, 'success');
      });
    }

    function readText() {
      const value = at('Text').value;
      if (!validate(value)) {
        report('主串最多 15 个码点，且不可包含 NUL。', '输入校验', 'danger');
        return null;
      }
      return value;
    }

    at('Load').onclick = function () {
      runner.start();
      const text = readText();
      if (text !== null) setValue(text, '已载入主串。后续操作使用当前逻辑视图中的值。', 'O(n)');
    };

    function cut(byLength) {
      runner.start();
      const start = at('Start').valueAsNumber;
      const bound = at('Bound').valueAsNumber;
      const end = byLength ? start + bound : bound;
      const chars = Array.from(state.value);
      if (!Number.isInteger(start) || !Number.isInteger(bound) || start < 0 || end < start || end > chars.length) {
        report('范围越界。需要 0 ≤ 起点 ≤ 结束下标 ≤ ' + chars.length + '。', '输入校验', 'danger');
        return;
      }
      setValue(chars.slice(start, end).join(''),
        (byLength ? 'substr' : 'slice') + ' 截取 [' + start + ', ' + end + ') 已更新当前串。', 'O(k)');
    }

    at('Substr').onclick = () => cut(true);
    at('Slice').onclick = () => cut(false);
    at('Concat').onclick = function () {
      runner.start();
      const joined = state.value + at('Suffix').value;
      if (!validate(joined)) {
        report('拼接结果最多 15 个码点，且不可包含 NUL。', '容量越界', 'danger');
        return;
      }
      setValue(joined, '已将后缀拼接到当前串。', 'O(n + m)');
    };

    at('Match').onclick = function () {
      runner.start();
      const query = at('Pattern').value;
      if (!validate(query)) {
        report('模式串最多 15 个码点，且不可包含 NUL。', '输入校验', 'danger');
        return;
      }
      const text = Array.from(state.value);
      const needle = Array.from(query);
      runner.run(async function (token) {
        Object.assign(state, { pattern: query, offset: 0, compared: -1, mark: '' });
        if (!needle.length) {
          report('空模式串匹配于下标 0。', 'O(1)', 'success');
          return;
        }
        const lastStart = text.length - needle.length;
        for (let start = 0; start <= lastStart; start++) {
          state.offset = start;
          let j = 0;
          while (j < needle.length) {
            const equal = text[start + j] === needle[j];
            Object.assign(state, { compared: j, mark: equal ? 'found' : 'danger' });
            report('比较主串[' + (start + j) + '] 与模式串[' + j + ']，' + (equal ? '相同' : '失配') + '。', '逐字符比较');
            if (!(await runner.sleep(260, token))) return;
            if (!equal) break;
            j++;
          }
          if (j === needle.length) {
            report('首次匹配于下标 ' + start + '。', '匹配成功', 'success');
            return;
          }
          if (start < lastStart) {
            Object.assign(state, { offset: start + 1, compared: -1 });
            report('回溯：主串从新起点 ' + (start + 1) + ' 重试，模式下标回到 0。', '重新对齐');
            if (!(await runner.sleep(260, token))) return;
          }
        }
        report(needle.length > text.length ? '模式串长于主串，无可对齐的位置。' : '已尝试所有起点，未找到模式串。', '未匹配', 'warn');
      });
    };

    render();
    return {
      destroy: function () {
        runner.destroy();
        [logical, pattern, fixed, variable].forEach((item) => item.destroy());
        host.replaceChildren();
      }
    };
  });

  CSLab.registerVisualizer('hash-table', function (host, helpers) {
    const capacities = [7, 17, 37];
    const deleted = 'deleted';
    const esc = helpers.escapeHtml;
    const initialMode = helpers.initialSubmode || 'chaining';
    let state = {
      cap: capacities[0], mode: initialMode, hash: 'mod', probe: 'linear',
      auto: true, table: [], active: null, formula: '', message: '插入 8 或运行冲突演示，观察与键 1 的冲突。'
    };

    host.innerHTML = `
      <div class="viz-toolbar">
        <label>冲突策略 <select id="htMode" class="input-sm">
          <option value="chaining">链地址法</option><option value="open-addressing">开放寻址法</option>
        </select></label>
        <label id="htProbeLabel" hidden>探测序列 <select id="htProbe" class="input-sm">
          <option value="linear">线性 h + i</option><option value="quadratic">二次 h + i²</option>
        </select></label>
        <label>哈希函数 <select id="htHash" class="input-sm">
          <option value="mod">除留余数法</option><option value="poly">多项式滚动哈希</option>
        </select></label>
        <label><input id="htAuto" type="checkbox" checked> 自动扩容</label>
        <button id="htGrow" class="btn btn-sm" type="button">再哈希扩容</button>
      </div>
      <div class="viz-toolbar">
        <label>键 <input id="htKey" class="input-sm" value="8" size="12"></label>
        <label>值 <input id="htVal" class="input-sm" type="number" value="66" style="width:5rem"></label>
        <button id="htPutBtn" class="btn btn-primary btn-sm" type="button">插入 put</button>
        <button id="htGetBtn" class="btn btn-sm" type="button">查找 get</button>
        <button id="htDelBtn" class="btn btn-danger btn-sm" type="button">删除 delete</button>
        <button id="htCollideBtn" class="btn btn-accent btn-sm" type="button">一键制造哈希冲突</button>
        <button id="htResetBtn" class="btn btn-sm" type="button">重置</button>
      </div>
      <div class="viz-stage">
        <div class="viz-subpanel-title">逻辑键值对 <output id="htLoad"></output></div>
        <div id="htEntries" class="seq-strip"></div>
        <div class="viz-subpanel-title" id="htStorageTitle"></div>
        <div id="htFormula" class="seq-strip"></div>
        <div id="htTable" class="viz-matrix"></div>
      </div>
      <div class="viz-step-log" id="htLog" role="status"></div>`;

    const at = (id) => host.querySelector('#ht' + id);
    const isIntegerKey = (key) => /^(0|-?[1-9]\d*)$/.test(key) && Number.isSafeInteger(Number(key));
    const isEntry = (slot) => slot !== null && slot !== deleted;

    function hashInfo(key, config) {
      const cap = config.cap;
      if (config.hash === 'mod') {
        const raw = Number(key) % cap;
        const index = (raw + cap) % cap;
        return { index: index, formula: key + ' % ' + cap + ' = ' + raw + (raw !== index ? '，归一化为 ' + index : '') };
      }
      const trace = [0];
      for (const char of key) trace.push((trace[trace.length - 1] * 31 + char.codePointAt(0)) % cap);
      return {
        index: trace[trace.length - 1],
        formula: 'h ← (31h + Unicode 码点) % ' + cap + '，' + JSON.stringify(key) + ' 的余数序列：' + trace.join(' → ')
      };
    }

    function locate(key, config) {
      const info = hashInfo(key, config);
      const home = info.index;
      const steps = [];
      if (config.mode === 'chaining') {
        const chain = config.table[home];
        const found = chain.findIndex((entry, index) => {
          steps.push({ slot: home, item: index, text: '桶 [' + home + '] 比较键 ' + entry.key });
          return entry.key === key;
        });
        return { ...info, steps: steps, found: found, slot: home };
      }

      let reusable = -1;
      const seen = new Set();
      for (let i = 0; i < config.cap; i++) {
        const delta = config.probe === 'quadratic' ? i * i : i;
        const slot = (home + delta) % config.cap;
        if (seen.has(slot)) continue;
        seen.add(slot);
        const entry = config.table[slot];
        steps.push({
          slot: slot,
          text: '(' + home + ' + ' + (config.probe === 'quadratic' ? i + '²' : i) + ') % ' + config.cap + ' = ' + slot +
            (entry === null ? '，空槽' : entry === deleted ? '，墓碑，继续探测' : '，比较键 ' + entry.key)
        });
        if (entry === null) return { ...info, steps: steps, found: -1, slot: reusable < 0 ? slot : reusable };
        if (entry === deleted && reusable < 0) reusable = slot;
        if (isEntry(entry) && entry.key === key) return { ...info, steps: steps, found: slot, slot: slot };
      }
      return { ...info, steps: steps, found: -1, slot: reusable };
    }

    function entries() {
      return state.mode === 'chaining' ? state.table.flat() : state.table.filter(isEntry);
    }

    function place(entry, config, position) {
      if (config.mode === 'chaining') config.table[position.slot].push(entry);
      else config.table[position.slot] = entry;
    }

    function build(config, pairs) {
      const next = { ...config, table: Array.from({ length: config.cap }, () => config.mode === 'chaining' ? [] : null) };
      for (const pair of pairs) {
        const position = locate(pair.key, next);
        if (position.slot < 0) return null;
        place(pair, next, position);
      }
      return next;
    }

    function threshold(config) {
      return config.mode === 'open-addressing' && config.probe === 'quadratic' ? 0.5 : 0.75;
    }

    function rebuild(config, pairs, grow) {
      const first = capacities.indexOf(config.cap) + (grow ? 1 : 0);
      for (const cap of capacities.slice(first)) {
        const rebuilt = build({ ...config, cap: cap }, pairs);
        if (rebuilt) return rebuilt;
        if (!config.auto) break;
      }
      return null;
    }

    function render() {
      const pairs = entries();
      at('Mode').value = state.mode;
      at('Probe').value = state.probe;
      at('ProbeLabel').hidden = state.mode !== 'open-addressing';
      at('Hash').value = state.hash;
      at('Auto').checked = state.auto;
      at('Load').textContent = 'α = size / cap = ' + pairs.length + ' / ' + state.cap + ' = ' +
        (pairs.length / state.cap).toFixed(2) + ' · 自动扩容阈值 ' + threshold(state);
      const pairText = (entry) => esc(entry.key) + ' : ' + esc(entry.value);
      at('Entries').innerHTML = pairs.map((entry) => '<span class="seq-chip">' + pairText(entry) + '</span>').join(' ') || '空表';
      const chainMode = state.mode === 'chaining';
      at('StorageTitle').textContent = chainMode ? '桶数组与链表' : '槽位数组（墓碑保留探测路径）';
      at('Formula').textContent = state.formula || (state.hash === 'mod' ? 'index = key % cap（负余数归一化到桶下标）' : 'h₀ = 0，h ← (31h + Unicode 码点) % cap');
      const rows = state.table.map((slot, index) => {
        const active = state.active?.slot === index;
        let content;
        if (chainMode) {
          content = slot.map((entry, item) => '<span class="seq-chip"' +
            (active && state.active.item === item ? ' style="color:var(--viz-active);outline:1px solid var(--viz-active)"' : '') +
            '>' + pairText(entry) + '</span>').join(' → ') || '空';
        } else {
          content = slot === deleted ? '墓碑' : slot === null ? '空' : pairText(slot);
        }
        return '<tr><th scope="row">[' + esc(index) + ']</th><td data-state="' + (active ? 'active' : 'default') + '">' + content + '</td></tr>';
      }).join('');
      at('Table').innerHTML = '<table aria-label="哈希表物理存储"><thead><tr><th scope="col">下标</th><th scope="col">内容</th></tr></thead><tbody>' + rows + '</tbody></table>';
      makeStepBar(at('Log'), state.message, state.complexity, state.tone);
    }

    const runner = helpers.createRunner({
      capture: () => state,
      restore: (frame) => {
        const modeChanged = state.mode !== frame.mode;
        state = frame;
        if (modeChanged) helpers.onSubmodeChange(state.mode);
        render();
      }
    });

    function report(message, complexity, tone) {
      Object.assign(state, { message: message, complexity: complexity, tone: tone });
      render();
    }

    function reportRebuild(next, reason) {
      const before = state.cap;
      state = { ...next, active: null, formula: '' };
      report(reason + '：容量 ' + before + ' → ' + state.cap + '，已按当前规则重新安置全部键。', '再哈希', 'success');
    }

    function changeConfig(patch) {
      runner.start();
      const config = { ...state, ...patch };
      const pairs = entries();
      if (config.hash === 'mod' && pairs.some((pair) => !isIntegerKey(pair.key))) {
        report('除留余数法需要规范整数键。请先删除非整数键，或重置为整数样例。', '输入校验', 'danger');
        return;
      }
      const next = rebuild(config, pairs, false);
      if (!next) {
        report('新策略的探测序列容纳不下当前键。请先扩容或删除部分键。', '容量校验', 'danger');
        return;
      }
      runner.recordInstant(() => {
        if (next.mode !== state.mode) helpers.onSubmodeChange(next.mode);
        reportRebuild(next, '切换策略');
      });
    }

    function reset() {
      const sample = [{ key: '1', value: 100 }, { key: '4', value: 85 }, { key: '6', value: 92 }];
      state = build({ ...state, cap: capacities[0], active: null, formula: '' }, sample);
      report('已载入整数样例。插入 8 可演示与键 1 的哈希冲突。', '就绪');
    }

    async function operate(action, key, value, token) {
      const position = locate(key, state);
      state.formula = position.formula + ' → 起始下标 [' + position.index + ']';
      state.active = { slot: position.index };
      report('计算键 ' + key + ' 的起始下标。', '哈希映射');
      if (!(await runner.sleep(220, token))) return false;

      for (const step of position.steps) {
        state.active = step;
        report(step.text + '。', state.mode === 'chaining' ? '沿链比较' : '开放寻址');
        if (!(await runner.sleep(220, token))) return false;
      }

      const exists = position.found >= 0;
      const chainMode = state.mode === 'chaining';
      if (action === 'put') {
        if (exists) {
          report('重复键 ' + key + '，已保留原值。', '重复键', 'danger');
          return false;
        }
        const pairs = entries();
        const pair = { key: key, value: value };
        const full = position.slot < 0;
        if (state.auto && (full || (pairs.length + 1) / state.cap > threshold(state))) {
          const next = rebuild(state, pairs.concat(pair), true);
          if (next) {
            reportRebuild(next, '自动扩容，已插入键 ' + key);
            return true;
          }
        }
        if (full) {
          report(pairs.length === state.cap ? '表已满，无法插入。' : '二次探测可达槽已满，仍有不可达空槽。', '请扩容或删除键', 'danger');
          return false;
        }
        const home = state.table[position.index];
        const collision = chainMode ? home.length > 0 : isEntry(home);
        place(pair, state, position);
        state.active = { slot: position.slot, item: chainMode ? state.table[position.slot].length - 1 : undefined };
        report((collision ? '发生哈希冲突，' : '') + '已插入键 ' + key + ' 至下标 [' + position.slot + ']。', '插入完成', 'success');
        return true;
      }

      if (!exists) {
        report('未找到键 ' + key + '。', action === 'delete' ? '删除失败' : '查找结束', 'warn');
        return false;
      }
      const entry = chainMode ? state.table[position.slot][position.found] : state.table[position.slot];
      if (action === 'delete') {
        if (chainMode) state.table[position.slot].splice(position.found, 1);
        else state.table[position.slot] = deleted;
        report('已删除键 ' + key + (chainMode ? '，已从桶链移除。' : '，原槽标记为墓碑。'), '删除完成', 'success');
      } else {
        report('命中键 ' + key + '，值为 ' + entry.value + '。', '查找成功', 'success');
      }
      return true;
    }

    function runOperation(action) {
      runner.start();
      const key = at('Key').value.trim();
      const val = at('Val').valueAsNumber;
      if (!key || Array.from(key).length > 12 || (state.hash === 'mod' && !isIntegerKey(key))) {
        report(state.hash === 'mod' ? '请输入最多 12 个字符的规范整数键（例如 -8、0、8）。' :
          '请输入 1 至 12 个字符的键。', '非法键', 'danger');
        return;
      }
      if (action === 'put' && !Number.isSafeInteger(val)) {
        report('值必须是安全整数。', '非法值', 'danger');
        return;
      }
      runner.run((token) => operate(action, key, val, token));
    }

    at('Mode').onchange = (event) => changeConfig({ mode: event.target.value });
    at('Probe').onchange = (event) => changeConfig({ probe: event.target.value });
    at('Hash').onchange = (event) => changeConfig({ hash: event.target.value });
    at('Auto').onchange = (event) => {
      const enabled = event.target.checked;
      runner.recordInstant(() => {
        state.auto = enabled;
        report(enabled ? '已启用自动扩容。' : '已关闭自动扩容，可继续插入以观察满表边界。', '扩容设置');
      });
    };
    at('Grow').onclick = function () {
      runner.start();
      const next = rebuild(state, entries(), true);
      if (next) runner.recordInstant(() => reportRebuild(next, '手动扩容'));
      else report('已到达演示容量上限 ' + state.cap + '。', '容量上限', 'warn');
    };
    at('PutBtn').onclick = () => runOperation('put');
    at('GetBtn').onclick = () => runOperation('get');
    at('DelBtn').onclick = () => runOperation('delete');
    at('ResetBtn').onclick = () => runner.recordInstant(reset);
    at('CollideBtn').onclick = function () {
      runner.run(async function (token) {
        // 每次重算碰撞目标，使自动扩容后仍可演示当前容量上的冲突。
        for (let round = 0; round < 3; round++) {
          const anchor = entries()[0]?.key;
          if (anchor === undefined && !(await operate('put', '1', 100, token))) return;
          if (!runner.isAlive(token)) return;
          const home = hashInfo(anchor ?? '1', state).index;
          const existing = new Set(entries().map((entry) => entry.key));
          let candidate;
          for (let i = 0; i < 4096; i++) {
            const key = state.hash === 'mod' ? String(home + i * state.cap) : 'key' + i;
            if (!existing.has(key) && hashInfo(key, state).index === home) { candidate = key; break; }
          }
          if (candidate === undefined) {
            report('未在演示范围内找到新的冲突键。', '键搜索上限', 'warn');
            return;
          }
          if (!(await operate('put', candidate, 101 + round, token))) return;
          if (!(await runner.sleep(260, token))) return;
        }
      });
    };

    reset();
    return { destroy: function () { runner.destroy(); host.replaceChildren(); } };
  });
})(window);
