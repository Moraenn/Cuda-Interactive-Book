import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Boxes,
  Gauge,
  GitBranch,
  Layers3,
  MemoryStick,
  Play,
  RotateCcw,
  Shuffle,
  Sigma,
  Timer,
  Zap,
} from "lucide-react";
import type { LabKind } from "../data/curriculum";

type LabRendererProps = {
  kind: LabKind;
};

const range = (count: number) => Array.from({ length: count }, (_, index) => index);

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="lab-control">
      <span>
        {label}
        <strong>
          {value}
          {unit ? ` ${unit}` : ""}
        </strong>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

function Stat({ label, value, tone = "neutral" }: { label: string; value: string; tone?: "neutral" | "good" | "warn" }) {
  return (
    <div className={`stat stat-${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function LabShell({
  icon,
  title,
  caption,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  caption: string;
  children: React.ReactNode;
}) {
  return (
    <section className="lab-shell">
      <div className="lab-title">
        <div className="lab-icon">{icon}</div>
        <div>
          <h3>{title}</h3>
          <p>{caption}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

export function LabRenderer({ kind }: LabRendererProps) {
  switch (kind) {
    case "launch":
      return <LaunchLab />;
    case "warp":
      return <WarpLab />;
    case "memory":
      return <MemoryLab />;
    case "shared":
      return <SharedBankLab />;
    case "reduction":
      return <ReductionLab />;
    case "atomics":
      return <AtomicLab />;
    case "streams":
      return <StreamsLab />;
    case "occupancy":
      return <OccupancyLab />;
    case "tiling":
      return <TilingLab />;
    case "unified":
      return <UnifiedMemoryLab />;
    case "errors":
      return <ErrorsLab />;
    case "graphs":
      return <GraphsLab />;
    default:
      return null;
  }
}

function LaunchLab() {
  const [n, setN] = useState(10_000);
  const [block, setBlock] = useState(256);
  const grid = Math.ceil(n / block);
  const totalThreads = grid * block;
  const waste = totalThreads - n;
  const [sampleBlock, setSampleBlock] = useState(0);
  const [sampleThread, setSampleThread] = useState(17);
  const safeBlock = Math.min(sampleBlock, Math.max(grid - 1, 0));
  const safeThread = Math.min(sampleThread, block - 1);
  const globalIndex = safeBlock * block + safeThread;
  const inBounds = globalIndex < n;
  const visibleBlocks = Math.min(grid, 14);
  const threadsPerPreview = 16;

  return (
    <LabShell
      icon={<Boxes size={20} />}
      title="Сетка запуска kernel"
      caption="Меняй размер массива и blockDim, чтобы увидеть gridDim, лишние потоки и формулу индекса."
    >
      <div className="lab-grid">
        <div className="control-panel">
          <Slider label="Элементов n" value={n} min={128} max={100_000} step={128} onChange={setN} />
          <Slider label="blockDim.x" value={block} min={32} max={1024} step={32} onChange={setBlock} />
          <Slider label="blockIdx.x" value={safeBlock} min={0} max={Math.max(grid - 1, 0)} onChange={setSampleBlock} />
          <Slider label="threadIdx.x" value={safeThread} min={0} max={block - 1} onChange={setSampleThread} />
        </div>
        <div className="visual-panel">
          <div className="stats-row">
            <Stat label="gridDim.x" value={String(grid)} tone="good" />
            <Stat label="Всего потоков" value={totalThreads.toLocaleString("ru-RU")} />
            <Stat label="Guard отсеет" value={waste.toLocaleString("ru-RU")} tone={waste > block / 2 ? "warn" : "neutral"} />
          </div>
          <div className="formula-card">
            <code>i = blockIdx.x * blockDim.x + threadIdx.x</code>
            <strong>
              {safeBlock} * {block} + {safeThread} = {globalIndex}
            </strong>
            <span className={inBounds ? "badge ok" : "badge warn"}>{inBounds ? "i < n, поток работает" : "i >= n, guard выходит"}</span>
          </div>
          <div className="block-strip">
            {range(visibleBlocks).map((blockIndex) => (
              <div className={`cuda-block ${blockIndex === safeBlock ? "selected" : ""}`} key={blockIndex}>
                <span>B{blockIndex}</span>
                <div>
                  {range(threadsPerPreview).map((threadIndex) => {
                    const representedThread = Math.floor((threadIndex / threadsPerPreview) * block);
                    const representedGlobal = blockIndex * block + representedThread;
                    const selected = blockIndex === safeBlock && Math.abs(representedThread - safeThread) < block / threadsPerPreview;
                    return (
                      <i
                        key={threadIndex}
                        className={`${representedGlobal < n ? "active" : "inactive"} ${selected ? "picked" : ""}`}
                        title={`thread ~${representedThread}`}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </LabShell>
  );
}

function WarpLab() {
  const [threshold, setThreshold] = useState(18);
  const [pattern, setPattern] = useState<"split" | "checker" | "cluster">("split");
  const lanes = range(32).map((lane) => {
    if (pattern === "checker") return lane % 2 === 0;
    if (pattern === "cluster") return lane % 8 < 6;
    return lane < threshold;
  });
  const branchA = lanes.filter(Boolean).length;
  const branchB = 32 - branchA;
  const divergent = branchA > 0 && branchB > 0;
  const efficiency = divergent ? 50 : 100;

  return (
    <LabShell
      icon={<GitBranch size={20} />}
      title="Warp divergence"
      caption="Один warp содержит 32 lanes. Если lanes расходятся по веткам, ветки исполняются по очереди."
    >
      <div className="lab-grid">
        <div className="control-panel">
          <label className="lab-control">
            <span>Паттерн данных</span>
            <select value={pattern} onChange={(event) => setPattern(event.target.value as "split" | "checker" | "cluster")}>
              <option value="split">Половина массива выше порога</option>
              <option value="checker">Через один lane</option>
              <option value="cluster">Кластеры по 8 lanes</option>
            </select>
          </label>
          {pattern === "split" && <Slider label="Порог ветки A" value={threshold} min={0} max={32} onChange={setThreshold} />}
          <div className="stats-row stacked">
            <Stat label="Ветка A" value={`${branchA} lanes`} tone={branchA === 32 ? "good" : "neutral"} />
            <Stat label="Ветка B" value={`${branchB} lanes`} />
            <Stat label="SIMT эффективность" value={`${efficiency}%`} tone={divergent ? "warn" : "good"} />
          </div>
        </div>
        <div className="visual-panel">
          <div className="warp-grid">
            {lanes.map((isA, lane) => (
              <div className={`lane ${isA ? "lane-a" : "lane-b"}`} key={lane}>
                <span>{lane}</span>
              </div>
            ))}
          </div>
          <div className="branch-timeline">
            <div className="branch-pass pass-a" style={{ width: `${Math.max(branchA, 1) * 3}%` }}>
              if branch: {branchA} active lanes
            </div>
            {divergent && (
              <div className="branch-pass pass-b" style={{ width: `${Math.max(branchB, 1) * 3}%` }}>
                else branch: {branchB} active lanes
              </div>
            )}
          </div>
          <p className="lab-note">
            {divergent
              ? "Divergence не делает результат неправильным, но часть lanes простаивает на каждой ветке."
              : "Все lanes идут одной веткой, warp исполняет путь без сериализации branches."}
          </p>
        </div>
      </div>
    </LabShell>
  );
}

const memoryStrategies = {
  coalesced: {
    label: "Global coalesced",
    latency: 48,
    bandwidth: 88,
    reuse: 28,
    text: "Соседние lanes читают соседние адреса. Это базовый быстрый паттерн global memory.",
  },
  scattered: {
    label: "Global scattered",
    latency: 82,
    bandwidth: 32,
    reuse: 16,
    text: "Адреса разлетаются, memory transactions используются хуже.",
  },
  shared: {
    label: "Shared tile",
    latency: 22,
    bandwidth: 94,
    reuse: 92,
    text: "Block один раз грузит tile из global memory и много раз переиспользует его из shared.",
  },
  constant: {
    label: "Constant broadcast",
    latency: 18,
    bandwidth: 78,
    reuse: 100,
    text: "Лучший случай constant memory: все lanes читают один и тот же адрес.",
  },
  pinned: {
    label: "Pinned transfer",
    latency: 36,
    bandwidth: 82,
    reuse: 42,
    text: "Pinned host memory помогает async H2D/D2H copies и overlap со streams.",
  },
  unified: {
    label: "Unified page migration",
    latency: 66,
    bandwidth: 52,
    reuse: 58,
    text: "Единый указатель удобен, но page faults и миграции нужно контролировать.",
  },
};

function MemoryLab() {
  const [strategyKey, setStrategyKey] = useState<keyof typeof memoryStrategies>("coalesced");
  const strategy = memoryStrategies[strategyKey];

  return (
    <LabShell
      icon={<MemoryStick size={20} />}
      title="Иерархия памяти"
      caption="Выбери паттерн доступа и сравни задержку, bandwidth и reuse."
    >
      <div className="lab-grid">
        <div className="control-panel">
          <label className="lab-control">
            <span>Паттерн</span>
            <select value={strategyKey} onChange={(event) => setStrategyKey(event.target.value as keyof typeof memoryStrategies)}>
              {Object.entries(memoryStrategies).map(([key, item]) => (
                <option value={key} key={key}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <MetricBar label="Latency cost" value={strategy.latency} inverse />
          <MetricBar label="Effective bandwidth" value={strategy.bandwidth} />
          <MetricBar label="Data reuse" value={strategy.reuse} />
        </div>
        <div className="visual-panel memory-map">
          <div className="memory-node host">Host RAM</div>
          <ArrowRight className="memory-arrow" />
          <div className={`memory-node global ${strategyKey === "scattered" ? "shaky" : ""}`}>Global memory</div>
          <ArrowRight className="memory-arrow" />
          <div className={`memory-node shared ${strategyKey === "shared" ? "hot" : ""}`}>Shared / L1</div>
          <ArrowRight className="memory-arrow" />
          <div className="memory-node regs">Registers</div>
          <div className={`data-pulse ${strategyKey}`} />
          <p className="lab-note">{strategy.text}</p>
        </div>
      </div>
    </LabShell>
  );
}

function MetricBar({ label, value, inverse = false }: { label: string; value: number; inverse?: boolean }) {
  const tone = inverse ? 100 - value : value;
  return (
    <div className="metric">
      <div>
        <span>{label}</span>
        <strong>{value}%</strong>
      </div>
      <div className="metric-track">
        <i style={{ width: `${value}%` }} className={tone > 70 ? "good" : tone > 42 ? "mid" : "bad"} />
      </div>
    </div>
  );
}

function SharedBankLab() {
  const [stride, setStride] = useState(1);
  const lanes = range(32).map((lane) => (lane * stride) % 32);
  const bankCounts = range(32).map((bank) => lanes.filter((item) => item === bank).length);
  const maxConflict = Math.max(...bankCounts);
  const uniqueBanks = bankCounts.filter(Boolean).length;

  return (
    <LabShell
      icon={<Shuffle size={20} />}
      title="Bank conflicts в shared memory"
      caption="Stride доступа определяет, сколько lanes спорят за один bank."
    >
      <div className="lab-grid">
        <div className="control-panel">
          <Slider label="Stride" value={stride} min={1} max={64} onChange={setStride} />
          <div className="stats-row stacked">
            <Stat label="Занято banks" value={`${uniqueBanks}/32`} tone={uniqueBanks === 32 ? "good" : "warn"} />
            <Stat label="Worst conflict" value={`${maxConflict}x`} tone={maxConflict === 1 ? "good" : "warn"} />
          </div>
          <p className="lab-note">
            {maxConflict === 1
              ? "Каждый lane попал в свой bank: конфликтов нет."
              : "Попробуй добавить padding к ширине tile, чтобы stride перестал быть кратен 32."}
          </p>
        </div>
        <div className="visual-panel">
          <div className="bank-grid">
            {bankCounts.map((count, bank) => (
              <div className={`bank ${count > 1 ? "conflict" : count === 1 ? "used" : ""}`} key={bank}>
                <span>{bank}</span>
                <strong>{count}</strong>
              </div>
            ))}
          </div>
          <div className="lane-bank-row">
            {range(32).map((lane) => (
              <span key={lane} className={bankCounts[lanes[lane]] > 1 ? "conflict" : "ok"}>
                L{lane}-&gt;B{lanes[lane]}
              </span>
            ))}
          </div>
        </div>
      </div>
    </LabShell>
  );
}

function ReductionLab() {
  const [count, setCount] = useState(16);
  const [step, setStep] = useState(0);
  const baseValues = useMemo(() => [3, 1, 4, 1, 5, 9, 2, 6, 5, 3, 5, 8, 9, 7, 9, 3, 2, 3, 8, 4, 6, 2, 6, 4, 3, 3, 8, 3, 2, 7, 9, 5], []);
  const levels = useMemo(() => {
    const result: number[][] = [baseValues.slice(0, count)];
    while (result[result.length - 1].length > 1) {
      const prev = result[result.length - 1];
      const next = range(Math.ceil(prev.length / 2)).map((index) => (prev[index * 2] ?? 0) + (prev[index * 2 + 1] ?? 0));
      result.push(next);
    }
    return result;
  }, [baseValues, count]);
  const safeStep = Math.min(step, levels.length - 1);
  const current = levels[safeStep];
  const total = levels[levels.length - 1][0];

  return (
    <LabShell
      icon={<Sigma size={20} />}
      title="Параллельная reduction"
      caption="Каждый шаг вдвое уменьшает число активных значений."
    >
      <div className="lab-grid">
        <div className="control-panel">
          <Slider
            label="Элементов в block"
            value={count}
            min={8}
            max={32}
            step={8}
            onChange={(value) => {
              setCount(value);
              setStep(0);
            }}
          />
          <div className="button-row">
            <button className="icon-button" onClick={() => setStep(0)} aria-label="Сбросить reduction">
              <RotateCcw size={16} />
            </button>
            <button className="primary-action" onClick={() => setStep((value) => Math.min(value + 1, levels.length - 1))}>
              <Play size={16} />
              Следующий шаг
            </button>
          </div>
          <div className="stats-row stacked">
            <Stat label="Шаг" value={`${safeStep}/${levels.length - 1}`} />
            <Stat label="Итоговая сумма" value={String(total)} tone="good" />
          </div>
        </div>
        <div className="visual-panel">
          <div className="reduction-stage">
            {current.map((value, index) => (
              <div className="reduce-cell" key={`${safeStep}-${index}`}>
                <span>{index}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <div className="reduction-tree">
            {levels.map((level, index) => (
              <div className={`tree-level ${index === safeStep ? "current" : ""}`} key={index}>
                {level.map((value, valueIndex) => (
                  <i key={valueIndex} style={{ height: `${Math.max(12, value * 2)}px` }} title={String(value)} />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </LabShell>
  );
}

function AtomicLab() {
  const [threads, setThreads] = useState(64);
  const [contention, setContention] = useState(80);
  const [atomic, setAtomic] = useState(true);
  const [run, setRun] = useState(1);
  const collisionFactor = contention / 100;
  const lost = atomic ? 0 : Math.round(threads * collisionFactor * (0.25 + (run % 5) * 0.06));
  const observed = threads - lost;

  return (
    <LabShell
      icon={<Zap size={20} />}
      title="Atomics против race condition"
      caption="Много потоков увеличивают один счетчик. Без atomic часть обновлений теряется."
    >
      <div className="lab-grid">
        <div className="control-panel">
          <Slider label="Потоков" value={threads} min={8} max={256} step={8} onChange={setThreads} />
          <Slider label="Contention" value={contention} min={0} max={100} step={5} unit="%" onChange={setContention} />
          <label className="toggle-line">
            <input type="checkbox" checked={atomic} onChange={(event) => setAtomic(event.target.checked)} />
            Использовать atomicAdd
          </label>
          <button className="primary-action" onClick={() => setRun((value) => value + 1)}>
            <Play size={16} />
            Запустить попытку
          </button>
        </div>
        <div className="visual-panel">
          <div className="stats-row">
            <Stat label="Ожидалось" value={String(threads)} />
            <Stat label="Получилось" value={String(observed)} tone={atomic ? "good" : "warn"} />
            <Stat label="Потеряно" value={String(lost)} tone={lost === 0 ? "good" : "warn"} />
          </div>
          <div className="atomic-race">
            {range(Math.min(threads, 96)).map((index) => (
              <i
                key={index}
                className={atomic ? "atomic" : index % Math.max(2, Math.round(10 - contention / 12)) === 0 ? "lost" : "racy"}
                style={{ animationDelay: `${(index % 16) * 40}ms` }}
              />
            ))}
          </div>
          <p className="lab-note">
            {atomic
              ? "`atomicAdd` сериализует обновление конкретного адреса и сохраняет корректность."
              : "Без atomic несколько потоков читают старое значение и перезаписывают друг друга."}
          </p>
        </div>
      </div>
    </LabShell>
  );
}

function StreamsLab() {
  const [streamCount, setStreamCount] = useState(3);
  const [chunks, setChunks] = useState(6);
  const [copyMs, setCopyMs] = useState(3);
  const [kernelMs, setKernelMs] = useState(6);
  const [copyBackMs, setCopyBackMs] = useState(3);
  const schedule = useMemo(() => {
    const available = range(streamCount).map(() => 0);
    const tasks: Array<{ stream: number; label: string; kind: string; start: number; end: number; chunk: number }> = [];
    range(chunks).forEach((chunk) => {
      const stream = chunk % streamCount;
      let start = available[stream];
      [
        ["H2D", "copy", copyMs],
        ["Kernel", "kernel", kernelMs],
        ["D2H", "copyBack", copyBackMs],
      ].forEach(([label, kind, duration]) => {
        const numericDuration = Number(duration);
        tasks.push({ stream, label: `${label} ${chunk}`, kind: String(kind), start, end: start + numericDuration, chunk });
        start += numericDuration;
      });
      available[stream] = start;
    });
    return { tasks, total: Math.max(...available) };
  }, [chunks, copyBackMs, copyMs, kernelMs, streamCount]);
  const sequential = chunks * (copyMs + kernelMs + copyBackMs);
  const speedup = sequential / schedule.total;

  return (
    <LabShell
      icon={<Timer size={20} />}
      title="Streams и overlap"
      caption="Операции внутри stream упорядочены, а разные streams могут перекрываться."
    >
      <div className="lab-grid">
        <div className="control-panel">
          <Slider label="Streams" value={streamCount} min={1} max={4} onChange={setStreamCount} />
          <Slider label="Chunks" value={chunks} min={1} max={12} onChange={setChunks} />
          <Slider label="H2D copy" value={copyMs} min={1} max={10} unit="ms" onChange={setCopyMs} />
          <Slider label="Kernel" value={kernelMs} min={1} max={14} unit="ms" onChange={setKernelMs} />
          <Slider label="D2H copy" value={copyBackMs} min={1} max={10} unit="ms" onChange={setCopyBackMs} />
        </div>
        <div className="visual-panel">
          <div className="stats-row">
            <Stat label="Sequential" value={`${sequential} ms`} />
            <Stat label="Overlapped" value={`${schedule.total} ms`} tone="good" />
            <Stat label="Speedup" value={`${speedup.toFixed(2)}x`} tone={speedup > 1.4 ? "good" : "neutral"} />
          </div>
          <div className="timeline">
            {range(streamCount).map((stream) => (
              <div className="timeline-row" key={stream}>
                <span>S{stream}</span>
                <div>
                  {schedule.tasks
                    .filter((task) => task.stream === stream)
                    .map((task) => (
                      <i
                        key={`${task.stream}-${task.chunk}-${task.kind}`}
                        className={`task ${task.kind}`}
                        style={{
                          left: `${(task.start / schedule.total) * 100}%`,
                          width: `${Math.max(3, ((task.end - task.start) / schedule.total) * 100)}%`,
                        }}
                        title={`${task.label}: ${task.start}-${task.end}ms`}
                      >
                        {task.label}
                      </i>
                    ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </LabShell>
  );
}

function OccupancyLab() {
  const [threads, setThreads] = useState(256);
  const [registers, setRegisters] = useState(48);
  const [sharedKb, setSharedKb] = useState(16);
  const maxThreads = 2048;
  const maxWarps = 64;
  const maxRegisters = 65_536;
  const maxSharedKb = 100;
  const maxBlocks = 32;
  const threadBlocks = Math.floor(maxThreads / threads);
  const registerBlocks = Math.floor(maxRegisters / Math.max(1, registers * threads));
  const sharedBlocks = sharedKb === 0 ? maxBlocks : Math.floor(maxSharedKb / sharedKb);
  const blocks = Math.max(0, Math.min(maxBlocks, threadBlocks, registerBlocks, sharedBlocks));
  const warps = blocks * Math.ceil(threads / 32);
  const occupancy = Math.min(100, Math.round((warps / maxWarps) * 100));
  const limits = [
    ["threads", threadBlocks],
    ["registers", registerBlocks],
    ["shared memory", sharedBlocks],
    ["block limit", maxBlocks],
  ].sort((a, b) => Number(a[1]) - Number(b[1]));

  return (
    <LabShell
      icon={<Gauge size={20} />}
      title="Occupancy estimator"
      caption="Упрощенная модель SM: 2048 threads, 64 warps, 65536 registers, 100 KiB shared memory."
    >
      <div className="lab-grid">
        <div className="control-panel">
          <Slider label="Threads/block" value={threads} min={32} max={1024} step={32} onChange={setThreads} />
          <Slider label="Registers/thread" value={registers} min={8} max={160} step={4} onChange={setRegisters} />
          <Slider label="Shared/block" value={sharedKb} min={0} max={96} step={4} unit="KiB" onChange={setSharedKb} />
        </div>
        <div className="visual-panel">
          <div className="occupancy-ring" style={{ "--value": `${occupancy * 3.6}deg` } as React.CSSProperties}>
            <strong>{occupancy}%</strong>
            <span>occupancy</span>
          </div>
          <div className="stats-row">
            <Stat label="Blocks/SM" value={String(blocks)} tone={blocks > 0 ? "good" : "warn"} />
            <Stat label="Warps/SM" value={`${warps}/${maxWarps}`} />
            <Stat label="Главный лимит" value={String(limits[0][0])} tone={occupancy < 40 ? "warn" : "neutral"} />
          </div>
          <div className="resource-bars">
            <MetricBar label="Threads budget" value={Math.min(100, (threads * blocks * 100) / maxThreads)} />
            <MetricBar label="Register budget" value={Math.min(100, (registers * threads * blocks * 100) / maxRegisters)} />
            <MetricBar label="Shared budget" value={Math.min(100, sharedKb === 0 ? 0 : (sharedKb * blocks * 100) / maxSharedKb)} />
          </div>
        </div>
      </div>
    </LabShell>
  );
}

function TilingLab() {
  const [n, setN] = useState(512);
  const [tile, setTile] = useState(16);
  const tilesPerAxis = Math.ceil(n / tile);
  const sharedKb = (2 * tile * tile * 4) / 1024;
  const naiveReads = 2 * n * n * n;
  const tiledReads = Math.ceil(naiveReads / tile);
  const reduction = naiveReads / tiledReads;
  const preview = Math.min(tilesPerAxis, 8);

  return (
    <LabShell
      icon={<Layers3 size={20} />}
      title="Tiling для matrix multiply"
      caption="Tile size увеличивает reuse global memory, но потребляет shared memory."
    >
      <div className="lab-grid">
        <div className="control-panel">
          <Slider label="N x N" value={n} min={128} max={2048} step={128} onChange={setN} />
          <Slider label="Tile" value={tile} min={8} max={32} step={8} onChange={setTile} />
          <div className="stats-row stacked">
            <Stat label="Tiles/axis" value={String(tilesPerAxis)} />
            <Stat label="Shared/block" value={`${sharedKb.toFixed(1)} KiB`} tone={sharedKb <= 48 ? "good" : "warn"} />
            <Stat label="Read reduction" value={`${reduction.toFixed(1)}x`} tone="good" />
          </div>
        </div>
        <div className="visual-panel">
          <div className="tile-matrix" style={{ gridTemplateColumns: `repeat(${preview}, 1fr)` }}>
            {range(preview * preview).map((index) => (
              <i key={index} className={index % (preview + 1) === 0 ? "active" : ""} />
            ))}
          </div>
          <div className="tile-flow">
            <span>A tile</span>
            <ArrowRight size={16} />
            <span>Shared</span>
            <ArrowRight size={16} />
            <span>Accum C</span>
          </div>
          <p className="lab-note">Чем больше tile, тем больше reuse, но тем выше давление на shared memory и registers.</p>
        </div>
      </div>
    </LabShell>
  );
}

function UnifiedMemoryLab() {
  const [pages, setPages] = useState(12);
  const [prefetch, setPrefetch] = useState(true);
  const [cpuTouches, setCpuTouches] = useState(25);
  const migrations = prefetch ? Math.ceil((pages * cpuTouches) / 100) : pages + Math.ceil((pages * cpuTouches) / 70);
  const owners = range(pages).map((page) => {
    if (!prefetch && page % 3 === 0) return "cpu";
    if (cpuTouches > 50 && page % 4 === 0) return "cpu";
    return "gpu";
  });

  return (
    <LabShell
      icon={<Activity size={20} />}
      title="Unified Memory migration"
      caption="Managed pointer один, но страницы переезжают между CPU и GPU."
    >
      <div className="lab-grid">
        <div className="control-panel">
          <Slider label="Pages" value={pages} min={4} max={24} onChange={setPages} />
          <Slider label="CPU touches" value={cpuTouches} min={0} max={100} step={5} unit="%" onChange={setCpuTouches} />
          <label className="toggle-line">
            <input type="checkbox" checked={prefetch} onChange={(event) => setPrefetch(event.target.checked)} />
            Prefetch на GPU перед kernel
          </label>
          <Stat label="Оценка migrations" value={String(migrations)} tone={migrations < pages / 2 ? "good" : "warn"} />
        </div>
        <div className="visual-panel unified-map">
          <div className="um-side">CPU</div>
          <div className="page-strip">
            {owners.map((owner, page) => (
              <i key={page} className={owner}>
                {page}
              </i>
            ))}
          </div>
          <div className="um-side gpu">GPU</div>
          <p className="lab-note">
            {prefetch
              ? "Prefetch переносит страницы заранее, поэтому kernel меньше платит за page faults."
              : "Без prefetch первые GPU accesses могут платить за миграцию страниц во время kernel."}
          </p>
        </div>
      </div>
    </LabShell>
  );
}

function ErrorsLab() {
  const [scenario, setScenario] = useState<"ok" | "badConfig" | "oob" | "async">("oob");
  const states = {
    ok: {
      launch: "cudaSuccess",
      sync: "cudaSuccess",
      message: "Конфигурация корректна, kernel пишет только в пределах массива.",
    },
    badConfig: {
      launch: "cudaErrorLaunchOutOfResources",
      sync: "не запускаем",
      message: "Слишком много threads/registers/shared memory: ошибка видна сразу после launch.",
    },
    oob: {
      launch: "cudaSuccess",
      sync: "cudaErrorIllegalAddress",
      message: "Launch поставлен в очередь, но illegal access обнаруживается при синхронизации.",
    },
    async: {
      launch: "cudaSuccess",
      sync: "cudaErrorLaunchFailure",
      message: "Асинхронная ошибка может всплыть на следующем runtime API вызове.",
    },
  };
  const current = states[scenario];

  return (
    <LabShell
      icon={<AlertTriangle size={20} />}
      title="Где появляется ошибка"
      caption="Разделяй проверку launch configuration и проверку выполнения kernel."
    >
      <div className="lab-grid">
        <div className="control-panel">
          <label className="lab-control">
            <span>Сценарий</span>
            <select value={scenario} onChange={(event) => setScenario(event.target.value as "ok" | "badConfig" | "oob" | "async")}>
              <option value="ok">Корректный kernel</option>
              <option value="badConfig">Слишком большой launch</option>
              <option value="oob">Out-of-bounds write</option>
              <option value="async">Delayed failure</option>
            </select>
          </label>
          <p className="lab-note">{current.message}</p>
        </div>
        <div className="visual-panel">
          <div className="error-flow">
            <StepCard label="kernel<<<grid, block>>>" value="queued" tone="neutral" />
            <ArrowRight size={18} />
            <StepCard label="cudaGetLastError" value={current.launch} tone={current.launch === "cudaSuccess" ? "good" : "warn"} />
            <ArrowRight size={18} />
            <StepCard label="cudaDeviceSynchronize" value={current.sync} tone={current.sync === "cudaSuccess" ? "good" : "warn"} />
          </div>
        </div>
      </div>
    </LabShell>
  );
}

function StepCard({ label, value, tone }: { label: string; value: string; tone: "neutral" | "good" | "warn" }) {
  return (
    <div className={`step-card ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function GraphsLab() {
  const [ops, setOps] = useState(5);
  const [iterations, setIterations] = useState(1000);
  const [launchUs, setLaunchUs] = useState(12);
  const graphBuildUs = ops * 45;
  const rawOverhead = ops * iterations * launchUs;
  const graphOverhead = graphBuildUs + iterations * Math.max(1, launchUs * 0.35);
  const saved = Math.max(0, 100 - Math.round((graphOverhead / rawOverhead) * 100));

  return (
    <LabShell
      icon={<Layers3 size={20} />}
      title="CUDA Graph overhead"
      caption="Граф стоит построить, когда одна и та же цепочка запускается много раз."
    >
      <div className="lab-grid">
        <div className="control-panel">
          <Slider label="Операций в pipeline" value={ops} min={2} max={12} onChange={setOps} />
          <Slider label="Повторов" value={iterations} min={10} max={5000} step={10} onChange={setIterations} />
          <Slider label="Launch overhead" value={launchUs} min={3} max={40} unit="us" onChange={setLaunchUs} />
          <Stat label="Overhead saving" value={`${saved}%`} tone={saved > 40 ? "good" : "neutral"} />
        </div>
        <div className="visual-panel">
          <div className="graph-nodes">
            {range(ops).map((op) => (
              <div className="graph-node" key={op}>
                {op === 0 ? "H2D" : op === ops - 1 ? "D2H" : `K${op}`}
              </div>
            ))}
          </div>
          <div className="compare-bars">
            <div>
              <span>Обычные launches</span>
              <i style={{ width: "100%" }} />
              <strong>{Math.round(rawOverhead / 1000).toLocaleString("ru-RU")} ms</strong>
            </div>
            <div>
              <span>Graph launch</span>
              <i className="good" style={{ width: `${Math.max(6, (graphOverhead / rawOverhead) * 100)}%` }} />
              <strong>{Math.round(graphOverhead / 1000).toLocaleString("ru-RU")} ms</strong>
            </div>
          </div>
        </div>
      </div>
    </LabShell>
  );
}
