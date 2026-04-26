export type LessonImage = {
  src: string;
  alt: string;
  title: string;
  caption: string;
  fit: "contain" | "cover";
  credit: string;
  license: string;
  sourceUrl: string;
};

export const lessonImages: Record<string, LessonImage> = {
  "start-map": {
    src: "/lesson-images/start-map.png",
    alt: "Сравнительная схема CPU и GPU",
    title: "CPU и GPU решают разные части задачи",
    caption:
      "Фотография-схема помогает держать в голове главный маршрут CUDA: CPU управляет программой, GPU параллельно исполняет одинаковую работу над большим числом данных.",
    fit: "contain",
    credit: "Mmanss",
    license: "CC BY-SA 3.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:CPU_and_GPU.png",
  },
  "kernel-indexing": {
    src: "/lesson-images/kernel-indexing.svg",
    alt: "Блок-схема устройства GPU",
    title: "Grid и block ложатся на аппаратные блоки GPU",
    caption:
      "Схема GPU дает контекст для индексов: `blockIdx`, `threadIdx` и `blockDim` не абстрактные номера, а способ распределить работу по массиву вычислительных блоков.",
    fit: "contain",
    credit: "ScotXW",
    license: "CC0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Generic_block_diagram_of_a_GPU.svg",
  },
  "warp-simd": {
    src: "/lesson-images/warp-simd.svg",
    alt: "Схема SIMD-исполнения",
    title: "SIMT похож на SIMD, но каждый поток сохраняет свой индекс",
    caption:
      "CUDA warp выполняет одну инструкцию сразу для группы lanes. Поэтому соседние потоки лучше направлять по одинаковым веткам и давать им соседние элементы данных.",
    fit: "contain",
    credit: "en:User:Cburnett",
    license: "CC BY-SA 3.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:SIMD.svg",
  },
  "memory-model": {
    src: "/lesson-images/memory-model.svg",
    alt: "Иерархия памяти компьютера",
    title: "Чем ближе память к вычислению, тем она быстрее и меньше",
    caption:
      "В CUDA эта идея проявляется особенно сильно: регистры и shared memory быстрые, global memory большая, а host-device transfers обычно самые дорогие.",
    fit: "contain",
    credit: "ComputerMemoryHierarchy.png: User:Danlash at en.wikipedia.org",
    license: "Public domain",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Computer_Memory_Hierarchy.svg",
  },
  "host-device-memory": {
    src: "/lesson-images/host-device-memory.jpg",
    alt: "GPU-кластер NVIDIA Tesla",
    title: "Device memory физически живет рядом с GPU",
    caption:
      "Копирование между host и device - не формальность: данные переезжают между разными подсистемами памяти, поэтому направление и момент копии важны для производительности.",
    fit: "cover",
    credit: "ChrisDag",
    license: "CC BY 2.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Tesla-NVIDIA_GPU_cluster_(3706444821).jpg",
  },
  "shared-bank-conflicts": {
    src: "/lesson-images/shared-bank-conflicts.jpg",
    alt: "Модули оперативной памяти",
    title: "Банки памяти - это не теория, а физическая организация доступа",
    caption:
      "Shared memory делится на banks. Если lanes слишком часто попадают в один bank, доступы сериализуются; padding меняет адреса и распределяет обращения ровнее.",
    fit: "cover",
    credit: "Daniel Sancho from Málaga, Spain",
    license: "CC BY 2.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Memory_collection.jpg",
  },
  reductions: {
    src: "/lesson-images/reductions.svg",
    alt: "Бинарное дерево",
    title: "Reduction мыслится как дерево, а не как один общий счетчик",
    caption:
      "Сумму, максимум или минимум удобно собирать по уровням: пары дают частичные результаты, частичные результаты снова объединяются, пока не останется один ответ.",
    fit: "contain",
    credit: "Derrick Coetzee",
    license: "Public domain",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Binary_tree.svg",
  },
  "atomics-races": {
    src: "/lesson-images/atomics-races.svg",
    alt: "Диаграмма race condition",
    title: "Race condition появляется, когда порядок операций не зафиксирован",
    caption:
      "Atomic-операции полезны, когда несколько потоков спорят за один адрес. Они восстанавливают корректность, но могут стать узким местом при сильной конкуренции.",
    fit: "contain",
    credit: "The original uploader was Sakurambo at English Wikipedia",
    license: "CC BY-SA 3.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Race_condition.svg",
  },
  "streams-events": {
    src: "/lesson-images/streams-events.svg",
    alt: "Диаграмма Ганта",
    title: "Streams удобнее понимать как временную диаграмму",
    caption:
      "Каждый stream сохраняет порядок внутри себя, но несколько streams позволяют наложить копирование и вычисление разных chunks на одну timeline.",
    fit: "contain",
    credit: "Frank Murmann",
    license: "Public domain",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Gantt_diagramm.svg",
  },
  "occupancy-performance": {
    src: "/lesson-images/occupancy-performance.jpg",
    alt: "Видеокарта NVIDIA",
    title: "Occupancy ограничивается реальными ресурсами GPU",
    caption:
      "SM одновременно держит только столько blocks и warps, сколько позволяют threads, registers и shared memory. Поэтому tuning начинается с измерений, а не с угадывания.",
    fit: "cover",
    credit: "Mickael Courtiade",
    license: "CC BY 2.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:NVIDIA_GPU.jpg",
  },
  "matmul-tiling": {
    src: "/lesson-images/matmul-tiling.svg",
    alt: "Схема умножения матриц",
    title: "Tiling делает матричное умножение локальным",
    caption:
      "Block берет маленькие tiles из A и B, переиспользует их в shared memory и только потом переходит к следующей порции данных.",
    fit: "contain",
    credit: "Bilou",
    license: "CC BY-SA 3.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Matrix_multiplication_diagram.svg",
  },
  "unified-memory": {
    src: "/lesson-images/unified-memory.svg",
    alt: "Схема виртуальной памяти",
    title: "Unified Memory скрывает адреса, но не отменяет миграцию страниц",
    caption:
      "Managed pointer выглядит единым для CPU и GPU, однако страницы физически перемещаются. Prefetch нужен, чтобы сделать этот переезд явным и дешевле.",
    fit: "contain",
    credit: "Ehamberg",
    license: "CC BY-SA 3.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Virtual_memory.svg",
  },
  "errors-debugging": {
    src: "/lesson-images/errors-debugging.svg",
    alt: "Окно сообщения об ошибке",
    title: "CUDA-ошибка часто появляется позже строки, где была создана",
    caption:
      "Запуск kernel асинхронный: часть ошибок видна сразу после launch, а часть всплывает только на синхронизации или следующем runtime call.",
    fit: "contain",
    credit: "Original: Andreia Gaita; Vector: OmegaFallon",
    license: "CC BY-SA 4.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Generic_error_message.svg",
  },
  "graphs-libraries-next": {
    src: "/lesson-images/graphs-libraries-next.svg",
    alt: "Направленный ациклический граф",
    title: "CUDA Graph фиксирует повторяемую цепочку зависимостей",
    caption:
      "Graph полезен, когда приложение много раз повторяет одинаковый pipeline: копии, kernels и зависимости превращаются в заранее подготовленный маршрут.",
    fit: "contain",
    credit: "The original uploader was David W. at German Wikipedia",
    license: "Public domain",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Directed_acyclic_graph.svg",
  },
};
