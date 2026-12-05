(function (global) {
  'use strict';

  var CSLab = global.CSLab;
  if (!CSLab) return;

  [
    {
      ...CSLab.getTopicIndexEntry('hash-table'),
      id: 'hash-table',
      code: 'T08',
      domainId: 'basic-ds',
      kind: 'ds',
      codePolicy: 'stdlib',
      bundleId: 'basic-ds-str-hash',
      pendingSubmodes: ['open-addressing'],
      memoryModel: '核心由两部分组成：1) 一段连续的“桶（Bucket）数组”；2) 一个确定性的哈希函数 index = hash(key) % bucketSize。不同的 Key 可能算出相同的桶下标，称为“哈希冲突（Collision）”。最常用的解决方法是“拉链法（Separate Chaining）”——每个桶里挂一条链表存放落到同桶的键值对。当元素总数 / 桶数（负载因子 Load Factor）过高时，触发 Rehash 扩容以维持 O(1) 性能。',
      complexity: {
        access: { text: '无索引', level: 'ok' },
        search: { text: '均 O(1) / 坏 O(n)', level: 'good' },
        insert: { text: '均 O(1) / 坏 O(n)', level: 'good' },
        delete: { text: '均 O(1) / 坏 O(n)', level: 'good' },
        space: { text: 'O(n)', level: 'ok' },
        note: '最坏 O(n) 仅在所有键冲突到同一个桶时发生；工程中负载因子通常控制在 0.75 以下。'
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
      keyTakeaway: '给每个名字算一个“座位号”，拿名字直接去座位找人，实现平均 O(1) 瞬查；撞号就拉链排队。',
      pitfalls: [
        '在哈希表元素充当 Key 期间修改其内部参与哈希计算的字段，导致以后再也找不回这个元素（哈希“失踪”）。',
        '忘记哈希表默认不按 Key 大小排序（C++ unordered_map 连插入顺序也不保证），需要有序输出时不能直接假设遍历有序。'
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

  // ==================== 12. 哈希表 (拉链法) ====================
  CSLab.registerVisualizer('hash-table', function (host, helpers) {
    var BUCKETS = 7;
    var buckets = [];
    var activeBucket = -1;
    var activeKey = '';
    var calcFormula = '哈希公式：将键的每个字符 ASCII 码累加后对桶数 7 取模 → index = sum(ASCII) % 7';
    var logState = { text: '', comp: '', tone: '' };

    function hashInfo(key) {
      var parts = [];
      var sum = 0;
      for (var i = 0; i < key.length; i++) {
        var code = key.charCodeAt(i);
        sum += code;
        parts.push(key[i] + '(' + code + ')');
      }
      var idx = sum % BUCKETS;
      return {
        idx: idx,
        sum: sum,
        formula: 'hash("' + key + '") = ' + parts.join(' + ') + ' = ' + sum + ' → ' + sum + ' % ' + BUCKETS + ' = 桶 [' + idx + ']'
      };
    }

    function putSync(key, val) {
      var info = hashInfo(key);
      var chain = buckets[info.idx];
      for (var i = 0; i < chain.length; i++) {
        if (chain[i].key === key) {
          chain[i].val = val;
          return info;
        }
      }
      chain.push({ key: key, val: val });
      return info;
    }

    function initDefault() {
      buckets = [];
      for (var i = 0; i < BUCKETS; i++) buckets.push([]);
      putSync('cat', 100);
      putSync('dog', 85);
      putSync('tea', 92);
      activeBucket = -1;
      activeKey = '';
      calcFormula = '哈希公式：将键的每个字符 ASCII 码累加后对桶数 7 取模 → index = sum(ASCII) % 7';
    }
    initDefault();

    host.innerHTML = (
      '<div class="viz-toolbar">' +
        '<div class="viz-toolbar-group">' +
          '<input id="htKey" class="input-sm" type="text" value="ab" maxlength="10" style="width:90px;" placeholder="Key" />' +
          '<input id="htVal" class="input-sm" type="number" value="66" style="width:70px;" placeholder="Val" />' +
          '<button id="htPutBtn" class="btn btn-primary btn-sm" type="button">写入 put</button>' +
          '<button id="htGetBtn" class="btn btn-sm" type="button">查找 get</button>' +
          '<button id="htDelBtn" class="btn btn-danger btn-sm" type="button">删除 delete</button>' +
        '</div>' +
        '<div class="viz-divider"></div>' +
        '<div class="viz-toolbar-group">' +
          '<button id="htCollideBtn" class="btn btn-accent btn-sm" type="button">一键制造哈希冲突</button>' +
          '<button id="htResetBtn" class="btn btn-sm" type="button">重置</button>' +
        '</div>' +
      '</div>' +
      '<div class="viz-stage" id="htStage"></div>' +
      '<div class="viz-step-log" id="htLog"></div>'
    );

    var stage = host.querySelector('#htStage');
    var logEl = host.querySelector('#htLog');
    var keyIn = host.querySelector('#htKey');
    var valIn = host.querySelector('#htVal');

    function setLog(text, comp, tone) {
      logState = { text: text || '', comp: comp || '', tone: tone || '' };
      makeStepBar(logEl, logState.text, logState.comp, logState.tone);
    }

    function totalSize() {
      return buckets.reduce(function (acc, c) { return acc + c.length; }, 0);
    }

    function render() {
      var sz = totalSize();
      var lf = (sz / BUCKETS).toFixed(2);
      var metrics = (
        '<div class="viz-metrics">' +
          '<span class="metric-chip">桶数量: <strong>' + BUCKETS + '</strong></span>' +
          '<span class="metric-chip">元素总数: <strong>' + sz + '</strong></span>' +
          '<span class="metric-chip">负载因子 (size / buckets): <strong>' + lf + '</strong>' + (parseFloat(lf) >= 0.75 ? ' (建议扩容!)' : '') + '</span>' +
        '</div>'
      );

      var rows = buckets.map(function (chain, idx) {
        var rowCls = 'hash-row' + (idx === activeBucket ? ' active' : '');
        var entries = chain.length
          ? chain.map(function (kv) {
              var eCls = 'hash-entry' + (idx === activeBucket && kv.key === activeKey ? ' active' : '');
              return '<span class="' + eCls + '">' + CSLab.escapeHtml(kv.key) + ' : ' + CSLab.escapeHtml(kv.val) + '</span>';
            }).join('<span class="ll-arrow">→</span>')
          : '<span style="color:var(--text-muted);font-size:12px;">NULL (空桶)</span>';
        return (
          '<div class="' + rowCls + '">' +
            '<div class="hash-bucket-idx">桶 [' + idx + ']</div>' +
            '<div class="hash-chain">' + entries + '</div>' +
          '</div>'
        );
      }).join('');

      stage.innerHTML = metrics + '<div class="hash-calc-bar">' + CSLab.escapeHtml(calcFormula) + '</div><div class="hash-buckets">' + rows + '</div>';
    }

    var runner = helpers.createRunner({
      capture: function () {
        return {
          buckets: buckets,
          activeBucket: activeBucket,
          activeKey: activeKey,
          calcFormula: calcFormula,
          logState: logState
        };
      },
      restore: function (s) {
        buckets = s.buckets;
        activeBucket = s.activeBucket;
        activeKey = s.activeKey;
        calcFormula = s.calcFormula;
        setLog(s.logState.text, s.logState.comp, s.logState.tone);
        render();
      }
    });

    host.querySelector('#htPutBtn').addEventListener('click', function () {
      var key = keyIn.value.trim();
      var val = parseInt(valIn.value, 10);
      if (!key) { setLog('请输入非空 Key！', '校验', 'danger'); return; }
      if (isNaN(val)) val = 0;

      runner.recordInstant(function () {
        var info = hashInfo(key);
        calcFormula = info.formula;
        var chain = buckets[info.idx];
        var updated = false;
        for (var i = 0; i < chain.length; i++) {
          if (chain[i].key === key) {
            chain[i].val = val;
            updated = true;
            break;
          }
        }
        var collided = !updated && chain.length > 0;
        if (!updated) chain.push({ key: key, val: val });

        activeBucket = info.idx;
        activeKey = key;
        if (updated) {
          setLog('桶 [' + info.idx + '] 中已存在 "' + key + '"，原地覆盖更新值为 ' + val + '。', '更新 O(1)', 'success');
        } else if (collided) {
          setLog('桶 [' + info.idx + '] 已有元素，发生【哈希冲突】！通过拉链法追加到该桶链表尾部。', '冲突处理', 'warn');
        } else {
          setLog('经哈希计算直接落入空桶 [' + info.idx + ']，写入 (' + key + ': ' + val + ')。', '插入 O(1)', 'success');
        }
        render();
      });
    });

    host.querySelector('#htGetBtn').addEventListener('click', function () {
      var key = keyIn.value.trim();
      if (!key) return;
      runner.run(async function (tok) {
        var info = hashInfo(key);
        calcFormula = info.formula;
        activeBucket = info.idx;
        activeKey = '';
        setLog('O(1) 计算落点在桶 [' + info.idx + ']，正在顺着该桶链表比对 Key...', '计算定位');
        render();
        if (!(await runner.sleep(400, tok))) return;

        var chain = buckets[info.idx];
        for (var i = 0; i < chain.length; i++) {
          activeKey = chain[i].key;
          if (chain[i].key === key) {
            setLog('在桶 [' + info.idx + '] 链表第 ' + (i + 1) + ' 项命中 "' + key + '"，值为 ' + chain[i].val + '！', '查找命中', 'success');
            render();
            return;
          }
          setLog('比对链表第 ' + (i + 1) + ' 项 "' + chain[i].key + '" ≠ "' + key + '"，继续沿链查找...', '链上查找');
          render();
          if (!(await runner.sleep(320, tok))) return;
        }
        activeKey = '';
        setLog('桶 [' + info.idx + '] 中未找到 "' + key + '"！', '未找到', 'warn');
        render();
      });
    });

    host.querySelector('#htDelBtn').addEventListener('click', function () {
      var key = keyIn.value.trim();
      if (!key) return;
      runner.recordInstant(function () {
        var info = hashInfo(key);
        calcFormula = info.formula;
        activeBucket = info.idx;
        activeKey = '';
        var chain = buckets[info.idx];
        var idx = chain.findIndex(function (kv) { return kv.key === key; });
        if (idx < 0) {
          setLog('桶 [' + info.idx + '] 中不存在 "' + key + '"，无法删除。', '未找到', 'warn');
        } else {
          chain.splice(idx, 1);
          setLog('已从桶 [' + info.idx + '] 的链表中摘除 "' + key + '"。', '删除 O(1)', 'success');
        }
        render();
      });
    });

    host.querySelector('#htCollideBtn').addEventListener('click', function () {
      runner.run(async function (tok) {
        var pairs = [['ab', 11], ['ba', 22], ['ai', 33]];
        for (var i = 0; i < pairs.length; i++) {
          var info = putSync(pairs[i][0], pairs[i][1]);
          calcFormula = info.formula;
          activeBucket = info.idx;
          activeKey = pairs[i][0];
          setLog('插入 "' + pairs[i][0] + '" → 哈希值均落入桶 [' + info.idx + ']' + (i > 0 ? '，冲突拉链延长！' : ''), '冲突演示 ' + (i + 1) + '/3', i > 0 ? 'warn' : '');
          render();
          if (i < pairs.length - 1) {
            if (!(await runner.sleep(480, tok))) return;
          }
        }
      });
    });

    host.querySelector('#htResetBtn').addEventListener('click', function () {
      runner.start();
      initDefault();
      setLog('已重置哈希表（7 个桶）。', '就绪');
      render();
    });

    setLog('点击【一键制造哈希冲突】，直观观察多个不同 Key 撞进同一个桶时如何用拉链法串联保存！', 'Hash Table');
    render();
    return { destroy: function () { runner.destroy(); } };
  });
})(window);
