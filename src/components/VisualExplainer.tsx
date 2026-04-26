import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, Video } from "lucide-react";
import type { LessonVisual, VisualKind } from "../data/visuals";

const range = (count: number) => Array.from({ length: count }, (_, index) => index);

export function VisualExplainer({ visual }: { visual: LessonVisual }) {
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(true);
  const frameCount = visual.frames.length;

  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setInterval(() => {
      setFrame((value) => (value + 1) % frameCount);
    }, 3200);
    return () => window.clearInterval(timer);
  }, [frameCount, playing]);

  const previous = () => {
    setPlaying(false);
    setFrame((value) => (value - 1 + frameCount) % frameCount);
  };

  const next = () => {
    setPlaying(false);
    setFrame((value) => (value + 1) % frameCount);
  };

  return (
    <section className="content-band visual-band human-visual-band">
      <div className="section-heading visual-heading">
        <div>
          <h2>
            <Video size={18} />
            Схема и покадровая анимация
          </h2>
          <p>{visual.caption}</p>
        </div>
        <div className="human-player-actions">
          <button className="icon-button" onClick={previous} aria-label="Предыдущий кадр">
            <ChevronLeft size={16} />
          </button>
          <button className="copy-button" onClick={() => setPlaying((value) => !value)}>
            {playing ? <Pause size={15} /> : <Play size={15} />}
            {playing ? "Пауза" : "Авто"}
          </button>
          <button className="icon-button" onClick={next} aria-label="Следующий кадр">
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="human-visual-layout">
        <div className="human-stage-panel">
          <div className="human-stage-topline">
            <div>
              <strong>{visual.title}</strong>
              <span>
                Кадр {frame + 1} из {frameCount}
              </span>
            </div>
            <div className="stage-dots" aria-label="Прогресс анимации">
              {visual.frames.map((item, index) => (
                <button
                  className={index === frame ? "active" : ""}
                  key={item}
                  onClick={() => {
                    setPlaying(false);
                    setFrame(index);
                  }}
                  aria-label={`Перейти к кадру ${index + 1}`}
                />
              ))}
            </div>
          </div>

          <StageScene kind={visual.kind} frame={frame} />

          <div className="stage-caption">
            <strong>{visual.frames[frame]}</strong>
            <p>{getStageExplanation(visual.kind, frame)}</p>
          </div>
        </div>

        <aside className="storyboard-panel">
          <h3>Раскадровка</h3>
          <p>{visual.picture}</p>
          <div className="storyboard-list">
            {visual.frames.map((item, index) => (
              <button
                className={index === frame ? "active" : ""}
                key={item}
                onClick={() => {
                  setPlaying(false);
                  setFrame(index);
                }}
              >
                <small>{String(index + 1).padStart(2, "0")}</small>
                <span>{item}</span>
              </button>
            ))}
          </div>
        </aside>
      </div>
    </section>
  );
}

function StageScene({ kind, frame }: { kind: VisualKind; frame: number }) {
  switch (kind) {
    case "cuda-map":
      return <CudaMapStage frame={frame} />;
    case "index-grid":
      return <IndexGridStage frame={frame} />;
    case "warp-branch":
      return <WarpBranchStage frame={frame} />;
    case "memory-hierarchy":
      return <MemoryHierarchyStage frame={frame} />;
    case "copy-pipeline":
      return <CopyPipelineStage frame={frame} />;
    case "bank-conflict":
      return <BankConflictStage frame={frame} />;
    case "reduction-tree":
      return <ReductionTreeStage frame={frame} />;
    case "atomic-counter":
      return <AtomicCounterStage frame={frame} />;
    case "streams-overlap":
      return <StreamsOverlapStage frame={frame} />;
    case "occupancy-sm":
      return <OccupancyStage frame={frame} />;
    case "tiling-matmul":
      return <TilingStage frame={frame} />;
    case "unified-pages":
      return <UnifiedPagesStage frame={frame} />;
    case "error-timeline":
      return <ErrorTimelineStage frame={frame} />;
    case "graph-capture":
      return <GraphCaptureStage frame={frame} />;
    default:
      return null;
  }
}

function activeClass(frame: number, index: number) {
  if (frame === index) return "active";
  if (frame > index) return "done";
  return "";
}

function FlowNode({ label, detail, state }: { label: string; detail?: string; state?: string }) {
  return (
    <div className={`human-node ${state ?? ""}`}>
      <strong>{label}</strong>
      {detail && <span>{detail}</span>}
    </div>
  );
}

function FlowArrow({ state }: { state?: string }) {
  return <div className={`human-arrow ${state ?? ""}`} />;
}

function ThreadGrid({ activeFrom = 0, activeTo = 0, warnFrom = 0 }: { activeFrom?: number; activeTo?: number; warnFrom?: number }) {
  return (
    <div className="human-thread-grid">
      {range(32).map((index) => (
        <i
          className={[
            index >= activeFrom && index <= activeTo ? "active" : "",
            warnFrom > 0 && index >= warnFrom ? "warn" : "",
          ].join(" ")}
          key={index}
        />
      ))}
    </div>
  );
}

function CudaMapStage({ frame }: { frame: number }) {
  return (
    <div className="human-scene human-flow-scene">
      <FlowNode label="CPU host" detail="C++ код" state={activeClass(frame, 0)} />
      <FlowArrow state={activeClass(frame, 1)} />
      <FlowNode label="Device memory" detail="global memory" state={activeClass(frame, 1)} />
      <FlowArrow state={activeClass(frame, 2)} />
      <FlowNode label="Kernel grid" detail="много потоков" state={activeClass(frame, 2)} />
      <FlowArrow state={activeClass(frame, 3)} />
      <FlowNode label="Host result" detail="output" state={activeClass(frame, 3)} />
      <div className="human-scene-note">
        {frame < 2 ? "Пока идет подготовка данных, GPU еще ничего не считает." : "Во время kernel CPU уже не исполняет тело функции за каждый элемент."}
      </div>
    </div>
  );
}

function IndexGridStage({ frame }: { frame: number }) {
  const selectedBlock = frame >= 0 ? 1 : -1;
  const selectedThread = frame >= 1 ? 5 : -1;
  return (
    <div className="human-scene">
      <div className="stage-grid-blocks">
        {range(4).map((block) => (
          <div className={`stage-block ${block === selectedBlock ? "active" : ""}`} key={block}>
            <strong>block {block}</strong>
            <div>
              {range(8).map((thread) => (
                <i className={block === selectedBlock && thread === selectedThread ? "selected" : ""} key={thread}>
                  {thread}
                </i>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className={`formula-strip ${frame >= 2 ? "active" : ""}`}>
        <code>i = 1 * 8 + 5 = 13</code>
      </div>
      <div className="array-strip">
        {range(20).map((index) => (
          <span className={index === 13 ? "active" : frame === 3 && index >= 16 ? "warn" : ""} key={index}>
            {index}
          </span>
        ))}
      </div>
      <div className={`guard-card ${frame === 3 ? "active" : ""}`}>guard: `if (i &lt; n)` отсекает хвост</div>
    </div>
  );
}

function WarpBranchStage({ frame }: { frame: number }) {
  return (
    <div className="human-scene">
      <div className="warp-stage-grid">
        {range(32).map((lane) => {
          const isIf = lane % 4 < 2;
          const active =
            frame === 0 ||
            (frame === 1 && isIf) ||
            (frame === 2 && !isIf) ||
            frame === 3;
          return (
            <i className={`${isIf ? "if-lane" : "else-lane"} ${active ? "active" : "dim"}`} key={lane}>
              {lane}
            </i>
          );
        })}
      </div>
      <div className="branch-stage-panels">
        <div className={frame === 1 ? "active" : frame > 1 ? "done" : ""}>ветка if</div>
        <div className={frame === 2 ? "active" : frame > 2 ? "done" : ""}>ветка else</div>
        <div className={frame === 3 ? "active" : ""}>merge</div>
      </div>
    </div>
  );
}

function MemoryHierarchyStage({ frame }: { frame: number }) {
  const layers = [
    ["Registers", "приватно для thread"],
    ["Shared memory", "общая внутри block"],
    ["Global memory", "большая device memory"],
    ["Host RAM", "CPU сторона"],
  ];
  return (
    <div className="human-scene memory-stage">
      {layers.map(([label, detail], index) => (
        <div className={`memory-stage-layer ${frame === index ? "active" : frame > index ? "done" : ""}`} key={label}>
          <strong>{label}</strong>
          <span>{detail}</span>
        </div>
      ))}
    </div>
  );
}

function CopyPipelineStage({ frame }: { frame: number }) {
  const steps = ["cudaMalloc", "HostToDevice", "kernel", "DeviceToHost"];
  return (
    <div className="human-scene pipeline-stage">
      {steps.map((step, index) => (
        <div className={`pipeline-stage-step ${activeClass(frame, index)}`} key={step}>
          <small>{index + 1}</small>
          <strong>{step}</strong>
        </div>
      ))}
      <div className="pipeline-warning">На каждом этапе важно, где физически лежит буфер.</div>
    </div>
  );
}

function BankConflictStage({ frame }: { frame: number }) {
  const padded = frame >= 2;
  return (
    <div className="human-scene bank-stage">
      <div className="bank-stage-row">
        {range(8).map((bank) => (
          <span className={frame === 1 && bank === 0 ? "conflict" : padded ? "active" : ""} key={bank}>
            bank {bank}
          </span>
        ))}
      </div>
      <div className="bank-stage-row lanes">
        {range(8).map((lane) => (
          <i className={frame === 1 && lane % 4 === 0 ? "conflict" : padded ? "spread" : ""} key={lane}>
            lane {lane}
          </i>
        ))}
      </div>
      <div className={`padding-explain ${padded ? "active" : ""}`}>shared tile width: {padded ? "33, stride изменен" : "32, stride конфликтует"}</div>
    </div>
  );
}

function ReductionTreeStage({ frame }: { frame: number }) {
  return (
    <div className="human-scene reduction-stage-human">
      <div className={`reduce-level ${frame === 0 ? "active" : "done"}`}>{range(8).map((i) => <span key={i}>{i + 1}</span>)}</div>
      <div className={`reduce-level ${frame === 1 ? "active" : frame > 1 ? "done" : ""}`}>{[3, 7, 11, 15].map((i) => <span key={i}>{i}</span>)}</div>
      <div className={`reduce-level ${frame === 2 ? "active" : frame > 2 ? "done" : ""}`}>{[10, 26].map((i) => <span key={i}>{i}</span>)}</div>
      <div className={`reduce-level root ${frame === 3 ? "active" : ""}`}><span>36</span></div>
    </div>
  );
}

function AtomicCounterStage({ frame }: { frame: number }) {
  return (
    <div className="human-scene atomic-stage">
      <div className="atomic-thread-grid">
        {range(12).map((index) => <i className={frame >= 0 ? "active" : ""} key={index}>T{index}</i>)}
      </div>
      <div className={`counter-read ${frame === 0 ? "active" : ""}`}>read counter = 41</div>
      <div className={`counter-race ${frame === 1 ? "active" : ""}`}>обычный `++`: часть записей потеряна</div>
      <div className={`counter-atomic ${frame === 2 ? "active" : frame === 3 ? "done" : ""}`}>atomicAdd очередь</div>
      <div className={`counter-result ${frame === 3 ? "active" : ""}`}>итог: все increments учтены</div>
    </div>
  );
}

function StreamsOverlapStage({ frame }: { frame: number }) {
  const rows = [
    ["H2D A", "Kernel A", "D2H A"],
    ["", "H2D B", "Kernel B", "D2H B"],
    ["", "", "H2D C", "Kernel C", "D2H C"],
  ];
  return (
    <div className="human-scene stream-stage">
      {rows.map((row, rowIndex) => (
        <div className="stream-stage-row" key={rowIndex}>
          <small>S{rowIndex}</small>
          {row.map((item, index) => (
            <span className={`${item ? "filled" : "empty"} ${frame === index ? "active" : frame > index ? "done" : ""}`} key={`${rowIndex}-${index}`}>
              {item}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

function OccupancyStage({ frame }: { frame: number }) {
  return (
    <div className="human-scene occupancy-stage-human">
      <div className="sm-stage-card">
        <strong>Streaming Multiprocessor</strong>
        <div>
          {range(8).map((block) => (
            <span className={block < (frame + 1) * 2 ? "active" : ""} key={block}>B{block}</span>
          ))}
        </div>
      </div>
      <div className="resource-stage-list">
        {["threads", "registers", "shared memory", "active warps"].map((item, index) => (
          <span className={frame === index ? "active" : frame > index ? "done" : ""} key={item}>{item}</span>
        ))}
      </div>
    </div>
  );
}

function TilingStage({ frame }: { frame: number }) {
  return (
    <div className="human-scene tiling-stage-human">
      <StageMatrix label="A" active={frame === 1 ? "row" : ""} />
      <div className={`shared-stage-box ${frame === 1 || frame === 2 ? "active" : frame === 3 ? "done" : ""}`}>shared memory</div>
      <StageMatrix label="B" active={frame === 2 ? "col" : ""} />
      <StageMatrix label="C" active={frame === 0 || frame === 3 ? "cell" : ""} />
    </div>
  );
}

function StageMatrix({ label, active }: { label: string; active: string }) {
  return (
    <div className={`stage-matrix ${active}`}>
      <strong>{label}</strong>
      {range(16).map((index) => <i key={index} />)}
    </div>
  );
}

function UnifiedPagesStage({ frame }: { frame: number }) {
  return (
    <div className="human-scene unified-stage-human">
      <FlowNode label="CPU" detail="инициализация" state={frame === 0 || frame === 3 ? "active" : ""} />
      <div className="managed-pages">
        {range(8).map((page) => (
          <span className={frame === 1 || frame === 2 ? "gpu" : "cpu"} key={page}>p{page}</span>
        ))}
      </div>
      <FlowNode label="GPU" detail="kernel access" state={frame === 1 || frame === 2 ? "active" : ""} />
      <div className={`prefetch-label ${frame === 1 ? "active" : ""}`}>cudaMemPrefetchAsync</div>
    </div>
  );
}

function ErrorTimelineStage({ frame }: { frame: number }) {
  const steps = ["kernel launch", "cudaGetLastError", "async kernel", "cudaDeviceSynchronize"];
  return (
    <div className="human-scene error-stage-human">
      {steps.map((step, index) => (
        <div className={`error-stage-step ${frame === index ? "active" : frame > index ? "done" : ""} ${index === 3 ? "danger" : ""}`} key={step}>
          <small>{index + 1}</small>
          <strong>{step}</strong>
        </div>
      ))}
    </div>
  );
}

function GraphCaptureStage({ frame }: { frame: number }) {
  return (
    <div className="human-scene graph-stage-human">
      <div className={`capture-banner ${frame === 0 ? "active" : frame > 0 ? "done" : ""}`}>stream capture</div>
      <div className="graph-stage-nodes">
        {["H2D", "kernel A", "kernel B", "D2H"].map((node, index) => (
          <span className={frame === 1 ? "active" : frame > 1 ? "done" : ""} key={node}>{node}</span>
        ))}
      </div>
      <div className={`graph-exec-box ${frame === 2 ? "active" : frame > 2 ? "done" : ""}`}>cudaGraphExec</div>
      <div className={`graph-launch-box ${frame === 3 ? "active" : ""}`}>fast repeated launch</div>
    </div>
  );
}

function getStageExplanation(kind: VisualKind, frame: number) {
  const text: Record<VisualKind, string[]> = {
    "cuda-map": [
      "CPU выполняет обычный C++ код и вызывает CUDA Runtime API. GPU пока не делает работу над элементами массива.",
      "Входные данные должны оказаться в памяти, доступной GPU. В классической модели это явное копирование.",
      "Kernel описывает действие одного потока, а launch создает сетку таких потоков.",
      "После синхронизации результат можно вернуть на CPU и использовать в обычной программе.",
    ],
    "index-grid": [
      "Сначала выбирается блок: он отвечает за непрерывный участок массива.",
      "Потом выбирается thread внутри блока. Его локальный номер еще не является глобальным индексом.",
      "Формула глобального индекса соединяет номер блока и номер потока.",
      "Guard защищает последний блок, где часть потоков может выйти за границу массива.",
    ],
    "warp-branch": [
      "Все lanes warp вычисляют условие, но могут получить разные ответы.",
      "Сначала исполняется ветка `if` только для lanes с активной маской.",
      "Затем исполняется `else` для второй маски. Остальные lanes в этот момент ждут.",
      "После branch warp снова идет общим потоком инструкций.",
    ],
    "memory-hierarchy": [
      "Registers самые быстрые, но приватные и ограниченные.",
      "Shared memory полезна, когда block переиспользует общий tile.",
      "Global memory большая, но требует аккуратного coalesced доступа.",
      "Host-device transfers дороже локальных обращений и должны быть крупными и редкими.",
    ],
    "copy-pipeline": [
      "Сначала создается device buffer. Host pointer и device pointer нельзя путать.",
      "Input копируется на GPU в правильном направлении.",
      "Kernel работает с device pointers, а не с `std::vector` на CPU.",
      "Output возвращается на CPU, после чего device memory можно освободить.",
    ],
    "bank-conflict": [
      "Lanes обращаются к shared memory по некоторому stride.",
      "Если stride неудачный, несколько lanes спорят за один bank.",
      "Padding меняет физическую ширину строки tile.",
      "После padding lanes чаще распределяются по разным banks.",
    ],
    "reduction-tree": [
      "Каждый поток кладет свой вклад в shared memory.",
      "Пары значений складываются, активных потоков становится меньше.",
      "Stride уменьшается, и дерево сжимает данные к началу массива.",
      "Один поток записывает partial result блока.",
    ],
    "atomic-counter": [
      "Много потоков хотят обновить один счетчик.",
      "Обычный increment раскладывается на read-add-write и может потерять записи.",
      "`atomicAdd` делает update одного адреса неделимым.",
      "Корректность восстановлена, но при contention появляется очередь.",
    ],
    "streams-overlap": [
      "Первый stream начинает копировать первый chunk.",
      "Пока stream 0 считает, stream 1 может копировать следующий chunk.",
      "Возврат результата одного chunk перекрывается с вычислением другого.",
      "Так pipeline снижает простой copy engines и compute engines.",
    ],
    "occupancy-sm": [
      "Block занимает часть лимита threads на SM.",
      "Registers на поток могут уменьшить число resident blocks.",
      "Shared memory tile тоже делит ограниченный бюджет SM.",
      "Итоговое число active warps определяет theoretical occupancy.",
    ],
    "tiling-matmul": [
      "Block отвечает за tile результата C.",
      "Tile A загружается в shared memory.",
      "Tile B загружается рядом, чтобы потоки могли переиспользовать оба tile.",
      "Каждый поток накапливает элемент C через несколько FMA.",
    ],
    "unified-pages": [
      "CPU может писать managed pointer напрямую.",
      "Prefetch заранее переносит pages ближе к GPU.",
      "Kernel читает pages без серии первых page faults.",
      "Если CPU снова анализирует результат, pages могут вернуться к CPU.",
    ],
    "error-timeline": [
      "Launch только ставит kernel в очередь.",
      "`cudaGetLastError` проверяет, удалось ли поставить запуск.",
      "Ошибка выполнения может случиться позже внутри kernel.",
      "Синхронизация возвращает execution error, например illegal address.",
    ],
    "graph-capture": [
      "Capture начинает записывать операции stream.",
      "Copies и kernels становятся nodes graph с зависимостями.",
      "Instantiate подготавливает graph к многократному запуску.",
      "Graph launch повторяет весь pipeline с меньшим overhead.",
    ],
  };
  return text[kind][frame] ?? "";
}
