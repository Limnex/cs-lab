import { nonBlank } from './check-metadata.mjs';
import { isMain, runCli } from './verify-all.mjs';

export function check({ topics, algoBuilders }, { strict, topic } = {}) {
  const errors = [];
  const details = new Map(topics.filter(Boolean).map((entry) => [entry.id, entry]));
  const builders = [...algoBuilders].filter(([id]) => !topic || id === topic);
  for (const [id, detail] of details) {
    if ((!topic || id === topic) && detail.kind === 'algo' && !algoBuilders.has(id)) {
      errors.push(`算法 ${id} 缺少 buildFrames 生成器`);
    }
  }
  if (strict && !topic && !builders.length && !errors.length) errors.push('严格模式要求算法帧生成器已注册');

  let presetsRun = 0;
  for (const [id, buildFrames] of builders) {
    const presets = details.get(id)?.presets;
    if (typeof buildFrames !== 'function' || !Array.isArray(presets) || !presets.length) {
      errors.push(`${id} 缺少有效的 buildFrames 或预设列表`);
      continue;
    }
    for (const [i, preset] of presets.entries()) {
      const label = `${id}/${preset?.id ?? `预设 ${i + 1}`}`;
      if (!preset?.input || typeof preset.input !== 'object' || Array.isArray(preset.input)) {
        errors.push(`${label} 缺少有效的预设输入`);
        continue;
      }
      let tape;
      try {
        // 按 FrameTape 生成契约，通过 options 传递子模式和步数上限。
        const options = { maxSteps: 2000 };
        if (preset.submode !== undefined) options.submode = preset.submode;
        presetsRun += 1;
        tape = buildFrames(structuredClone(preset.input), options);
      } catch (error) {
        errors.push(`${label} 生成帧时抛出异常 ${error?.message ?? String(error)}`);
        continue;
      }

      if (!Array.isArray(tape?.frames) || tape.frames.length < 2) {
        errors.push(`${label} 至少须生成 2 帧`);
        continue;
      }
      if (tape.truncated !== false) errors.push(`${label} 的 truncated 必须为 false`);
      if (!Array.isArray(tape.pseudoCode) || !tape.pseudoCode.length || !tape.pseudoCode.every((line) => typeof line === 'string')) {
        errors.push(`${label} 缺少有效的 pseudoCode 行数组`);
        continue;
      }
      for (const [index, frame] of tape.frames.entries()) {
        if (!nonBlank(frame?.explanation)) errors.push(`${label} 第 ${index + 1} 帧缺少解说`);
        const lines = frame?.activePseudoLines;
        if (!Array.isArray(lines) || !lines.every((line) => Number.isInteger(line) && line >= 1 && line <= tape.pseudoCode.length)) {
          errors.push(`${label} 第 ${index + 1} 帧的 activePseudoLines 必须为 1–${tape.pseudoCode.length} 的行号数组`);
        }
      }
    }
  }
  return { summary: `检查 ${builders.length} 个生成器，运行 ${presetsRun} 组预设。`, errors };
}

if (isMain(import.meta.url)) void runCli(undefined, 'frames');
