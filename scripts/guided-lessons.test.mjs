import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { check } from './check-metadata.mjs';
import { loadSandbox } from './lib/sandbox-loader.mjs';

const strict = { strict: true };

test('共享讲解只加载一次，队列可使用内嵌讲解', () => {
  const data = loadSandbox();
  assert.deepEqual(data.bundleErrors, []);
  assert.deepEqual(check(data, strict).errors, []);
  const path = data.bundles.find(bundle => bundle.topicIds.includes('string')).guidePath;
  assert.equal(data.bundles.find(bundle => bundle.topicIds.includes('graph')).guidePath, path);
  assert.equal(data.loadedScripts.filter(file => file === path).length, 1);
  assert.ok(data.topics.find(topic => topic.id === 'queue').lesson);
});

test('其他包加载了正确的讲解也不能掩盖当前包的路径错配', () => {
  const data = loadSandbox();
  const bundle = data.bundles.find(entry => entry.topicIds.includes('string'));
  bundle.guidePath = data.bundles.find(entry => entry.topicIds.includes('array')).guidePath;
  for (const options of [strict, { topic: 'string' }]) {
    const { errors } = check(data, options);
    assert.ok(errors.some(error => error.startsWith('string ') && error.includes(bundle.guidePath)));
  }
});

test('严格模式会发现漏配共享讲解路径的专题包', () => {
  const data = loadSandbox();
  delete data.bundles.find(bundle => bundle.topicIds.includes('graph')).guidePath;
  const { errors } = check(data, strict);
  assert.ok(errors.some(error => error.startsWith('graph ') && error.includes('guidePath')));
});

test('队列的循环模式缺失 C++ 实现时报告具体模式和语言', () => {
  const data = loadSandbox();
  const queue = data.topics.find(topic => topic.id === 'queue');
  delete queue.submodeDetails.circular.cpp.customCode;
  const { errors } = check(data, strict);
  assert.ok(errors.some(error => error.includes('queue/circular.cpp') && error.includes('customCode')));
});

for (const id of ['stack', 'queue']) {
  test(`${id} 缺失索引声明的链式实现时不能回退到默认代码`, () => {
    const data = loadSandbox();
    const topic = data.topics.find(entry => entry.id === id);
    delete topic.submodeDetails.linked;
    const { errors } = check(data, strict);
    assert.ok(errors.some(error => error.includes(`${id}/linked`)));
  });

  test(`${id} 链式实现不能复用默认模式的 Python 代码`, () => {
    const data = loadSandbox();
    const topic = data.topics.find(entry => entry.id === id);
    topic.submodeDetails.linked.python.customCode = topic.python.customCode;
    const { errors } = check(data, strict);
    assert.ok(errors.some(error => error.includes(id) && error.includes('python') && error.includes('重复')));
  });

  test(`${id} 链式示例关闭断言后仍执行出栈或出队`, () => {
    const topic = loadSandbox().topics.find(entry => entry.id === id);
    execFileSync('python', ['-I', '-X', 'utf8', '-O', '-'], {
      input: topic.submodeDetails.linked.python.customCode, timeout: 3000, windowsHide: true,
    });
  });
}

test('LinkedQueue 可以默认构造，禁止拷贝构造和拷贝赋值', () => {
  const queue = loadSandbox().topics.find(entry => entry.id === 'queue');
  const input = `${queue.submodeDetails.linked.cpp.customCode}
#include <type_traits>
static_assert(std::is_default_constructible_v<LinkedQueue>);
static_assert(!std::is_copy_constructible_v<LinkedQueue>);
static_assert(!std::is_copy_assignable_v<LinkedQueue>);`;
  execFileSync('g++', ['-std=c++17', '-finput-charset=UTF-8', '-fsyntax-only', '-x', 'c++', '-'], {
    input, timeout: 60000, windowsHide: true,
  });
});
