import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { codeFieldsFor, codeVariantsFor, languages, nonBlank } from './check-metadata.mjs';
import { isMain, runCli } from './verify-all.mjs';

const runFile = promisify(execFile);
const compileFlags = ['-std=c++17', '-finput-charset=UTF-8', '-Wall', '-Wextra', '-Werror=return-type', '-O1'];
const runTimeout = 3000;
const compileTimeout = 60000;

// 擦掉注释和字面量，保留换行与空格边界，避免把示例文本识别成可执行语句。
const cppNonCode = /\/\*[\s\S]*?\*\/|\/\/[^\r\n]*|R"([^\s()\\]{0,16})\([\s\S]*?\)\1"|"(?:\\[\s\S]|[^"\\\r\n])*"|\b(?:0[xXbB])?[0-9a-fA-F]+(?:'[0-9a-fA-F]+)+|'(?:\\[\s\S]|[^'\\\r\n])*'/g;
const pythonNonCode = /#[^\r\n]*|"""(?:\\[\s\S]|(?!""")[^\\])*"""|'''(?:\\[\s\S]|(?!''')[^\\])*'''|"(?:\\[\s\S]|[^"\\\r\n])*"|'(?:\\[\s\S]|[^'\\\r\n])*'/g;
const cppBlocking = /\bcin\s*>>|\bstd\s*::\s*cin\b|\bscanf\s*\(|\bgetline\s*\(\s*cin\b/;
const pythonBlocking = /\binput\s*\(/;

function staticErrors(code, language) {
  const cpp = language === 'cpp';
  const source = cpp ? code.replace(/\\\r?\n/g, '') : code;
  const statements = source.replace(cpp ? cppNonCode : pythonNonCode, (match) => match.replace(/[^\r\n]/g, ' '));
  const errors = [];
  if ((cpp ? cppBlocking : pythonBlocking).test(statements)) errors.push('包含阻塞式标准输入');
  if (cpp && /^\s*#\s*include\s*<\s*bits\/stdc\+\+\.h\s*>/m.test(statements)) {
    errors.push('使用了非标准头文件 <bits/stdc++.h>');
  }
  if (!(cpp ? /\bassert\s*\(/ : /\bassert[\t (\\]/).test(statements)) errors.push('缺少 assert 自检');
  return errors;
}

function collectSnippets(topics, topic, errors) {
  const snippets = [];
  for (const entry of topics) {
    if (!entry || (topic && entry.id !== topic)) continue;
    const fields = codeFieldsFor(entry);
    if (!fields.length) errors.push(`${entry.id} 的 codePolicy 无效（${entry.codePolicy}）`);
    for (const [variant, detail] of codeVariantsFor(entry)) {
      for (const language of languages) {
        for (const field of fields) {
          const label = `${variant}.${language}.${field}`;
          snippets.push({ label, language, code: detail?.[language]?.[field] });
        }
      }
    }
  }
  return snippets;
}

function describeFailure(error, timeout) {
  if (error.killed && error.signal === 'SIGKILL') return `超时（${timeout} ms）`;
  if (error.code === 'ENOENT') return `无法启动 ${error.path}（ENOENT）`;
  const status = typeof error.code === 'number' ? `退出码 ${error.code}` : (error.signal ?? error.message);
  const output = String(error.stderr || error.stdout || '').trim();
  return output ? `${status}\n    ${output.replaceAll('\n', '\n    ')}` : status;
}

async function checkSnippet(snippet, base, directory) {
  const { code, language } = snippet;
  if (!nonBlank(code)) return ['缺少代码'];
  const problems = staticErrors(code, language);
  if (problems.length) return problems;

  const cpp = language === 'cpp';
  const source = `${base}.${cpp ? 'cpp' : 'py'}`;
  const executable = `${base}${process.platform === 'win32' ? '.exe' : ''}`;
  await writeFile(path.join(directory, source), `${code}\n`, 'utf8');
  const common = { cwd: directory, killSignal: 'SIGKILL', windowsHide: true };

  if (cpp) {
    try {
      const { stdout, stderr } = await runFile('g++', [...compileFlags, source, '-o', executable], { ...common, timeout: compileTimeout });
      const diagnostics = `${stdout}${stderr}`.trim();
      if (diagnostics) return [`g++ 编译产生诊断信息\n    ${diagnostics.replaceAll('\n', '\n    ')}`];
    } catch (error) {
      return [`g++ 编译失败（${describeFailure(error, compileTimeout)}）`];
    }
  }

  try {
    const file = cpp ? path.join(directory, executable) : 'python';
    const env = cpp ? process.env : { ...process.env, PYTHONUTF8: '1', PYTHONOPTIMIZE: '' };
    await runFile(file, cpp ? [] : [source], { ...common, timeout: runTimeout, env });
  } catch (error) {
    return [`运行失败（${describeFailure(error, runTimeout)}）`];
  }
  return [];
}

export async function check({ topics }, { topic, concurrency = 4 } = {}) {
  const errors = [];
  const snippets = collectSnippets(topics, topic, errors);
  const failures = [];
  if (snippets.length) {
    const tempBase = path.resolve(tmpdir());
    const directory = await mkdtemp(path.join(tempBase, 'cslab-smoke-'));
    if (path.dirname(directory) !== tempBase) throw new Error(`临时目录超出系统临时路径 ${directory}`);
    try {
      let next = 0;
      const workers = Array.from({ length: Math.min(concurrency, snippets.length) }, async () => {
        while (next < snippets.length) {
          const index = next++;
          const snippet = snippets[index];
          try {
            failures[index] = await checkSnippet(snippet, `snippet-${index + 1}`, directory);
          } catch (error) {
            failures[index] = [`准备示例失败（${error.message}）`];
          }
        }
      });
      await Promise.all(workers);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }

  let passed = 0;
  for (const [index, snippet] of snippets.entries()) {
    const problems = failures[index];
    if (!problems.length) passed += 1;
    for (const problem of problems) errors.push(`${snippet.label} ${problem}`);
  }
  const cppCount = snippets.filter((snippet) => snippet.language === 'cpp').length;
  const summary = `通过 ${passed}/${snippets.length} 段（C++ ${cppCount}、Python ${snippets.length - cppCount}，并发 ${concurrency}）。`;
  return { summary, errors };
}

if (isMain(import.meta.url)) void runCli(undefined, 'smoke');
