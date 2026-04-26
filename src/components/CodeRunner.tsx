import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Copy, Play, RotateCcw, ShieldCheck, Terminal, Wand2 } from "lucide-react";
import type { LabKind, Lesson } from "../data/curriculum";

type Tone = "neutral" | "good" | "warn" | "bad";

type RunnerParams = {
  n: number;
  block: number;
  scalar: number;
  tile: number;
  stride: number;
  streams: number;
  repeats: number;
};

type RunnerMetric = {
  label: string;
  value: string;
  tone?: Tone;
};

type RunnerResult = {
  title: string;
  status: "ok" | "warn" | "error";
  summary: string;
  metrics: RunnerMetric[];
  stdout: string[];
  trace: RunnerMetric[];
};

const defaultParams: RunnerParams = {
  n: 1024,
  block: 256,
  scalar: 2,
  tile: 16,
  stride: 32,
  streams: 3,
  repeats: 1000,
};

const range = (count: number) => Array.from({ length: count }, (_, index) => index);

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const countMatches = (code: string, pattern: RegExp) => code.match(pattern)?.length ?? 0;

function extractNumber(code: string, patterns: RegExp[], fallback: number) {
  for (const pattern of patterns) {
    const match = code.match(pattern);
    if (match?.[1]) return Number(match[1]);
  }
  return fallback;
}

function hasAny(code: string, patterns: RegExp[]) {
  return patterns.some((pattern) => pattern.test(code));
}

function formatArray(values: number[], precision = 1) {
  return `[${values.map((value) => (Number.isInteger(value) ? String(value) : value.toFixed(precision))).join(", ")}]`;
}

function gcd(a: number, b: number): number {
  return b === 0 ? Math.abs(a) : gcd(b, a % b);
}

function getRuntimeShape(code: string, params: RunnerParams) {
  const n = clamp(
    extractNumber(code, [/const\s+int\s+n\s*=\s*(\d+)/, /\bint\s+n\s*=\s*(\d+)/, /\bn\s*=\s*(\d+)/], params.n),
    1,
    1_000_000,
  );
  const block = clamp(
    extractNumber(code, [/\bint\s+block\s*=\s*(\d+)/, /\bblock\s*=\s*(\d+)/, /<<<[^,]+,\s*(\d+)\s*>>>/], params.block),
    1,
    2048,
  );
  const grid = Math.ceil(n / block);
  const totalThreads = grid * block;
  const skipped = totalThreads - n;
  return { n, block, grid, totalThreads, skipped };
}

function getTile(code: string, params: RunnerParams) {
  return clamp(
    extractNumber(code, [/TILE\s*=\s*(\d+)/, /constexpr\s+int\s+TILE\s*=\s*(\d+)/, /tile\[(\d+)\]\[/], params.tile),
    2,
    64,
  );
}

function toneForStatus(status: RunnerResult["status"]) {
  if (status === "ok") return "good";
  if (status === "error") return "bad";
  return "warn";
}

function runLessonCode(lesson: Lesson, code: string, params: RunnerParams): RunnerResult {
  switch (lesson.lab) {
    case "launch":
      return runLaunch(code, params);
    case "warp":
      return runWarp(code, params);
    case "memory":
      return runMemory(code);
    case "shared":
      return runShared(code, params);
    case "reduction":
      return runReduction(code, params);
    case "atomics":
      return runAtomics(code, params);
    case "streams":
      return runStreams(code, params);
    case "occupancy":
      return runOccupancy(code, params);
    case "tiling":
      return runTiling(code, params);
    case "unified":
      return runUnified(code, params);
    case "errors":
      return runErrors(code);
    case "graphs":
      return runGraphs(code, params);
    default:
      return runGeneric(lesson.lab, code);
  }
}

function runLaunch(code: string, params: RunnerParams): RunnerResult {
  const shape = getRuntimeShape(code, params);
  const guard = hasAny(code, [/if\s*\(\s*i\s*<\s*n\s*\)/, /if\s*\(\s*i\s*>=\s*n\s*\)\s*return/]);
  const isSaxpy = /saxpy/.test(code) || /a\s*\*\s*x\[i\]\s*\+\s*y\[i\]/.test(code);
  const scalar = extractNumber(code, [/saxpy<<<[^>]+>>>\(([\d.]+)f?/, /\bfloat\s+a\s*=\s*([\d.]+)f?/], params.scalar);
  const preview = range(Math.min(shape.n, 8));
  const output = isSaxpy ? preview.map((index) => scalar * (index + 1) + (10 + index)) : preview.map((index) => index + 1);
  const outOfBounds = !guard && shape.skipped > 0;

  return {
    title: isSaxpy ? "SAXPY kernel simulation" : "1D kernel launch simulation",
    status: outOfBounds || shape.block > 1024 ? "warn" : "ok",
    summary: outOfBounds
      ? "Kernel пишет за пределы массива: последний block создает лишние потоки, а guard в коде не найден."
      : "Runner развернул grid/block и выполнил kernel для маленького preview массива.",
    metrics: [
      { label: "n", value: shape.n.toLocaleString("ru-RU") },
      { label: "gridDim.x", value: String(shape.grid), tone: "good" },
      { label: "blockDim.x", value: String(shape.block), tone: shape.block > 1024 ? "bad" : "neutral" },
      { label: "guard skipped", value: String(shape.skipped), tone: shape.skipped > 0 ? "warn" : "good" },
    ],
    stdout: [
      `launch <<<${shape.grid}, ${shape.block}>>>`,
      `total simulated threads: ${shape.totalThreads.toLocaleString("ru-RU")}`,
      `guard detected: ${guard ? "yes" : "no"}`,
      `preview output: ${formatArray(output)}`,
    ],
    trace: preview.map((index) => ({
      label: `i=${index}`,
      value: String(output[index]),
      tone: index < shape.n ? "good" : "warn",
    })),
  };
}

function runWarp(code: string, params: RunnerParams): RunnerResult {
  const threshold = extractNumber(code, [/float\s+t\s*=\s*([\d.]+)f?/, /in\[i\]\s*>\s*([\d.]+)f?/], params.scalar * 8);
  const branch = /if\s*\(/.test(code);
  const lanes = range(32).map((lane) => ((lane * 7 + 3) % 31) + 1);
  const high = lanes.filter((value) => value > threshold).length;
  const low = 32 - high;
  const divergent = branch && high > 0 && low > 0;

  return {
    title: "Warp branch simulation",
    status: divergent ? "warn" : "ok",
    summary: branch
      ? "Runner прогнал 32 lanes через условие и оценил divergence внутри warp."
      : "В коде не найдено явное ветвление, поэтому warp идет одним путем.",
    metrics: [
      { label: "warp lanes", value: "32" },
      { label: "branch A", value: String(high), tone: high === 32 ? "good" : "neutral" },
      { label: "branch B", value: String(low), tone: low === 0 ? "good" : "neutral" },
      { label: "passes", value: divergent ? "2" : "1", tone: divergent ? "warn" : "good" },
    ],
    stdout: [
      `threshold: ${threshold}`,
      `lane values: ${formatArray(lanes, 0)}`,
      divergent ? "divergence: branches execute serially" : "divergence: none for this input",
    ],
    trace: range(32).map((lane) => ({
      label: `L${lane}`,
      value: lanes[lane] > threshold ? "if" : "else",
      tone: lanes[lane] > threshold ? "good" : "warn",
    })),
  };
}

function runMemory(code: string): RunnerResult {
  const usesShared = /__shared__|extern\s+__shared__/.test(code);
  const usesConstant = /__constant__|cudaMemcpyToSymbol/.test(code);
  const usesAsync = /cudaMemcpyAsync/.test(code);
  const usesPinned = /cudaHostAlloc|cudaHostRegister/.test(code);
  const usesManaged = /cudaMallocManaged/.test(code);
  const syncs = countMatches(code, /__syncthreads/g);
  const score = 35 + (usesShared ? 22 : 0) + (usesConstant ? 12 : 0) + (usesAsync && usesPinned ? 18 : 0) - (usesManaged ? 4 : 0);

  return {
    title: "Memory behavior simulation",
    status: usesAsync && !usesPinned ? "warn" : "ok",
    summary:
      usesAsync && !usesPinned
        ? "`cudaMemcpyAsync` найден, но pinned host memory не обнаружена; настоящий overlap может не получиться."
        : "Runner классифицировал уровни памяти и оценил качество паттерна доступа.",
    metrics: [
      { label: "shared memory", value: usesShared ? "yes" : "no", tone: usesShared ? "good" : "neutral" },
      { label: "constant memory", value: usesConstant ? "yes" : "no", tone: usesConstant ? "good" : "neutral" },
      { label: "async transfer", value: usesAsync ? "yes" : "no", tone: usesAsync ? "good" : "neutral" },
      { label: "memory score", value: `${clamp(score, 0, 100)}%`, tone: score > 70 ? "good" : score > 45 ? "neutral" : "warn" },
    ],
    stdout: [
      `__syncthreads count: ${syncs}`,
      `pinned host memory: ${usesPinned ? "detected" : "not detected"}`,
      `managed memory: ${usesManaged ? "detected" : "not detected"}`,
    ],
    trace: [
      { label: "Host", value: usesPinned ? "pinned" : "pageable", tone: usesPinned ? "good" : "neutral" },
      { label: "Global", value: "large / slow", tone: "neutral" },
      { label: "Shared", value: usesShared ? "tile cache" : "unused", tone: usesShared ? "good" : "neutral" },
      { label: "Registers", value: "per thread", tone: "good" },
    ],
  };
}

function runShared(code: string, params: RunnerParams): RunnerResult {
  const declaredStride = extractNumber(code, [/\[[^\]]+\]\[(\d+)\]/, /stride\s*=\s*(\d+)/], params.stride);
  const stride = clamp(declaredStride, 1, 128);
  const banks = range(32).map((lane) => (lane * stride) % 32);
  const uniqueBanks = new Set(banks).size;
  const worstConflict = 32 / uniqueBanks;
  const sync = /__syncthreads/.test(code);

  return {
    title: "Shared memory bank simulation",
    status: worstConflict > 1 || !sync ? "warn" : "ok",
    summary:
      worstConflict > 1
        ? `Stride ${stride} дает ${worstConflict}x bank conflict. Padding на +1 часто исправляет transpose tile.`
        : "Каждый lane попал в отдельный bank; конфликтов в этой модели нет.",
    metrics: [
      { label: "stride", value: String(stride) },
      { label: "unique banks", value: `${uniqueBanks}/32`, tone: uniqueBanks === 32 ? "good" : "warn" },
      { label: "worst conflict", value: `${worstConflict}x`, tone: worstConflict === 1 ? "good" : "warn" },
      { label: "__syncthreads", value: sync ? "yes" : "missing", tone: sync ? "good" : "warn" },
    ],
    stdout: [`gcd(stride, 32) = ${gcd(stride, 32)}`, `lane -> bank: ${banks.map((bank, lane) => `${lane}->${bank}`).join(" ")}`],
    trace: range(32).map((bank) => ({
      label: `B${bank}`,
      value: `${banks.filter((item) => item === bank).length}`,
      tone: banks.filter((item) => item === bank).length > 1 ? "warn" : "neutral",
    })),
  };
}

function runReduction(code: string, params: RunnerParams): RunnerResult {
  const shape = getRuntimeShape(code, params);
  const block = clamp(shape.block, 8, 1024);
  const values = range(Math.min(block, 16)).map((index) => (index * 5 + 3) % 11);
  const levels: number[][] = [values];
  while (levels[levels.length - 1].length > 1) {
    const prev = levels[levels.length - 1];
    levels.push(range(Math.ceil(prev.length / 2)).map((index) => (prev[index * 2] ?? 0) + (prev[index * 2 + 1] ?? 0)));
  }
  const syncCount = countMatches(code, /__syncthreads/g);
  const hasTree = /stride\s*>>=|stride\s*\/=|for\s*\(/.test(code);

  return {
    title: "Reduction tree simulation",
    status: syncCount === 0 || !hasTree ? "warn" : "ok",
    summary: "Runner выполнил block-level reduction на preview данных и построил дерево суммирования.",
    metrics: [
      { label: "preview inputs", value: String(values.length) },
      { label: "tree levels", value: String(levels.length), tone: "good" },
      { label: "sum", value: String(levels[levels.length - 1][0]), tone: "good" },
      { label: "__syncthreads", value: String(syncCount), tone: syncCount > 0 ? "good" : "warn" },
    ],
    stdout: levels.map((level, index) => `level ${index}: ${formatArray(level, 0)}`),
    trace: levels.map((level, index) => ({
      label: `level ${index}`,
      value: formatArray(level, 0),
      tone: index === levels.length - 1 ? "good" : "neutral",
    })),
  };
}

function runAtomics(code: string, params: RunnerParams): RunnerResult {
  const threads = clamp(params.n, 16, 256);
  const hasAtomic = /atomicAdd|atomicCAS|atomicExch/.test(code);
  const bins = [0, 0, 0, 0];
  range(threads).forEach((index) => {
    const bin = (index * 7 + 1) % bins.length;
    bins[bin] += 1;
  });
  const lost = hasAtomic ? 0 : Math.round(threads * 0.22);
  const observed = threads - lost;

  return {
    title: "Atomic counter simulation",
    status: hasAtomic ? "ok" : "warn",
    summary: hasAtomic
      ? "Атомарные read-modify-write операции сохраняют все инкременты."
      : "В коде не найден atomic operation; runner моделирует потерянные обновления при contention.",
    metrics: [
      { label: "threads", value: String(threads) },
      { label: "expected increments", value: String(threads), tone: "good" },
      { label: "observed increments", value: String(observed), tone: hasAtomic ? "good" : "warn" },
      { label: "lost updates", value: String(lost), tone: lost === 0 ? "good" : "warn" },
    ],
    stdout: [`bins: ${formatArray(bins, 0)}`, `atomic primitive: ${hasAtomic ? "detected" : "not detected"}`],
    trace: bins.map((value, index) => ({ label: `bin ${index}`, value: String(value), tone: "good" })),
  };
}

function runStreams(code: string, params: RunnerParams): RunnerResult {
  const streams = clamp(
    Math.max(params.streams, countMatches(code, /cudaStreamCreate/g) || 1),
    1,
    8,
  );
  const asyncCopies = countMatches(code, /cudaMemcpyAsync/g);
  const kernelLaunches = countMatches(code, /<<<[^>]+>>>/g);
  const pinned = /cudaHostAlloc|cudaHostRegister/.test(code);
  const chunks = Math.max(1, asyncCopies / 2 || streams);
  const sequential = chunks * 12;
  const overlapped = Math.ceil(sequential / Math.min(streams, chunks)) + 6;

  return {
    title: "Stream pipeline simulation",
    status: asyncCopies > 0 && !pinned ? "warn" : "ok",
    summary:
      asyncCopies > 0 && !pinned
        ? "Async copies найдены, но pinned host memory не обнаружена. На практике overlap может быть слабым."
        : "Runner оценил H2D -> kernel -> D2H pipeline и возможный overlap между streams.",
    metrics: [
      { label: "streams", value: String(streams), tone: streams > 1 ? "good" : "neutral" },
      { label: "async copies", value: String(asyncCopies), tone: asyncCopies > 0 ? "good" : "neutral" },
      { label: "kernel launches", value: String(kernelLaunches), tone: kernelLaunches > 0 ? "good" : "neutral" },
      { label: "speedup estimate", value: `${(sequential / overlapped).toFixed(2)}x`, tone: sequential > overlapped ? "good" : "neutral" },
    ],
    stdout: [`sequential estimate: ${sequential}ms`, `overlap estimate: ${overlapped}ms`, `pinned host memory: ${pinned ? "yes" : "no"}`],
    trace: range(streams).map((stream) => ({
      label: `stream ${stream}`,
      value: stream < chunks ? "H2D | kernel | D2H" : "idle",
      tone: stream < chunks ? "good" : "neutral",
    })),
  };
}

function runOccupancy(code: string, params: RunnerParams): RunnerResult {
  const shape = getRuntimeShape(code, params);
  const registers = clamp(extractNumber(code, [/registers\s*[:=]\s*(\d+)/i, /regs\s*[:=]\s*(\d+)/i], 48), 1, 255);
  const sharedKb = clamp(extractNumber(code, [/shared\s*[:=]\s*(\d+)/i, /(\d+)\s*\*\s*1024/], params.tile), 0, 160);
  const maxThreads = 2048;
  const maxWarps = 64;
  const maxRegisters = 65_536;
  const maxSharedKb = 100;
  const maxBlocks = 32;
  const byThreads = Math.floor(maxThreads / shape.block);
  const byRegisters = Math.floor(maxRegisters / Math.max(1, registers * shape.block));
  const byShared = sharedKb === 0 ? maxBlocks : Math.floor(maxSharedKb / sharedKb);
  const blocks = Math.max(0, Math.min(maxBlocks, byThreads, byRegisters, byShared));
  const warps = blocks * Math.ceil(shape.block / 32);
  const occupancy = Math.min(100, Math.round((warps / maxWarps) * 100));

  return {
    title: "Occupancy simulation",
    status: shape.block > 1024 || blocks === 0 ? "error" : occupancy < 35 ? "warn" : "ok",
    summary: "Runner применил упрощенную модель SM: threads, registers, shared memory и max resident blocks.",
    metrics: [
      { label: "blockDim.x", value: String(shape.block), tone: shape.block <= 1024 ? "good" : "bad" },
      { label: "registers/thread", value: String(registers) },
      { label: "shared/block", value: `${sharedKb} KiB` },
      { label: "occupancy", value: `${occupancy}%`, tone: occupancy > 55 ? "good" : "warn" },
    ],
    stdout: [`blocks/SM by threads: ${byThreads}`, `blocks/SM by registers: ${byRegisters}`, `blocks/SM by shared memory: ${byShared}`],
    trace: [
      { label: "resident blocks", value: String(blocks), tone: blocks > 0 ? "good" : "bad" },
      { label: "resident warps", value: `${warps}/${maxWarps}`, tone: occupancy > 55 ? "good" : "warn" },
    ],
  };
}

function runTiling(code: string, params: RunnerParams): RunnerResult {
  const shape = getRuntimeShape(code, params);
  const tile = getTile(code, params);
  const usesShared = /__shared__/.test(code);
  const syncCount = countMatches(code, /__syncthreads/g);
  const hasBounds = /row\s*<\s*N|col\s*<\s*N|<\s*n/.test(code);
  const sharedKb = (2 * tile * tile * 4) / 1024;
  const readReduction = tile;

  return {
    title: "Tiled matrix multiply simulation",
    status: !usesShared || !hasBounds ? "warn" : "ok",
    summary: usesShared
      ? "Runner оценил reuse tiles A/B в shared memory для GEMM preview."
      : "Shared tile не найден; kernel похож на naive GEMM с большим числом global reads.",
    metrics: [
      { label: "N", value: String(shape.n) },
      { label: "TILE", value: String(tile), tone: "good" },
      { label: "shared/block", value: `${sharedKb.toFixed(1)} KiB`, tone: sharedKb <= 48 ? "good" : "warn" },
      { label: "read reduction", value: `${readReduction}x`, tone: usesShared ? "good" : "neutral" },
    ],
    stdout: [`tiles per axis: ${Math.ceil(shape.n / tile)}`, `__syncthreads count: ${syncCount}`, `bounds guards: ${hasBounds ? "detected" : "missing"}`],
    trace: [
      { label: "load A tile", value: usesShared ? "shared" : "global", tone: usesShared ? "good" : "warn" },
      { label: "load B tile", value: usesShared ? "shared" : "global", tone: usesShared ? "good" : "warn" },
      { label: "accumulate C", value: `${tile} FMAs/thread`, tone: "good" },
    ],
  };
}

function runUnified(code: string, params: RunnerParams): RunnerResult {
  const managed = /cudaMallocManaged/.test(code);
  const prefetch = /cudaMemPrefetchAsync/.test(code);
  const advice = /cudaMemAdvise/.test(code);
  const pages = Math.ceil(clamp(params.n, 64, 4096) / 256);
  const migrations = managed ? (prefetch ? Math.ceil(pages * 0.2) : pages) : 0;

  return {
    title: "Unified Memory simulation",
    status: managed && !prefetch ? "warn" : "ok",
    summary: managed
      ? "Runner смоделировал managed pages и стоимость миграции между CPU/GPU."
      : "Managed allocation не найден; код использует явное управление памятью или другой путь.",
    metrics: [
      { label: "managed", value: managed ? "yes" : "no", tone: managed ? "good" : "neutral" },
      { label: "prefetch", value: prefetch ? "yes" : "no", tone: prefetch ? "good" : managed ? "warn" : "neutral" },
      { label: "advice", value: advice ? "yes" : "no", tone: advice ? "good" : "neutral" },
      { label: "page migrations", value: String(migrations), tone: migrations <= 2 ? "good" : "warn" },
    ],
    stdout: [`managed pages: ${pages}`, prefetch ? "pages moved before kernel" : "first GPU touch may fault pages"],
    trace: range(Math.min(pages, 10)).map((page) => ({
      label: `page ${page}`,
      value: prefetch ? "GPU" : page % 2 === 0 ? "CPU->GPU" : "GPU",
      tone: prefetch ? "good" : "warn",
    })),
  };
}

function runErrors(code: string): RunnerResult {
  const checksLaunch = /cudaGetLastError|cudaPeekAtLastError/.test(code);
  const sync = /cudaDeviceSynchronize|cudaStreamSynchronize/.test(code);
  const checkMacro = /CUDA_CHECK/.test(code);
  const illegal = /i\s*\+\s*1|out\s*\[[^\]]+\+\s*1\]/.test(code) && !/i\s*\+\s*1\s*<\s*n/.test(code);

  return {
    title: "CUDA error handling simulation",
    status: checksLaunch && sync && checkMacro ? (illegal ? "warn" : "ok") : "warn",
    summary:
      checksLaunch && sync
        ? "Код проверяет launch status и execution status отдельно."
        : "Runner не нашел полный набор проверок ошибок после kernel launch.",
    metrics: [
      { label: "launch check", value: checksLaunch ? "yes" : "missing", tone: checksLaunch ? "good" : "warn" },
      { label: "execution sync", value: sync ? "yes" : "missing", tone: sync ? "good" : "warn" },
      { label: "CHECK macro", value: checkMacro ? "yes" : "missing", tone: checkMacro ? "good" : "neutral" },
      { label: "OOB risk", value: illegal ? "possible" : "not detected", tone: illegal ? "warn" : "good" },
    ],
    stdout: [
      `cudaGetLastError: ${checksLaunch ? "would catch bad launch configuration" : "not called"}`,
      `synchronize: ${sync ? "would surface async execution failures" : "not called"}`,
      illegal ? "simulated sync result: cudaErrorIllegalAddress" : "simulated sync result: cudaSuccess",
    ],
    trace: [
      { label: "launch", value: checksLaunch ? "checked" : "unchecked", tone: checksLaunch ? "good" : "warn" },
      { label: "kernel", value: illegal ? "illegal address" : "ok", tone: illegal ? "warn" : "good" },
      { label: "sync", value: sync ? "checked" : "unchecked", tone: sync ? "good" : "warn" },
    ],
  };
}

function runGraphs(code: string, params: RunnerParams): RunnerResult {
  const capture = /cudaStreamBeginCapture|cudaGraphCreate/.test(code);
  const instantiate = /cudaGraphInstantiate/.test(code);
  const launch = /cudaGraphLaunch/.test(code);
  const ops = Math.max(2, countMatches(code, /cudaMemcpyAsync|<<<[^>]+>>>/g));
  const raw = ops * params.repeats * 12;
  const graph = (capture ? ops * 45 : ops * 20) + params.repeats * 4;

  return {
    title: "CUDA Graph launch simulation",
    status: capture && instantiate && launch ? "ok" : "warn",
    summary: "Runner сравнил повторяемый pipeline как набор отдельных launches и как executable CUDA Graph.",
    metrics: [
      { label: "ops/pipeline", value: String(ops) },
      { label: "repeats", value: params.repeats.toLocaleString("ru-RU") },
      { label: "raw overhead", value: `${(raw / 1000).toFixed(1)} ms`, tone: "warn" },
      { label: "graph overhead", value: `${(graph / 1000).toFixed(1)} ms`, tone: "good" },
    ],
    stdout: [`capture: ${capture ? "yes" : "missing"}`, `instantiate: ${instantiate ? "yes" : "missing"}`, `launch: ${launch ? "yes" : "missing"}`],
    trace: [
      { label: "capture", value: capture ? "recorded" : "missing", tone: capture ? "good" : "warn" },
      { label: "instantiate", value: instantiate ? "compiled" : "missing", tone: instantiate ? "good" : "warn" },
      { label: "repeat launch", value: launch ? "fast path" : "not used", tone: launch ? "good" : "warn" },
    ],
  };
}

function runGeneric(kind: LabKind, code: string): RunnerResult {
  return {
    title: "Generic CUDA sandbox",
    status: "ok",
    summary: "Runner выполнил статический проход по CUDA C++ примеру и показал найденные конструкции.",
    metrics: [
      { label: "lab", value: kind },
      { label: "kernel launches", value: String(countMatches(code, /<<<[^>]+>>>/g)) },
      { label: "runtime calls", value: String(countMatches(code, /cuda[A-Z]\w+/g)) },
      { label: "sync points", value: String(countMatches(code, /Synchronize|__syncthreads/g)) },
    ],
    stdout: ["No specialized executor for this lesson yet."],
    trace: [],
  };
}

export function CodeRunner({ lesson }: { lesson: Lesson }) {
  const [code, setCode] = useState(lesson.code);
  const [params, setParams] = useState<RunnerParams>(defaultParams);
  const [result, setResult] = useState<RunnerResult>(() => runLessonCode(lesson, lesson.code, defaultParams));
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCode(lesson.code);
    setResult(runLessonCode(lesson, lesson.code, defaultParams));
  }, [lesson]);

  const shape = useMemo(() => getRuntimeShape(code, params), [code, params]);

  const run = () => {
    setResult(runLessonCode(lesson, code, params));
  };

  const reset = () => {
    setCode(lesson.code);
    const next = runLessonCode(lesson, lesson.code, params);
    setResult(next);
  };

  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  };

  return (
    <section className="content-band code-runner-band">
      <div className="section-heading runner-heading">
        <div>
          <h2>
            <Terminal size={18} />
            Выполняемый CUDA sandbox
          </h2>
          <p>Редактируй пример и запускай учебную симуляцию прямо в браузере. Это не компиляция `.cu`, а безопасная модель CUDA-поведения для macOS.</p>
        </div>
        <div className="runner-actions">
          <button className="copy-button" onClick={copy}>
            <Copy size={15} />
            {copied ? "Скопировано" : "Копировать"}
          </button>
          <button className="icon-button" onClick={reset} aria-label="Сбросить код">
            <RotateCcw size={16} />
          </button>
          <button className="primary-action" onClick={run}>
            <Play size={16} />
            Run
          </button>
        </div>
      </div>

      <div className="runner-layout">
        <div className="runner-editor-panel">
          <div className="runner-control-grid">
            <RunnerSlider label="n" value={params.n} min={16} max={4096} step={16} onChange={(n) => setParams((state) => ({ ...state, n }))} />
            <RunnerSlider
              label="blockDim.x"
              value={params.block}
              min={32}
              max={1024}
              step={32}
              onChange={(block) => setParams((state) => ({ ...state, block }))}
            />
            <RunnerSlider
              label="scalar"
              value={params.scalar}
              min={1}
              max={16}
              step={1}
              onChange={(scalar) => setParams((state) => ({ ...state, scalar }))}
            />
            <RunnerSlider
              label="tile/stride"
              value={params.tile}
              min={4}
              max={64}
              step={4}
              onChange={(tile) => setParams((state) => ({ ...state, tile, stride: tile }))}
            />
            <RunnerSlider
              label="streams"
              value={params.streams}
              min={1}
              max={8}
              step={1}
              onChange={(streams) => setParams((state) => ({ ...state, streams }))}
            />
            <RunnerSlider
              label="repeats"
              value={params.repeats}
              min={10}
              max={5000}
              step={10}
              onChange={(repeats) => setParams((state) => ({ ...state, repeats }))}
            />
          </div>

          <textarea
            className="runner-editor"
            spellCheck={false}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            aria-label="Редактор CUDA C++ примера"
          />

          <div className="runner-footnote">
            <Wand2 size={15} />
            <span>
              Если runner находит literal `n`, `block` или `TILE` в коде, они имеют приоритет над sliders. Сейчас:{" "}
              <code>
                {"<<<"}
                {shape.grid}, {shape.block}
                {">>>"}
              </code>
              .
            </span>
          </div>
        </div>

        <div className="runner-output-panel">
          <div className={`runner-status ${toneForStatus(result.status)}`}>
            {result.status === "ok" ? <ShieldCheck size={18} /> : <AlertTriangle size={18} />}
            <div>
              <strong>{result.title}</strong>
              <span>{result.summary}</span>
            </div>
          </div>

          <div className="runner-metrics">
            {result.metrics.map((metric) => (
              <div className={`runner-metric metric-${metric.tone ?? "neutral"}`} key={metric.label}>
                <span>{metric.label}</span>
                <strong>{metric.value}</strong>
              </div>
            ))}
          </div>

          <div className="runner-console">
            <div>
              <span>stdout</span>
            </div>
            <pre>{result.stdout.join("\n")}</pre>
          </div>

          {result.trace.length > 0 && (
            <div className="runner-trace">
              {result.trace.map((item) => (
                <span className={`trace-chip metric-${item.tone ?? "neutral"}`} key={`${item.label}-${item.value}`}>
                  <small>{item.label}</small>
                  <strong>{item.value}</strong>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function RunnerSlider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="runner-slider">
      <span>
        {label}
        <strong>{value}</strong>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}
