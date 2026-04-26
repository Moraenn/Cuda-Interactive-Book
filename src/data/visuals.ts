export type VisualKind =
  | "cuda-map"
  | "index-grid"
  | "warp-branch"
  | "memory-hierarchy"
  | "copy-pipeline"
  | "bank-conflict"
  | "reduction-tree"
  | "atomic-counter"
  | "streams-overlap"
  | "occupancy-sm"
  | "tiling-matmul"
  | "unified-pages"
  | "error-timeline"
  | "graph-capture";

export type LessonVisual = {
  kind: VisualKind;
  title: string;
  caption: string;
  picture: string;
  frames: string[];
};

export const lessonVisuals: Record<string, LessonVisual> = {
  "start-map": {
    kind: "cuda-map",
    title: "Host запускает, GPU исполняет",
    caption: "Схема показывает путь данных: CPU готовит массив, копирует его в device memory, запускает kernel и забирает результат.",
    picture: "Думай о CUDA-программе как о двух частях: обычный C++ диспетчер на CPU и массовый исполнитель на GPU.",
    frames: [
      "Host выделяет device memory.",
      "Input копируется из RAM в global memory GPU.",
      "Kernel размножается на тысячи потоков.",
      "Результат возвращается на CPU.",
    ],
  },
  "kernel-indexing": {
    kind: "index-grid",
    title: "Как поток находит свой элемент",
    caption: "Каждый поток получает координаты внутри block/grid и переводит их в глобальный индекс массива.",
    picture: "Один block покрывает непрерывный кусок массива; последний block часто содержит лишние threads.",
    frames: [
      "Выбирается block.",
      "Внутри block выбирается thread.",
      "Считается `blockIdx.x * blockDim.x + threadIdx.x`.",
      "Guard решает, можно ли читать `data[i]`.",
    ],
  },
  "warp-simd": {
    kind: "warp-branch",
    title: "Warp divergence как кадры выполнения",
    caption: "Если lanes одного warp попадают в разные ветки, GPU показывает эти ветки как две последовательные фазы.",
    picture: "Зеленые lanes идут в `if`, желтые lanes идут в `else`. Результат корректный, но часть lanes ждет.",
    frames: [
      "Warp читает условие для 32 lanes.",
      "Активируется маска lanes ветки `if`.",
      "Активируется маска lanes ветки `else`.",
      "Пути снова сходятся после branch.",
    ],
  },
  "memory-model": {
    kind: "memory-hierarchy",
    title: "Пирамида памяти CUDA",
    caption: "Чем ближе память к потоку, тем она быстрее и меньше. Shared memory ускоряет reuse внутри block.",
    picture: "Registers и shared memory быстрые, global memory большая, transfers через PCIe/NVLink дороже.",
    frames: [
      "Поток читает register.",
      "Block переиспользует shared tile.",
      "Warp делает coalesced global read.",
      "Host-device copy дороже всех локальных обращений.",
    ],
  },
  "host-device-memory": {
    kind: "copy-pipeline",
    title: "Жизненный цикл буфера",
    caption: "Выделение, копирование на GPU, kernel, копирование результата и освобождение памяти идут как pipeline.",
    picture: "Главное не перепутать направления стрелок HostToDevice и DeviceToHost.",
    frames: [
      "`cudaMalloc` создает device buffer.",
      "`cudaMemcpyHostToDevice` загружает input.",
      "Kernel читает и пишет device memory.",
      "`cudaMemcpyDeviceToHost` возвращает output.",
    ],
  },
  "shared-bank-conflicts": {
    kind: "bank-conflict",
    title: "Почему padding убирает bank conflicts",
    caption: "Stride, кратный числу banks, собирает lanes в одни и те же banks. Padding меняет mapping адресов.",
    picture: "Один лишний столбец в tile может изменить физический stride без изменения математики.",
    frames: [
      "Lanes читают shared memory без padding.",
      "Несколько lanes попадают в один bank.",
      "Добавляется `+1` колонка padding.",
      "Lanes распределяются по banks равномернее.",
    ],
  },
  reductions: {
    kind: "reduction-tree",
    title: "Reduction как турнирная сетка",
    caption: "На каждом шаге половина потоков складывает пары значений, пока не останется один partial result.",
    picture: "Shared memory хранит промежуточные суммы блока между шагами дерева.",
    frames: [
      "Каждый поток кладет значение в shared memory.",
      "Пары суммируются с большим stride.",
      "Stride уменьшается вдвое.",
      "`tid == 0` пишет partial result.",
    ],
  },
  "atomics-races": {
    kind: "atomic-counter",
    title: "Race condition и atomic очередь",
    caption: "Обычный increment теряет обновления, а atomicAdd превращает спор за счетчик в корректную очередь.",
    picture: "Atomics защищают один адрес, но при сильном contention могут стать узким местом.",
    frames: [
      "Несколько threads читают старый counter.",
      "Обычная запись теряет часть increments.",
      "`atomicAdd` сериализует update одного адреса.",
      "Все increments учтены.",
    ],
  },
  "streams-events": {
    kind: "streams-overlap",
    title: "Overlap через несколько streams",
    caption: "Внутри stream порядок строгий, но разные streams позволяют перекрывать H2D, kernel и D2H для разных chunks.",
    picture: "Pinned memory и async copies нужны, чтобы timeline действительно перекрывался.",
    frames: [
      "Stream 0 копирует chunk A.",
      "Stream 0 считает, stream 1 копирует chunk B.",
      "Stream 0 возвращает result, stream 1 считает.",
      "Pipeline выходит на устойчивый overlap.",
    ],
  },
  "occupancy-performance": {
    kind: "occupancy-sm",
    title: "Ресурсы SM ограничивают resident blocks",
    caption: "Threads, registers и shared memory делят один SM. Самый жесткий ресурс задает occupancy.",
    picture: "Высокий occupancy помогает скрывать latency, но не гарантирует максимальную скорость.",
    frames: [
      "Block занимает threads budget.",
      "Registers уменьшают число resident blocks.",
      "Shared memory tile занимает on-chip storage.",
      "SM планирует active warps.",
    ],
  },
  "matmul-tiling": {
    kind: "tiling-matmul",
    title: "Matrix multiply через tiles",
    caption: "Block загружает tile A и tile B в shared memory, затем много раз переиспользует их для накопления C.",
    picture: "Tiling уменьшает число global reads, потому что один загруженный элемент участвует в нескольких FMA.",
    frames: [
      "Выбирается tile результата C.",
      "Загружается tile A.",
      "Загружается tile B.",
      "Threads накапливают `acc` для C.",
    ],
  },
  "unified-memory": {
    kind: "unified-pages",
    title: "Managed pages мигрируют между CPU и GPU",
    caption: "Unified pointer один, но страницы физически переезжают туда, где выполняется доступ.",
    picture: "Prefetch заранее переносит pages к GPU и уменьшает page faults внутри kernel.",
    frames: [
      "CPU инициализирует managed pages.",
      "Prefetch переносит pages к GPU.",
      "Kernel читает pages без первого fault.",
      "CPU может забрать pages обратно для анализа результата.",
    ],
  },
  "errors-debugging": {
    kind: "error-timeline",
    title: "Где всплывают ошибки CUDA",
    caption: "Launch error виден сразу после запуска, execution error часто становится заметен только на синхронизации.",
    picture: "Проверяй и launch status, и результат выполнения kernel.",
    frames: [
      "Host ставит kernel в очередь.",
      "`cudaGetLastError` проверяет launch.",
      "Kernel выполняется асинхронно.",
      "`cudaDeviceSynchronize` возвращает execution error.",
    ],
  },
  "graphs-libraries-next": {
    kind: "graph-capture",
    title: "CUDA Graph сохраняет повторяемый маршрут",
    caption: "Stream capture превращает цепочку copies/kernels в graph, который потом можно запускать дешевле.",
    picture: "Graph полезен, когда один и тот же pipeline повторяется много раз.",
    frames: [
      "Начинается stream capture.",
      "Copies и kernels становятся nodes.",
      "Graph instantiate подготавливает executable.",
      "Graph launch повторяет pipeline быстрым путем.",
    ],
  },
};
