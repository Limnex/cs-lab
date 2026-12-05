import { pathToFileURL } from 'node:url';
import { loadSandbox } from './lib/sandbox-loader.mjs';

const checks = {
  meta: { label: '元数据（AC-01 / AC-06）', load: () => import('./check-metadata.mjs') },
  dag: { label: '学习路线（AC-02）', load: () => import('./check-dag.mjs') },
  smoke: { label: '代码 Smoke Test（AC-05）', load: () => import('./check-code-smoke.mjs') },
  frames: { label: '算法帧（AC-04 / AC-09）', load: () => import('./check-frames.mjs') },
};

export function isMain(url) {
  return Boolean(process.argv[1]) && pathToFileURL(process.argv[1]).href === url;
}

function parseArgs(args, singleCheck) {
  const options = { strict: false, topic: undefined, only: Object.keys(checks), concurrency: 4 };
  for (const arg of args) {
    if (arg === '--strict') {
      options.strict = true;
    } else if (arg === '--stage=progressive') {
      continue;
    } else if (arg.startsWith('--topic=') && arg.slice(8).trim()) {
      options.topic = arg.slice(8).trim();
    } else if (arg.startsWith('--only=') && !singleCheck) {
      const names = arg.slice(7).split(',');
      if (!names.every((name) => Object.hasOwn(checks, name))) throw new Error(`无效的检查列表 ${arg}`);
      options.only = Object.keys(checks).filter((name) => names.includes(name));
    } else if (arg.startsWith('--concurrency=')) {
      const value = arg.slice(14);
      const concurrency = Number(value);
      if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(concurrency)) {
        throw new Error('--concurrency 必须为正整数');
      }
      options.concurrency = concurrency;
    } else {
      throw new Error(`无效的参数 ${arg}`);
    }
  }
  if (singleCheck) options.only = [singleCheck];
  return options;
}

export async function runCli(args = process.argv.slice(2), singleCheck) {
  if (args.includes('--help')) {
    const only = singleCheck ? '' : ' [--only=meta,dag,smoke,frames]';
    console.log(`node scripts/${process.argv[1].split(/[\\/]/).pop()} [--stage=progressive | --strict] [--topic=<id>]${only} [--concurrency=<n>]`);
    return;
  }

  try {
    const options = parseArgs(args, singleCheck);
    const data = loadSandbox();
    if (options.topic) {
      const candidates = [...data.topicIndex, ...data.topics];
      const topic = candidates.find((entry) => entry?.id === options.topic)
        ?? candidates.find((entry) => entry?.code === options.topic);
      if (!topic) throw new Error(`未找到专题 ${options.topic}`);
      options.topic = topic.id;
    }

    const stage = data.hasManifest ? 'Bundle 注册表' : 'M0.1 存量结构';
    const target = options.topic ? ` | 专题 ${options.topic}` : '';
    console.log(`CS Lab 离线校验 | ${options.strict ? 'strict' : 'progressive'} | ${stage}${target}`);
    console.log(`已加载 ${data.topics.length} 个专题、${data.loadedBundles.length}/${data.bundles.length} 个 Bundle。`);
    if (data.missingBundles.length) console.log(`尚未落地的 Bundle ${data.missingBundles.join('、')}`);
    for (const error of data.bundleErrors) console.log(`[加载失败] ${error}`);

    let passed = 0;
    for (const name of options.only) {
      const { label, load } = checks[name];
      let result;
      try {
        const { check } = await load();
        result = await check(data, options);
      } catch (error) {
        result = { summary: '检查异常', errors: [error?.message ?? String(error)] };
      }
      const ok = result.errors.length === 0;
      if (ok) passed += 1;
      console.log(`${name.padEnd(6)} ${ok ? 'PASS' : 'FAIL'}  ${label}  ${result.summary}`);
      for (const error of result.errors) console.log(`  - ${error}`);
    }

    const failed = options.only.length - passed;
    const loadFailures = data.bundleErrors.length;
    console.log(`汇总 ${passed} 项通过，${failed} 项失败${loadFailures ? `，${loadFailures} 个 Bundle 加载失败` : ''}。`);
    if (failed || loadFailures) process.exitCode = 1;
  } catch (error) {
    console.error(`FAIL  ${error?.message ?? String(error)}`);
    process.exitCode = 1;
  }
}

if (isMain(import.meta.url)) void runCli();
