export type LabKind =
  | "launch"
  | "warp"
  | "memory"
  | "shared"
  | "reduction"
  | "atomics"
  | "streams"
  | "occupancy"
  | "tiling"
  | "unified"
  | "errors"
  | "graphs";

export type Lesson = {
  id: string;
  section: string;
  title: string;
  subtitle: string;
  level: "Старт" | "База" | "Практика" | "Продвинуто";
  minutes: number;
  lab: LabKind;
  searchTags: string[];
  objectives: string[];
  explanation: string[];
  mentalModel: string;
  code: string;
  exercise: {
    title: string;
    prompt: string;
    hints: string[];
    check: string;
  };
  relatedApis: string[];
  relatedConstants: string[];
};

export type ApiDoc = {
  name: string;
  group: string;
  signature: string;
  purpose: string;
  notes: string[];
  example: string;
  relatedConstants: string[];
};

export type CudaConstant = {
  name: string;
  group: string;
  value: string;
  meaning: string;
  example: string;
  labHint: string;
};

export const lessons: Lesson[] = [
  {
    id: "start-map",
    section: "Маршрут",
    title: "Что такое CUDA и где она живет",
    subtitle: "CPU запускает работу, GPU массово исполняет маленькие функции-ядра.",
    level: "Старт",
    minutes: 12,
    lab: "launch",
    searchTags: ["cuda", "gpu", "cpu", "kernel", "host", "device", "macos"],
    objectives: [
      "Отличать host-код от device-кода.",
      "Понять, почему один kernel запускает тысячи потоков.",
      "Собрать минимальный mental model для чтения CUDA C++.",
    ],
    explanation: [
      "CUDA-программа обычно состоит из C++ кода на CPU и функций-ядр, которые выполняются на GPU. CPU выделяет память, копирует данные, запускает kernel и забирает результат.",
      "На современных macOS учебник работает как симулятор: он показывает поведение CUDA без реального NVIDIA GPU. Реальные `.cu` файлы запускаются в среде с CUDA Toolkit, драйвером и совместимой видеокартой.",
      "Главная идея: вместо одного тяжелого потока ты описываешь работу одного маленького потока, а CUDA размножает ее на сетку потоков.",
    ],
    mentalModel:
      "Host похож на диспетчера задач, device похож на огромный цех, где тысячи одинаковых рабочих берут соседние элементы массива.",
    code: `#include <cuda_runtime.h>
#include <iostream>

__global__ void add_one(float* data, int n) {
  int i = blockIdx.x * blockDim.x + threadIdx.x;
  if (i < n) data[i] += 1.0f;
}

int main() {
  const int n = 1024;
  float* d_data = nullptr;
  cudaMalloc(&d_data, n * sizeof(float));

  int block = 256;
  int grid = (n + block - 1) / block;
  add_one<<<grid, block>>>(d_data, n);
  cudaDeviceSynchronize();

  cudaFree(d_data);
}`,
    exercise: {
      title: "Разметь программу",
      prompt:
        "Возьми код выше и подпиши каждую строку как host, device или launch configuration. Затем измени размер массива на 10 000 и подбери grid/block.",
      hints: [
        "`__global__` означает функцию, которая вызывается с host и выполняется на device.",
        "`<<<grid, block>>>` задает, сколько блоков и потоков будет создано.",
        "Формула `(n + block - 1) / block` округляет количество блоков вверх.",
      ],
      check:
        "При `n = 10000` и `block = 256` получится `grid = 40`, потому что 39 блоков покрывают только 9984 элемента.",
    },
    relatedApis: ["cudaMalloc", "cudaFree", "cudaDeviceSynchronize"],
    relatedConstants: ["cudaSuccess", "cudaErrorNoDevice"],
  },
  {
    id: "kernel-indexing",
    section: "Модель выполнения",
    title: "Kernel, grid, block и threadIdx",
    subtitle: "Как поток понимает, какой элемент массива ему обрабатывать.",
    level: "База",
    minutes: 18,
    lab: "launch",
    searchTags: ["kernel", "gridDim", "blockDim", "blockIdx", "threadIdx", "index"],
    objectives: [
      "Вычислять глобальный индекс потока.",
      "Подбирать размер сетки для массива любой длины.",
      "Понимать, зачем нужен guard `if (i < n)`.",
    ],
    explanation: [
      "`threadIdx.x` нумерует поток внутри блока, `blockIdx.x` нумерует блок внутри сетки, `blockDim.x` показывает размер блока.",
      "Для линейного массива глобальный индекс обычно считают так: `i = blockIdx.x * blockDim.x + threadIdx.x`.",
      "Последний блок часто выходит за границу массива. Guard защищает kernel от записи в чужую память.",
    ],
    mentalModel:
      "Grid - это полка с коробками, block - коробка, thread - ячейка в коробке. Глобальный индекс говорит, какую ячейку всей полки взял поток.",
    code: `__global__ void saxpy(float a, const float* x, float* y, int n) {
  int i = blockIdx.x * blockDim.x + threadIdx.x;
  if (i < n) {
    y[i] = a * x[i] + y[i];
  }
}

int block = 128;
int grid = (n + block - 1) / block;
saxpy<<<grid, block>>>(2.0f, d_x, d_y, n);`,
    exercise: {
      title: "SAXPY для произвольного массива",
      prompt:
        "Напиши launch configuration для `n = 1 000 003`. Сравни `block = 128`, `256`, `512`: сколько блоков будет в каждом случае и сколько лишних потоков уйдет в guard?",
      hints: [
        "Используй округление вверх.",
        "Лишние потоки: `grid * block - n`.",
        "В CUDA обычно начинают с 128 или 256 потоков на блок и потом измеряют.",
      ],
      check:
        "`block = 256` дает `grid = 3907`, всего 1 000 192 потоков и 189 лишних.",
    },
    relatedApis: ["cudaLaunchKernel", "cudaOccupancyMaxPotentialBlockSize"],
    relatedConstants: ["cudaDevAttrMaxThreadsPerBlock", "cudaDevAttrMaxGridDimX"],
  },
  {
    id: "warp-simd",
    section: "Модель выполнения",
    title: "Warp и ветвления",
    subtitle: "32 потока исполняют инструкции вместе, но разные ветки идут по очереди.",
    level: "База",
    minutes: 18,
    lab: "warp",
    searchTags: ["warp", "divergence", "branch", "SIMT", "lane", "32"],
    objectives: [
      "Понять, почему warp size обычно равен 32.",
      "Увидеть цену divergence.",
      "Научиться располагать данные так, чтобы соседние потоки чаще шли одной веткой.",
    ],
    explanation: [
      "CUDA использует SIMT-модель: каждый поток имеет свой индекс и регистры, но аппаратно потоки группируются в warps.",
      "Если потоки одного warp расходятся по `if/else`, GPU исполняет ветки последовательно, временно выключая лишние lanes.",
      "Divergence не всегда беда, но в горячих циклах она может съесть большую часть пропускной способности.",
    ],
    mentalModel:
      "Warp похож на строку из 32 курсоров, которые читают один и тот же текст инструкций. Если половина пошла в `if`, вторая половина ждет.",
    code: `__global__ void threshold(float* out, const float* in, int n, float t) {
  int i = blockIdx.x * blockDim.x + threadIdx.x;
  if (i >= n) return;

  if (in[i] > t) {
    out[i] = sqrtf(in[i]);
  } else {
    out[i] = in[i] * in[i];
  }
}`,
    exercise: {
      title: "Уменьши divergence",
      prompt:
        "Представь массив из положительных и отрицательных чисел. Придумай два способа обработать его так, чтобы warps меньше расходились по веткам.",
      hints: [
        "Можно предварительно сгруппировать данные по знаку.",
        "Иногда ветку можно заменить арифметическим выражением или predication.",
        "Не стоит усложнять код без профилирования: проверь горячий участок.",
      ],
      check:
        "Хороший ответ: сортировка/partition перед тяжелым kernel или branchless-формула, если цена лишних вычислений меньше цены divergence.",
    },
    relatedApis: ["cudaGetDeviceProperties", "cudaDeviceGetAttribute"],
    relatedConstants: ["cudaDevAttrWarpSize", "cudaDevAttrMaxThreadsPerMultiProcessor"],
  },
  {
    id: "memory-model",
    section: "Память",
    title: "Global, shared, local и constant memory",
    subtitle: "Разные уровни памяти дают разные задержки, объемы и паттерны доступа.",
    level: "База",
    minutes: 24,
    lab: "memory",
    searchTags: ["global memory", "shared memory", "local memory", "constant memory", "coalescing"],
    objectives: [
      "Выбирать подходящий уровень памяти.",
      "Отличать coalesced и scattered доступ.",
      "Понимать, почему shared memory помогает переиспользовать данные.",
    ],
    explanation: [
      "Global memory большая, но сравнительно медленная. Хороший CUDA-код читает ее coalesced: соседние потоки читают соседние адреса.",
      "Shared memory живет внутри SM, доступна потокам одного блока и часто используется как управляемый кэш.",
      "Constant memory эффективна, когда все потоки warp читают один и тот же адрес. Local memory обычно означает, что данные потока не поместились в регистры и ушли в память.",
    ],
    mentalModel:
      "Global memory - склад, shared memory - стол внутри бригады, registers - карманы рабочего, constant memory - объявление на стене.",
    code: `__global__ void stencil1d(const float* in, float* out, int n) {
  extern __shared__ float tile[];
  int i = blockIdx.x * blockDim.x + threadIdx.x;
  int t = threadIdx.x + 1;

  if (i < n) tile[t] = in[i];
  if (threadIdx.x == 0 && i > 0) tile[0] = in[i - 1];
  if (threadIdx.x == blockDim.x - 1 && i + 1 < n) {
    tile[t + 1] = in[i + 1];
  }
  __syncthreads();

  if (i > 0 && i + 1 < n) {
    out[i] = 0.25f * tile[t - 1] + 0.5f * tile[t] + 0.25f * tile[t + 1];
  }
}`,
    exercise: {
      title: "Выбери память",
      prompt:
        "Для трех случаев выбери память: коэффициенты фильтра одинаковые для всех потоков; блок потоков много раз читает один tile матрицы; каждый поток хранит 80 временных float.",
      hints: [
        "Одинаковые коэффициенты часто подходят для constant memory.",
        "Tile матрицы обычно кладут в shared memory.",
        "Слишком много временных значений может вызвать register spill в local memory.",
      ],
      check:
        "Ответ: constant, shared, registers/local. Для третьего случая стоит уменьшить live range или разбить kernel.",
    },
    relatedApis: ["cudaMemcpyToSymbol", "cudaMemcpyFromSymbol", "cudaFuncSetAttribute"],
    relatedConstants: [
      "cudaDevAttrMaxSharedMemoryPerBlock",
      "cudaDevAttrTotalConstantMemory",
      "cudaFuncCachePreferShared",
    ],
  },
  {
    id: "host-device-memory",
    section: "Память",
    title: "cudaMalloc, cudaMemcpy и pinned memory",
    subtitle: "Как данные попадают с CPU на GPU и обратно.",
    level: "База",
    minutes: 22,
    lab: "memory",
    searchTags: ["cudaMalloc", "cudaMemcpy", "cudaFree", "pinned", "cudaHostAlloc"],
    objectives: [
      "Уверенно выделять и освобождать device memory.",
      "Правильно выбирать направление `cudaMemcpy`.",
      "Понимать, когда нужна pinned host memory.",
    ],
    explanation: [
      "`cudaMalloc` выделяет память на GPU, `cudaFree` освобождает ее. `cudaMemcpy` копирует данные между host и device и требует правильного направления.",
      "Обычная pageable host memory может потребовать промежуточного staging. Pinned memory фиксируется в RAM и позволяет быстрее и асинхронно копировать данные.",
      "Частая ошибка новичка: копировать слишком много мелких кусочков. Обычно лучше упаковать данные и копировать крупными блоками.",
    ],
    mentalModel:
      "Device memory - отдельный рабочий стол GPU. `cudaMemcpy` - курьер между столами CPU и GPU; pinned memory делает курьерский путь прямее.",
    code: `float* d_x = nullptr;
cudaMalloc(&d_x, n * sizeof(float));
cudaMemcpy(d_x, h_x.data(), n * sizeof(float), cudaMemcpyHostToDevice);

scale<<<grid, block>>>(d_x, n, 0.5f);
cudaMemcpy(h_x.data(), d_x, n * sizeof(float), cudaMemcpyDeviceToHost);
cudaFree(d_x);`,
    exercise: {
      title: "Исправь направление копирования",
      prompt:
        "Напиши код, который копирует `std::vector<float> input` на GPU, запускает kernel `square`, а затем возвращает результат в `output`. Отдельно выпиши направление каждой копии.",
      hints: [
        "Host -> device: `cudaMemcpyHostToDevice`.",
        "Device -> host: `cudaMemcpyDeviceToHost`.",
        "Проверяй ошибки после каждого runtime API вызова.",
      ],
      check:
        "В коде должны быть две копии с разными `cudaMemcpyKind`, один `cudaMalloc`, один kernel launch и один `cudaFree`.",
    },
    relatedApis: ["cudaMalloc", "cudaMemcpy", "cudaFree", "cudaHostAlloc"],
    relatedConstants: [
      "cudaMemcpyHostToDevice",
      "cudaMemcpyDeviceToHost",
      "cudaHostAllocDefault",
      "cudaHostAllocPortable",
    ],
  },
  {
    id: "shared-bank-conflicts",
    section: "Память",
    title: "Shared memory и bank conflicts",
    subtitle: "Shared memory быстрая, пока lanes не спорят за один bank.",
    level: "Практика",
    minutes: 20,
    lab: "shared",
    searchTags: ["shared memory", "bank conflict", "stride", "__syncthreads"],
    objectives: [
      "Видеть bank conflicts по stride доступа.",
      "Использовать padding для двумерных tiles.",
      "Понимать роль `__syncthreads`.",
    ],
    explanation: [
      "Shared memory разделена на banks. Если потоки warp обращаются к разным адресам одного bank, обращения сериализуются.",
      "Классическая проблема возникает в transpose/tiled алгоритмах, когда stride кратен числу banks.",
      "Padding вроде `tile[32][33]` часто ломает конфликтный stride и резко ускоряет доступ.",
    ],
    mentalModel:
      "Banks - это 32 кассы. Идеально, когда каждый lane идет к своей кассе. Если вся очередь пришла в одну кассу, скорость падает.",
    code: `__shared__ float tile[32][33]; // +1 column breaks many bank conflicts

int x = blockIdx.x * 32 + threadIdx.x;
int y = blockIdx.y * 32 + threadIdx.y;
tile[threadIdx.y][threadIdx.x] = input[y * width + x];
__syncthreads();

output[x * height + y] = tile[threadIdx.x][threadIdx.y];`,
    exercise: {
      title: "Найди padding",
      prompt:
        "Для tile `16 x 16`, `32 x 32` и `64 x 8` предложи layout shared memory, который уменьшает bank conflicts при transpose.",
      hints: [
        "Для ширины, кратной 32, часто помогает добавить один столбец.",
        "Смотри на адрес: `row * stride + col`.",
        "Проверяй не только чтение, но и запись.",
      ],
      check:
        "Для `32 x 32` типичный ответ `float tile[32][33]`. Для остальных нужно анализировать stride относительно 32 banks.",
    },
    relatedApis: ["cudaFuncSetAttribute", "cudaDeviceGetAttribute"],
    relatedConstants: [
      "cudaSharedMemBankSizeDefault",
      "cudaSharedMemBankSizeFourByte",
      "cudaDevAttrMaxSharedMemoryPerMultiprocessor",
    ],
  },
  {
    id: "reductions",
    section: "Алгоритмы",
    title: "Reduction: сумма, максимум, минимум",
    subtitle: "Много потоков сжимают массив в одно значение через дерево.",
    level: "Практика",
    minutes: 24,
    lab: "reduction",
    searchTags: ["reduction", "sum", "parallel reduce", "shared memory", "warp shuffle"],
    objectives: [
      "Понимать двухфазную reduction.",
      "Синхронизировать потоки между шагами дерева.",
      "Разделять block-level и grid-level reduction.",
    ],
    explanation: [
      "Reduction превращает массив в одно значение: сумму, максимум, минимум. На GPU это делают деревом попарных операций.",
      "Обычно каждый block считает частичную сумму в shared memory, пишет один результат в global memory, а второй kernel суммирует частичные результаты.",
      "Для последних 32 элементов часто используют warp-level primitives, но сначала важно понять shared-memory дерево.",
    ],
    mentalModel:
      "Reduction похожа на турнирную сетку: пары складывают значения, победитель идет дальше, пока не останется одно число.",
    code: `__global__ void reduce_sum(const float* in, float* partial, int n) {
  extern __shared__ float s[];
  int tid = threadIdx.x;
  int i = blockIdx.x * blockDim.x * 2 + tid;

  float x = 0.0f;
  if (i < n) x += in[i];
  if (i + blockDim.x < n) x += in[i + blockDim.x];
  s[tid] = x;
  __syncthreads();

  for (int stride = blockDim.x / 2; stride > 0; stride >>= 1) {
    if (tid < stride) s[tid] += s[tid + stride];
    __syncthreads();
  }

  if (tid == 0) partial[blockIdx.x] = s[0];
}`,
    exercise: {
      title: "Площадь под графиком",
      prompt:
        "Напиши план CUDA-программы, которая численно интегрирует `sin(x)` на отрезке `[0, pi]`: каждый поток считает маленький прямоугольник, затем reduction складывает площадь.",
      hints: [
        "Каждый элемент массива может быть площадью одного прямоугольника.",
        "Первый kernel считает partial areas, второй делает reduction.",
        "Сравни результат с 2.0.",
      ],
      check:
        "Должны появиться формулы `x = (i + 0.5) * dx`, `area[i] = sin(x) * dx` и reduction суммы.",
    },
    relatedApis: ["cudaMemcpy", "cudaDeviceSynchronize"],
    relatedConstants: ["cudaDevAttrMaxThreadsPerBlock", "cudaFuncCachePreferShared"],
  },
  {
    id: "atomics-races",
    section: "Синхронизация",
    title: "Atomics и race conditions",
    subtitle: "Когда много потоков пишут в один адрес, обычная запись теряет обновления.",
    level: "Практика",
    minutes: 20,
    lab: "atomics",
    searchTags: ["atomicAdd", "race condition", "synchronization", "histogram"],
    objectives: [
      "Понимать, почему `counter++` небезопасен на GPU.",
      "Использовать atomics для счетчиков и histogram.",
      "Учитывать цену contention.",
    ],
    explanation: [
      "Race condition возникает, когда несколько потоков читают, меняют и записывают одно значение без атомарности.",
      "`atomicAdd` превращает read-modify-write в неделимую операцию для одного адреса.",
      "Atomics спасают корректность, но при сильном contention могут стать узким местом. Для histogram часто сначала считают локальные корзины в shared memory.",
    ],
    mentalModel:
      "Обычный `counter++` - это прочитал, прибавил, записал. Если двое прочитали старое значение одновременно, один инкремент исчезает.",
    code: `__global__ void histogram(const unsigned char* data, int* bins, int n) {
  int i = blockIdx.x * blockDim.x + threadIdx.x;
  if (i < n) {
    atomicAdd(&bins[data[i]], 1);
  }
}`,
    exercise: {
      title: "Гистограмма яркости",
      prompt:
        "Спроектируй kernel для 256-bin histogram изображения. Сначала простой вариант через global atomics, затем улучшенный через shared bins на block.",
      hints: [
        "Global atomics проще, но спорят за одни и те же 256 счетчиков.",
        "Shared bins нужно обнулить, заполнить, синхронизировать и слить в global bins.",
        "Для слияния shared -> global все равно пригодится `atomicAdd`.",
      ],
      check:
        "В улучшенном варианте есть shared array на 256 bins, две `__syncthreads()` и финальное слияние.",
    },
    relatedApis: ["cudaMemset", "cudaDeviceSynchronize"],
    relatedConstants: ["cudaDevAttrConcurrentKernels", "cudaErrorIllegalAddress"],
  },
  {
    id: "streams-events",
    section: "Асинхронность",
    title: "Streams, events и overlap",
    subtitle: "Копирование и вычисления можно перекрывать, если данные и потоки независимы.",
    level: "Практика",
    minutes: 24,
    lab: "streams",
    searchTags: ["stream", "event", "cudaMemcpyAsync", "overlap", "pinned memory"],
    objectives: [
      "Отличать default stream от пользовательских streams.",
      "Строить pipeline: H2D copy -> kernel -> D2H copy.",
      "Измерять время через CUDA events.",
    ],
    explanation: [
      "Stream задает порядок операций. Внутри одного stream операции идут последовательно, между разными streams они могут перекрываться.",
      "`cudaMemcpyAsync` действительно полезен для overlap, когда host memory pinned и устройство поддерживает concurrent copy/execute.",
      "Events ставят маркеры на timeline и позволяют синхронизировать или измерять elapsed time без полной остановки устройства.",
    ],
    mentalModel:
      "Stream - это конвейерная линия. На одной линии задачи идут по порядку, несколько линий могут работать параллельно.",
    code: `cudaStream_t stream;
cudaStreamCreateWithFlags(&stream, cudaStreamNonBlocking);

cudaMemcpyAsync(d_x, h_x, bytes, cudaMemcpyHostToDevice, stream);
kernel<<<grid, block, 0, stream>>>(d_x, d_y, n);
cudaMemcpyAsync(h_y, d_y, bytes, cudaMemcpyDeviceToHost, stream);

cudaStreamSynchronize(stream);
cudaStreamDestroy(stream);`,
    exercise: {
      title: "Pipeline для 4 чанков",
      prompt:
        "Разбей массив на 4 чанка и запусти каждый в своем stream: H2D, kernel, D2H. Нарисуй timeline и отметь, где нужен pinned memory.",
      hints: [
        "У каждого stream свой offset в массиве.",
        "Pinned memory нужна на host стороне для настоящего async copy.",
        "Не освобождай память до завершения stream.",
      ],
      check:
        "В плане должны быть 4 stream, 4 набора async copy/kernel/copy и финальная синхронизация всех streams.",
    },
    relatedApis: [
      "cudaStreamCreateWithFlags",
      "cudaMemcpyAsync",
      "cudaEventRecord",
      "cudaEventElapsedTime",
    ],
    relatedConstants: ["cudaStreamNonBlocking", "cudaEventDisableTiming", "cudaMemcpyDefault"],
  },
  {
    id: "occupancy-performance",
    section: "Производительность",
    title: "Occupancy, registers и shared memory",
    subtitle: "Слишком большой block или слишком много ресурсов могут уменьшить параллелизм на SM.",
    level: "Практика",
    minutes: 26,
    lab: "occupancy",
    searchTags: ["occupancy", "registers", "shared memory", "SM", "latency hiding"],
    objectives: [
      "Оценивать active warps per SM.",
      "Видеть, как registers/shared memory ограничивают число blocks.",
      "Не путать высокий occupancy с гарантированной скоростью.",
    ],
    explanation: [
      "Occupancy показывает, какая доля максимальных warps на SM активна. Она помогает скрывать задержки памяти: пока один warp ждет, другой работает.",
      "Ограничителями обычно становятся threads per block, registers per thread, shared memory per block и hardware limit на blocks per SM.",
      "100% occupancy не всегда нужен. Иногда меньше occupancy, но больше работы на поток или лучше cache locality дает лучший результат.",
    ],
    mentalModel:
      "SM - это кухня с ограниченным числом столов, ножей и поваров. Если один рецепт забирает слишком много столов, меньше бригад работает одновременно.",
    code: `int minGrid = 0;
int block = 0;
cudaOccupancyMaxPotentialBlockSize(&minGrid, &block, my_kernel, 0, 0);

int grid = (n + block - 1) / block;
my_kernel<<<grid, block>>>(args...);`,
    exercise: {
      title: "Подбери block size",
      prompt:
        "Для kernel, который использует 64 регистра на поток и 24 KiB shared memory на block, оцени occupancy для 128, 256 и 512 threads/block.",
      hints: [
        "На многих GPU максимум 2048 threads и 64 warps на SM.",
        "Registers per block = registers per thread * threads per block.",
        "Shared memory может стать главным ограничителем.",
      ],
      check:
        "В ответе должна быть таблица: blocks per SM, active warps и процент occupancy для каждого block size.",
    },
    relatedApis: ["cudaOccupancyMaxPotentialBlockSize", "cudaDeviceGetAttribute"],
    relatedConstants: [
      "cudaDevAttrMaxThreadsPerMultiProcessor",
      "cudaDevAttrMaxRegistersPerBlock",
      "cudaDevAttrMaxBlocksPerMultiprocessor",
    ],
  },
  {
    id: "matmul-tiling",
    section: "Алгоритмы",
    title: "Tiling на примере matrix multiply",
    subtitle: "Быстрые kernels переиспользуют данные, а не читают одно и то же из global memory.",
    level: "Продвинуто",
    minutes: 30,
    lab: "tiling",
    searchTags: ["matrix multiply", "tiling", "shared memory", "coalescing", "GEMM"],
    objectives: [
      "Понять, зачем matrix multiply режут на tiles.",
      "Связать tile size, shared memory и global reads.",
      "Увидеть роль `__syncthreads` между фазами.",
    ],
    explanation: [
      "Наивный matrix multiply много раз читает одни и те же элементы A и B из global memory.",
      "Tiled kernel загружает куски A и B в shared memory, синхронизирует block, считает частичные суммы, затем переходит к следующему tile.",
      "Идея применима шире GEMM: если block много раз использует соседние данные, стоит подумать о tile в shared memory.",
    ],
    mentalModel:
      "Вместо того чтобы каждый ученик бегал в библиотеку за одной и той же книгой, группа приносит стопку книг на стол и работает с ней вместе.",
    code: `constexpr int TILE = 16;

__global__ void matmul_tiled(const float* A, const float* B, float* C, int N) {
  __shared__ float As[TILE][TILE];
  __shared__ float Bs[TILE][TILE];

  int row = blockIdx.y * TILE + threadIdx.y;
  int col = blockIdx.x * TILE + threadIdx.x;
  float acc = 0.0f;

  for (int k = 0; k < N; k += TILE) {
    As[threadIdx.y][threadIdx.x] = A[row * N + (k + threadIdx.x)];
    Bs[threadIdx.y][threadIdx.x] = B[(k + threadIdx.y) * N + col];
    __syncthreads();

    for (int j = 0; j < TILE; ++j) acc += As[threadIdx.y][j] * Bs[j][threadIdx.x];
    __syncthreads();
  }

  C[row * N + col] = acc;
}`,
    exercise: {
      title: "GEMM с границами",
      prompt:
        "Дополни tiled matrix multiply проверками границ для случая, когда `N` не кратно `TILE`. Заполняй отсутствующие элементы shared memory нулями.",
      hints: [
        "Проверяй `row < N`, `col < N`, `k + threadIdx.x < N`, `k + threadIdx.y < N`.",
        "Если элемент вне матрицы, положи `0.0f` в shared tile.",
        "Финальную запись в C тоже нужно guard-ить.",
      ],
      check:
        "Kernel не должен читать A/B за пределами и должен записывать C только при `row < N && col < N`.",
    },
    relatedApis: ["cudaFuncSetAttribute", "cudaGetDeviceProperties"],
    relatedConstants: ["cudaDevAttrMaxSharedMemoryPerBlock", "cudaSharedMemBankSizeFourByte"],
  },
  {
    id: "unified-memory",
    section: "Память",
    title: "Unified Memory и page migration",
    subtitle: "Один указатель доступен CPU и GPU, но страницы все равно мигрируют.",
    level: "Практика",
    minutes: 18,
    lab: "unified",
    searchTags: ["unified memory", "cudaMallocManaged", "cudaMemPrefetchAsync", "page migration"],
    objectives: [
      "Использовать `cudaMallocManaged` для простоты.",
      "Понимать цену page faults.",
      "Ускорять доступ через prefetch и memory advice.",
    ],
    explanation: [
      "Unified Memory дает один указатель, который можно использовать на CPU и GPU. Это упрощает код, особенно для сложных структур.",
      "Удобство не отменяет физику: страницы памяти должны находиться там, где их читают. Миграция страниц может стать дорогой.",
      "`cudaMemPrefetchAsync` и `cudaMemAdvise` помогают заранее подсказать runtime, где данные понадобятся.",
    ],
    mentalModel:
      "Unified pointer - это общий адрес в каталоге, но сама коробка с данными все равно переезжает между комнатами CPU и GPU.",
    code: `float* x = nullptr;
cudaMallocManaged(&x, n * sizeof(float));

for (int i = 0; i < n; ++i) x[i] = static_cast<float>(i);
cudaMemPrefetchAsync(x, n * sizeof(float), device);

kernel<<<grid, block>>>(x, n);
cudaDeviceSynchronize();

cudaFree(x);`,
    exercise: {
      title: "Когда unified memory уместна",
      prompt:
        "Сравни два проекта: учебный прототип графового алгоритма и production GEMM. Где ты выберешь Unified Memory, а где явные copies? Объясни почему.",
      hints: [
        "Unified Memory хороша для простоты и сложных pointer-based структур.",
        "Для плотных массивов с понятным lifecycle явные copies часто предсказуемее.",
        "Prefetch может убрать часть page faults.",
      ],
      check:
        "Ожидаемый выбор: Unified Memory для прототипа графа, явное управление памятью для production GEMM.",
    },
    relatedApis: ["cudaMallocManaged", "cudaMemPrefetchAsync", "cudaMemAdvise"],
    relatedConstants: [
      "cudaMemAttachGlobal",
      "cudaMemAdviseSetPreferredLocation",
      "cudaDevAttrManagedMemory",
    ],
  },
  {
    id: "errors-debugging",
    section: "Надежность",
    title: "Ошибки, синхронизация и отладка",
    subtitle: "Kernel launch асинхронен, поэтому ошибки часто всплывают позже.",
    level: "Практика",
    minutes: 22,
    lab: "errors",
    searchTags: ["cudaGetLastError", "cudaPeekAtLastError", "cudaDeviceSynchronize", "debug", "compute-sanitizer"],
    objectives: [
      "Разделять launch errors и execution errors.",
      "Писать макрос проверки runtime calls.",
      "Знать, когда нужна синхронизация для диагностики.",
    ],
    explanation: [
      "Многие CUDA-вызовы асинхронны. Ошибка illegal memory access внутри kernel может проявиться на следующем runtime API вызове или на `cudaDeviceSynchronize`.",
      "После launch полезно вызвать `cudaGetLastError`, чтобы поймать некорректную конфигурацию запуска. Для ошибок выполнения нужна синхронизация.",
      "В реальной среде используй `compute-sanitizer`, профилировщики NVIDIA и минимальные воспроизводимые kernels.",
    ],
    mentalModel:
      "Kernel launch похож на отправку задания в очередь. Ошибка в самой работе станет известна, когда ты проверишь статус очереди.",
    code: `#define CUDA_CHECK(call) do {                                      \\
  cudaError_t err = (call);                                          \\
  if (err != cudaSuccess) {                                          \\
    std::cerr << cudaGetErrorString(err) << " at "                   \\
              << __FILE__ << ":" << __LINE__ << std::endl;          \\
    std::exit(1);                                                    \\
  }                                                                 \\
} while (0)

kernel<<<grid, block>>>(args);
CUDA_CHECK(cudaGetLastError());       // launch configuration
CUDA_CHECK(cudaDeviceSynchronize());  // execution result`,
    exercise: {
      title: "Поймай out-of-bounds",
      prompt:
        "Напиши kernel с намеренной записью `out[i + 1]` без guard. Покажи, какие проверки поймают launch error, а какие поймают execution error.",
      hints: [
        "`cudaGetLastError` сразу после launch ловит не все.",
        "Illegal memory access обычно всплывает на sync.",
        "Сделай маленький `n`, чтобы легче рассуждать.",
      ],
      check:
        "Правильный разбор: launch может быть успешным, а `cudaDeviceSynchronize` вернет ошибку выполнения.",
    },
    relatedApis: ["cudaGetLastError", "cudaPeekAtLastError", "cudaGetErrorString", "cudaDeviceSynchronize"],
    relatedConstants: ["cudaSuccess", "cudaErrorIllegalAddress", "cudaErrorLaunchOutOfResources"],
  },
  {
    id: "graphs-libraries-next",
    section: "Продвинутые темы",
    title: "CUDA Graphs, библиотеки и следующий уровень",
    subtitle: "Когда kernels повторяются, графы уменьшают overhead запуска; библиотеки закрывают частые задачи.",
    level: "Продвинуто",
    minutes: 20,
    lab: "graphs",
    searchTags: ["CUDA Graphs", "cuBLAS", "cuDNN", "cuFFT", "library", "graph launch"],
    objectives: [
      "Понять, зачем нужны CUDA Graphs.",
      "Знать, когда лучше взять библиотеку вместо своего kernel.",
      "Составить дальнейший план практики.",
    ],
    explanation: [
      "CUDA Graphs описывают повторяемую последовательность операций как граф. После instantiate граф можно запускать с меньшим overhead, чем каждый раз строить цепочку заново.",
      "Для BLAS, FFT, DNN, random, sparse и image/video задач часто лучше начать с библиотек NVIDIA: они годами оптимизировались под разные архитектуры.",
      "Самостоятельные kernels нужны, когда операция специфична, данные необычно лежат в памяти или нужно склеить несколько этапов без лишних copies.",
    ],
    mentalModel:
      "Graph - это сохраненный маршрут. Вместо того чтобы каждый раз объяснять курьеру путь, ты один раз строишь карту и потом запускаешь ее.",
    code: `cudaGraph_t graph;
cudaGraphExec_t graphExec;

cudaStreamBeginCapture(stream, cudaStreamCaptureModeGlobal);
cudaMemcpyAsync(d_x, h_x, bytes, cudaMemcpyHostToDevice, stream);
kernel<<<grid, block, 0, stream>>>(d_x, d_y, n);
cudaMemcpyAsync(h_y, d_y, bytes, cudaMemcpyDeviceToHost, stream);
cudaStreamEndCapture(stream, &graph);

cudaGraphInstantiate(&graphExec, graph, nullptr, nullptr, 0);
cudaGraphLaunch(graphExec, stream);`,
    exercise: {
      title: "Выбери инструмент",
      prompt:
        "Для задач `matrix multiply`, `свой фильтр частиц`, `FFT`, `кастомная гистограмма`, `inference CNN` выбери: библиотека, свой kernel или CUDA Graphs вокруг pipeline.",
      hints: [
        "Matrix multiply обычно cuBLAS.",
        "FFT обычно cuFFT.",
        "Повторяемый pipeline можно завернуть в Graph независимо от того, свои там kernels или библиотечные.",
      ],
      check:
        "Ожидаемый ответ: cuBLAS, свой kernel, cuFFT, свой kernel, cuDNN/TensorRT; Graphs полезны для повторяемого pipeline.",
    },
    relatedApis: ["cudaGraphCreate", "cudaGraphInstantiate", "cudaGraphLaunch"],
    relatedConstants: ["cudaStreamCaptureModeGlobal", "cudaGraphInstantiateFlagAutoFreeOnLaunch"],
  },
];

export const apiDocs: ApiDoc[] = [
  {
    name: "cudaGetDeviceCount",
    group: "Device management",
    signature: "cudaError_t cudaGetDeviceCount(int* count)",
    purpose: "Возвращает количество CUDA-capable устройств, доступных процессу.",
    notes: [
      "Первый sanity check любой CUDA-программы.",
      "Может вернуть ошибку инициализации runtime или отсутствие устройства.",
    ],
    example: `int count = 0;
CUDA_CHECK(cudaGetDeviceCount(&count));
if (count == 0) throw std::runtime_error("No CUDA device");`,
    relatedConstants: ["cudaSuccess", "cudaErrorNoDevice", "cudaErrorInsufficientDriver"],
  },
  {
    name: "cudaGetDeviceProperties",
    group: "Device management",
    signature: "cudaError_t cudaGetDeviceProperties(cudaDeviceProp* prop, int device)",
    purpose: "Заполняет структуру свойств GPU: compute capability, память, limits, имя устройства.",
    notes: [
      "Используй для вывода диагностики и выбора параметров kernel.",
      "Для отдельных атрибутов удобнее `cudaDeviceGetAttribute`.",
    ],
    example: `cudaDeviceProp prop{};
CUDA_CHECK(cudaGetDeviceProperties(&prop, 0));
std::cout << prop.name << " cc " << prop.major << "." << prop.minor;`,
    relatedConstants: ["cudaDevAttrWarpSize", "cudaDevAttrMultiProcessorCount"],
  },
  {
    name: "cudaDeviceGetAttribute",
    group: "Device management",
    signature: "cudaError_t cudaDeviceGetAttribute(int* value, cudaDeviceAttr attr, int device)",
    purpose: "Возвращает одно числовое свойство устройства по enum `cudaDeviceAttr`.",
    notes: [
      "Удобно для feature checks без чтения всей `cudaDeviceProp`.",
      "Некоторые attributes зависят от архитектуры и версии runtime.",
    ],
    example: `int warp = 0;
CUDA_CHECK(cudaDeviceGetAttribute(&warp, cudaDevAttrWarpSize, device));`,
    relatedConstants: ["cudaDevAttrWarpSize", "cudaDevAttrManagedMemory"],
  },
  {
    name: "cudaSetDevice",
    group: "Device management",
    signature: "cudaError_t cudaSetDevice(int device)",
    purpose: "Выбирает GPU для последующих runtime operations текущего host thread.",
    notes: [
      "Вызывай перед allocation/launch в multi-GPU коде.",
      "Память обычно принадлежит контексту выбранного устройства.",
    ],
    example: `CUDA_CHECK(cudaSetDevice(1));
kernel<<<grid, block>>>(...);`,
    relatedConstants: ["cudaErrorInvalidDevice", "cudaSuccess"],
  },
  {
    name: "cudaDeviceSynchronize",
    group: "Device management",
    signature: "cudaError_t cudaDeviceSynchronize(void)",
    purpose: "Ждет завершения всех ранее отправленных работ на текущем устройстве.",
    notes: [
      "Нужен для диагностики ошибок выполнения kernel.",
      "В performance path полная синхронизация может лишить overlap.",
    ],
    example: `kernel<<<grid, block>>>(args);
CUDA_CHECK(cudaGetLastError());
CUDA_CHECK(cudaDeviceSynchronize());`,
    relatedConstants: ["cudaSuccess", "cudaErrorIllegalAddress", "cudaErrorLaunchFailure"],
  },
  {
    name: "cudaMalloc",
    group: "Memory",
    signature: "cudaError_t cudaMalloc(void** devPtr, size_t size)",
    purpose: "Выделяет linear memory на device.",
    notes: [
      "Передавай адрес device pointer, часто нужен cast в C++.",
      "Освобождай через `cudaFree`.",
    ],
    example: `float* d = nullptr;
CUDA_CHECK(cudaMalloc(reinterpret_cast<void**>(&d), n * sizeof(float)));`,
    relatedConstants: ["cudaErrorMemoryAllocation", "cudaSuccess"],
  },
  {
    name: "cudaFree",
    group: "Memory",
    signature: "cudaError_t cudaFree(void* devPtr)",
    purpose: "Освобождает device memory, выделенную runtime API.",
    notes: [
      "Не освобождай память, пока streams, использующие ее, не завершились.",
      "Для `cudaMallocAsync` используй `cudaFreeAsync` в stream.",
    ],
    example: `CUDA_CHECK(cudaFree(d_buffer));`,
    relatedConstants: ["cudaSuccess", "cudaErrorInvalidDevicePointer"],
  },
  {
    name: "cudaMemcpy",
    group: "Memory",
    signature: "cudaError_t cudaMemcpy(void* dst, const void* src, size_t count, cudaMemcpyKind kind)",
    purpose: "Синхронно копирует память между host и device.",
    notes: [
      "`kind` должен совпадать с направлением указателей.",
      "Для overlap используй `cudaMemcpyAsync` и pinned host memory.",
    ],
    example: `CUDA_CHECK(cudaMemcpy(d_x, h_x.data(), bytes, cudaMemcpyHostToDevice));`,
    relatedConstants: [
      "cudaMemcpyHostToDevice",
      "cudaMemcpyDeviceToHost",
      "cudaMemcpyDeviceToDevice",
      "cudaMemcpyDefault",
    ],
  },
  {
    name: "cudaMemcpyAsync",
    group: "Memory",
    signature:
      "cudaError_t cudaMemcpyAsync(void* dst, const void* src, size_t count, cudaMemcpyKind kind, cudaStream_t stream = 0)",
    purpose: "Ставит копирование в stream и позволяет перекрывать его с другими работами.",
    notes: [
      "Асинхронность host-device copies обычно требует pinned host memory.",
      "Порядок сохраняется внутри одного stream.",
    ],
    example: `cudaMemcpyAsync(d, h, bytes, cudaMemcpyHostToDevice, stream);`,
    relatedConstants: ["cudaMemcpyHostToDevice", "cudaStreamNonBlocking"],
  },
  {
    name: "cudaMemset",
    group: "Memory",
    signature: "cudaError_t cudaMemset(void* devPtr, int value, size_t count)",
    purpose: "Заполняет device memory байтовым значением.",
    notes: [
      "Для float zero подходит, потому что все байты нулевые.",
      "Не используй для произвольных float/int значений кроме byte pattern.",
    ],
    example: `CUDA_CHECK(cudaMemset(d_bins, 0, 256 * sizeof(int)));`,
    relatedConstants: ["cudaSuccess", "cudaErrorInvalidValue"],
  },
  {
    name: "cudaHostAlloc",
    group: "Memory",
    signature: "cudaError_t cudaHostAlloc(void** pHost, size_t size, unsigned int flags)",
    purpose: "Выделяет page-locked host memory для быстрых и async transfers.",
    notes: [
      "Pinned memory - ограниченный ресурс, не выделяй слишком много.",
      "Флаги позволяют сделать память portable, mapped или write-combined.",
    ],
    example: `float* h = nullptr;
CUDA_CHECK(cudaHostAlloc(reinterpret_cast<void**>(&h), bytes, cudaHostAllocDefault));`,
    relatedConstants: ["cudaHostAllocDefault", "cudaHostAllocMapped", "cudaHostAllocWriteCombined"],
  },
  {
    name: "cudaFreeHost",
    group: "Memory",
    signature: "cudaError_t cudaFreeHost(void* ptr)",
    purpose: "Освобождает pinned host memory.",
    notes: ["Парный вызов для `cudaHostAlloc`.", "Не смешивай с обычным `free`/`delete`."],
    example: `CUDA_CHECK(cudaFreeHost(h_pinned));`,
    relatedConstants: ["cudaSuccess"],
  },
  {
    name: "cudaHostRegister",
    group: "Memory",
    signature: "cudaError_t cudaHostRegister(void* ptr, size_t size, unsigned int flags)",
    purpose: "Регистрирует существующий host allocation как pinned memory.",
    notes: [
      "Полезно, когда память выделяет другой слой приложения.",
      "Нужно отменить регистрацию через `cudaHostUnregister`.",
    ],
    example: `CUDA_CHECK(cudaHostRegister(buffer.data(), bytes, cudaHostRegisterDefault));`,
    relatedConstants: ["cudaHostRegisterDefault", "cudaHostRegisterPortable", "cudaHostRegisterMapped"],
  },
  {
    name: "cudaMallocManaged",
    group: "Unified memory",
    signature: "cudaError_t cudaMallocManaged(void** devPtr, size_t size, unsigned int flags = cudaMemAttachGlobal)",
    purpose: "Выделяет Unified Memory, доступную CPU и GPU через один указатель.",
    notes: [
      "Удобно для прототипов и сложных структур.",
      "Для производительности контролируй page migration через prefetch/advice.",
    ],
    example: `float* x = nullptr;
CUDA_CHECK(cudaMallocManaged(reinterpret_cast<void**>(&x), bytes));`,
    relatedConstants: ["cudaMemAttachGlobal", "cudaMemAttachHost", "cudaMemAttachSingle"],
  },
  {
    name: "cudaMemPrefetchAsync",
    group: "Unified memory",
    signature:
      "cudaError_t cudaMemPrefetchAsync(const void* devPtr, size_t count, int dstDevice, cudaStream_t stream = 0)",
    purpose: "Заранее переносит Unified Memory pages ближе к CPU или GPU.",
    notes: [
      "Снижает runtime page faults.",
      "Для CPU destination используется специальный id `cudaCpuDeviceId`.",
    ],
    example: `cudaMemPrefetchAsync(x, bytes, device, stream);`,
    relatedConstants: ["cudaCpuDeviceId", "cudaInvalidDeviceId"],
  },
  {
    name: "cudaMemAdvise",
    group: "Unified memory",
    signature: "cudaError_t cudaMemAdvise(const void* devPtr, size_t count, cudaMemoryAdvise advice, int device)",
    purpose: "Подсказывает runtime паттерн использования Unified Memory.",
    notes: [
      "Read-mostly, preferred location и accessed-by помогают runtime планировать миграции.",
      "Это подсказки, а не жесткие команды.",
    ],
    example: `cudaMemAdvise(x, bytes, cudaMemAdviseSetReadMostly, device);`,
    relatedConstants: [
      "cudaMemAdviseSetReadMostly",
      "cudaMemAdviseSetPreferredLocation",
      "cudaMemAdviseSetAccessedBy",
    ],
  },
  {
    name: "cudaMallocPitch",
    group: "Memory",
    signature: "cudaError_t cudaMallocPitch(void** devPtr, size_t* pitch, size_t width, size_t height)",
    purpose: "Выделяет 2D memory с выравниванием строк.",
    notes: [
      "Pitch может быть больше `width`; kernel должен использовать pitch при адресации.",
      "Полезно для изображений и 2D arrays.",
    ],
    example: `size_t pitch = 0;
cudaMallocPitch(&d_img, &pitch, width * sizeof(float), height);`,
    relatedConstants: ["cudaSuccess", "cudaErrorMemoryAllocation"],
  },
  {
    name: "cudaMemcpy2D",
    group: "Memory",
    signature:
      "cudaError_t cudaMemcpy2D(void* dst, size_t dpitch, const void* src, size_t spitch, size_t width, size_t height, cudaMemcpyKind kind)",
    purpose: "Копирует прямоугольник 2D memory с учетом pitch.",
    notes: [
      "`width` задается в байтах, `height` в строках.",
      "Частая ошибка - передать width в элементах вместо байтов.",
    ],
    example: `cudaMemcpy2D(d_img, pitch, h_img, width * sizeof(float), width * sizeof(float), height, cudaMemcpyHostToDevice);`,
    relatedConstants: ["cudaMemcpyHostToDevice", "cudaMemcpyDeviceToHost"],
  },
  {
    name: "cudaMallocAsync",
    group: "Memory pools",
    signature: "cudaError_t cudaMallocAsync(void** devPtr, size_t size, cudaStream_t stream)",
    purpose: "Выделяет device memory асинхронно через stream-ordered allocator.",
    notes: [
      "Уменьшает synchronization overhead в приложениях с частыми allocations.",
      "Освобождай через `cudaFreeAsync` в корректном stream order.",
    ],
    example: `cudaMallocAsync(&d_tmp, bytes, stream);
kernel<<<grid, block, 0, stream>>>(d_tmp);
cudaFreeAsync(d_tmp, stream);`,
    relatedConstants: ["cudaMemPoolReuseFollowEventDependencies", "cudaSuccess"],
  },
  {
    name: "cudaStreamCreateWithFlags",
    group: "Streams",
    signature: "cudaError_t cudaStreamCreateWithFlags(cudaStream_t* pStream, unsigned int flags)",
    purpose: "Создает stream с заданным поведением относительно default stream.",
    notes: [
      "`cudaStreamNonBlocking` не синхронизируется неявно с legacy default stream.",
      "Уничтожай stream после завершения работы.",
    ],
    example: `cudaStream_t s;
CUDA_CHECK(cudaStreamCreateWithFlags(&s, cudaStreamNonBlocking));`,
    relatedConstants: ["cudaStreamDefault", "cudaStreamNonBlocking"],
  },
  {
    name: "cudaStreamSynchronize",
    group: "Streams",
    signature: "cudaError_t cudaStreamSynchronize(cudaStream_t stream)",
    purpose: "Ждет завершения всех операций в конкретном stream.",
    notes: [
      "Локальнее, чем `cudaDeviceSynchronize`.",
      "Может вернуть ошибку от ранее отправленной асинхронной работы.",
    ],
    example: `CUDA_CHECK(cudaStreamSynchronize(stream));`,
    relatedConstants: ["cudaSuccess", "cudaErrorNotReady"],
  },
  {
    name: "cudaStreamDestroy",
    group: "Streams",
    signature: "cudaError_t cudaStreamDestroy(cudaStream_t stream)",
    purpose: "Уничтожает stream object.",
    notes: [
      "Если работа еще идет, runtime отложит cleanup до завершения.",
      "Не используй handle после destroy.",
    ],
    example: `CUDA_CHECK(cudaStreamDestroy(stream));`,
    relatedConstants: ["cudaSuccess"],
  },
  {
    name: "cudaStreamCreateWithPriority",
    group: "Streams",
    signature: "cudaError_t cudaStreamCreateWithPriority(cudaStream_t* pStream, unsigned int flags, int priority)",
    purpose: "Создает stream с приоритетом.",
    notes: [
      "Диапазон приоритетов читай через `cudaDeviceGetStreamPriorityRange`.",
      "Приоритет влияет на scheduling, но не является hard real-time гарантией.",
    ],
    example: `int low = 0, high = 0;
cudaDeviceGetStreamPriorityRange(&low, &high);
cudaStreamCreateWithPriority(&s, cudaStreamNonBlocking, high);`,
    relatedConstants: ["cudaStreamNonBlocking"],
  },
  {
    name: "cudaEventCreateWithFlags",
    group: "Events",
    signature: "cudaError_t cudaEventCreateWithFlags(cudaEvent_t* event, unsigned int flags)",
    purpose: "Создает event marker для stream timeline.",
    notes: [
      "Для timing не ставь `cudaEventDisableTiming`.",
      "Для чистой синхронизации disable timing уменьшает overhead.",
    ],
    example: `cudaEvent_t done;
cudaEventCreateWithFlags(&done, cudaEventDisableTiming);`,
    relatedConstants: ["cudaEventDefault", "cudaEventDisableTiming", "cudaEventBlockingSync"],
  },
  {
    name: "cudaEventRecord",
    group: "Events",
    signature: "cudaError_t cudaEventRecord(cudaEvent_t event, cudaStream_t stream = 0)",
    purpose: "Записывает event в stream после всех ранее поставленных операций.",
    notes: [
      "Другие streams могут ждать event через `cudaStreamWaitEvent`.",
      "Для timing ставь start/stop events вокруг участка.",
    ],
    example: `cudaEventRecord(start, stream);
kernel<<<grid, block, 0, stream>>>(...);
cudaEventRecord(stop, stream);`,
    relatedConstants: ["cudaEventRecordDefault", "cudaEventRecordExternal"],
  },
  {
    name: "cudaEventElapsedTime",
    group: "Events",
    signature: "cudaError_t cudaEventElapsedTime(float* ms, cudaEvent_t start, cudaEvent_t end)",
    purpose: "Возвращает время между двумя recorded events в миллисекундах.",
    notes: [
      "Перед чтением убедись, что stop event завершен.",
      "Не работает с events, созданными с `cudaEventDisableTiming`.",
    ],
    example: `float ms = 0.0f;
cudaEventSynchronize(stop);
cudaEventElapsedTime(&ms, start, stop);`,
    relatedConstants: ["cudaEventDisableTiming", "cudaSuccess"],
  },
  {
    name: "cudaStreamWaitEvent",
    group: "Events",
    signature: "cudaError_t cudaStreamWaitEvent(cudaStream_t stream, cudaEvent_t event, unsigned int flags = 0)",
    purpose: "Заставляет stream ждать event, записанный в другом stream.",
    notes: [
      "Строит зависимости без полной синхронизации device.",
      "Хороший инструмент для pipelines.",
    ],
    example: `cudaEventRecord(copy_done, copy_stream);
cudaStreamWaitEvent(compute_stream, copy_done, 0);`,
    relatedConstants: ["cudaEventWaitDefault", "cudaEventWaitExternal"],
  },
  {
    name: "cudaGetLastError",
    group: "Errors",
    signature: "cudaError_t cudaGetLastError(void)",
    purpose: "Возвращает и сбрасывает last error runtime для текущего host thread.",
    notes: [
      "Сразу после kernel launch ловит ошибки конфигурации запуска.",
      "Так как сбрасывает состояние, не вызывай бездумно в логгерах.",
    ],
    example: `kernel<<<grid, block>>>(...);
CUDA_CHECK(cudaGetLastError());`,
    relatedConstants: ["cudaSuccess", "cudaErrorLaunchOutOfResources"],
  },
  {
    name: "cudaPeekAtLastError",
    group: "Errors",
    signature: "cudaError_t cudaPeekAtLastError(void)",
    purpose: "Возвращает last error runtime без сброса состояния.",
    notes: [
      "Удобно для диагностики, когда другой слой должен увидеть ту же ошибку.",
      "Для execution errors все равно нужна синхронизация.",
    ],
    example: `auto launch_status = cudaPeekAtLastError();`,
    relatedConstants: ["cudaSuccess"],
  },
  {
    name: "cudaGetErrorString",
    group: "Errors",
    signature: "const char* cudaGetErrorString(cudaError_t error)",
    purpose: "Возвращает человекочитаемое описание `cudaError_t`.",
    notes: ["Используй в CHECK macro.", "Для driver API есть отдельные функции ошибок."],
    example: `std::cerr << cudaGetErrorString(err) << std::endl;`,
    relatedConstants: ["cudaErrorInvalidValue", "cudaErrorIllegalAddress"],
  },
  {
    name: "cudaOccupancyMaxPotentialBlockSize",
    group: "Occupancy",
    signature:
      "cudaError_t cudaOccupancyMaxPotentialBlockSize(int* minGridSize, int* blockSize, const void* func, size_t dynamicSMemSize = 0, int blockSizeLimit = 0)",
    purpose: "Подбирает block size, который дает хороший theoretical occupancy для kernel.",
    notes: [
      "Это стартовая точка, не замена benchmark.",
      "Dynamic shared memory влияет на результат.",
    ],
    example: `int grid = 0, block = 0;
cudaOccupancyMaxPotentialBlockSize(&grid, &block, my_kernel);`,
    relatedConstants: ["cudaDevAttrMaxThreadsPerBlock", "cudaDevAttrMaxBlocksPerMultiprocessor"],
  },
  {
    name: "cudaFuncSetAttribute",
    group: "Kernel configuration",
    signature: "cudaError_t cudaFuncSetAttribute(const void* func, cudaFuncAttribute attr, int value)",
    purpose: "Настраивает attributes kernel-функции, например лимит dynamic shared memory.",
    notes: [
      "Нужно для kernels, которым требуется shared memory сверх default opt-in лимита.",
      "Поддержка зависит от устройства.",
    ],
    example: `cudaFuncSetAttribute(my_kernel,
  cudaFuncAttributeMaxDynamicSharedMemorySize,
  96 * 1024);`,
    relatedConstants: [
      "cudaFuncAttributeMaxDynamicSharedMemorySize",
      "cudaDevAttrMaxSharedMemoryPerBlockOptin",
    ],
  },
  {
    name: "cudaFuncSetCacheConfig",
    group: "Kernel configuration",
    signature: "cudaError_t cudaFuncSetCacheConfig(const void* func, cudaFuncCache cacheConfig)",
    purpose: "Просит runtime предпочесть L1 cache или shared memory для kernel.",
    notes: [
      "Это preference, а не абсолютная гарантия.",
      "Имеет смысл только на архитектурах, где L1/shared partition настраивается.",
    ],
    example: `cudaFuncSetCacheConfig(my_kernel, cudaFuncCachePreferShared);`,
    relatedConstants: ["cudaFuncCachePreferShared", "cudaFuncCachePreferL1", "cudaFuncCachePreferEqual"],
  },
  {
    name: "cudaMemcpyToSymbol",
    group: "Symbols",
    signature:
      "cudaError_t cudaMemcpyToSymbol(const void* symbol, const void* src, size_t count, size_t offset = 0, cudaMemcpyKind kind = cudaMemcpyHostToDevice)",
    purpose: "Копирует данные в device/constant symbol.",
    notes: [
      "Часто используется для обновления `__constant__` коэффициентов.",
      "Symbol известен на этапе компиляции CUDA translation unit.",
    ],
    example: `__constant__ float c_filter[9];
cudaMemcpyToSymbol(c_filter, h_filter, 9 * sizeof(float));`,
    relatedConstants: ["cudaMemcpyHostToDevice"],
  },
  {
    name: "cudaGraphCreate",
    group: "CUDA Graphs",
    signature: "cudaError_t cudaGraphCreate(cudaGraph_t* pGraph, unsigned int flags)",
    purpose: "Создает пустой CUDA Graph.",
    notes: [
      "Чаще граф получают stream capture, но ручное построение тоже возможно.",
      "После построения граф нужно instantiate.",
    ],
    example: `cudaGraph_t graph;
cudaGraphCreate(&graph, 0);`,
    relatedConstants: ["cudaSuccess"],
  },
  {
    name: "cudaStreamBeginCapture",
    group: "CUDA Graphs",
    signature: "cudaError_t cudaStreamBeginCapture(cudaStream_t stream, cudaStreamCaptureMode mode)",
    purpose: "Начинает запись операций stream в CUDA Graph.",
    notes: [
      "Не все операции разрешены во время capture.",
      "Capture mode управляет тем, как runtime относится к потенциально конфликтующим вызовам.",
    ],
    example: `cudaStreamBeginCapture(stream, cudaStreamCaptureModeGlobal);`,
    relatedConstants: [
      "cudaStreamCaptureModeGlobal",
      "cudaStreamCaptureModeThreadLocal",
      "cudaStreamCaptureModeRelaxed",
    ],
  },
  {
    name: "cudaGraphInstantiate",
    group: "CUDA Graphs",
    signature:
      "cudaError_t cudaGraphInstantiate(cudaGraphExec_t* pGraphExec, cudaGraph_t graph, cudaGraphNode_t* pErrorNode, char* pLogBuffer, size_t bufferSize)",
    purpose: "Компилирует graph в executable graph object.",
    notes: [
      "Instantiate может выявить некорректные зависимости или параметры nodes.",
      "Executable graph потом запускается много раз.",
    ],
    example: `cudaGraphExec_t exec;
cudaGraphInstantiate(&exec, graph, nullptr, nullptr, 0);`,
    relatedConstants: ["cudaGraphInstantiateFlagAutoFreeOnLaunch"],
  },
  {
    name: "cudaGraphLaunch",
    group: "CUDA Graphs",
    signature: "cudaError_t cudaGraphLaunch(cudaGraphExec_t graphExec, cudaStream_t stream)",
    purpose: "Ставит executable graph в stream.",
    notes: [
      "Полезно для повторяемых pipelines с малым launch overhead.",
      "Параметры некоторых graph nodes можно обновлять между launches.",
    ],
    example: `cudaGraphLaunch(exec, stream);`,
    relatedConstants: ["cudaSuccess"],
  },
];

export const constants: CudaConstant[] = [
  {
    name: "cudaSuccess",
    group: "Errors",
    value: "0",
    meaning: "Runtime API вызов завершился успешно.",
    example: "Сравнивай результат каждого CUDA-вызова с `cudaSuccess` в CHECK macro.",
    labHint: "В лаборатории ошибок это зеленый путь после корректного launch и sync.",
  },
  {
    name: "cudaErrorInvalidValue",
    group: "Errors",
    value: "enum",
    meaning: "Передан некорректный аргумент: размер, указатель, enum или комбинация параметров.",
    example: "`cudaMemcpy(nullptr, src, bytes, cudaMemcpyHostToDevice)` вернет ошибку значения.",
    labHint: "Меняй направление/размер copy и смотри, где API должен отказать.",
  },
  {
    name: "cudaErrorMemoryAllocation",
    group: "Errors",
    value: "enum",
    meaning: "Runtime не смог выделить запрошенную память.",
    example: "`cudaMalloc(&p, huge_size)` нужно проверять до kernel launch.",
    labHint: "В memory lab увеличивай размер массива и наблюдай рост давления на memory budget.",
  },
  {
    name: "cudaErrorInitializationError",
    group: "Errors",
    value: "enum",
    meaning: "CUDA runtime не смог инициализироваться.",
    example: "Может появиться при первом runtime API вызове, например `cudaGetDeviceCount`.",
    labHint: "Относится к стартовой проверке окружения, а не к коду kernel.",
  },
  {
    name: "cudaErrorInsufficientDriver",
    group: "Errors",
    value: "enum",
    meaning: "Версия драйвера недостаточна для runtime.",
    example: "Проверь совместимость toolkit/runtime и установленного NVIDIA driver.",
    labHint: "Это ошибка окружения; симулятор показывает ее как pre-flight failure.",
  },
  {
    name: "cudaErrorNoDevice",
    group: "Errors",
    value: "enum",
    meaning: "Нет доступного CUDA-capable устройства.",
    example: "`cudaGetDeviceCount` может вернуть эту ошибку на машине без NVIDIA GPU.",
    labHint: "На macOS это типичный реальный сценарий для современных машин.",
  },
  {
    name: "cudaErrorInvalidDevice",
    group: "Errors",
    value: "enum",
    meaning: "Выбран несуществующий device ordinal.",
    example: "`cudaSetDevice(7)` при двух GPU некорректен.",
    labHint: "В device мысленной модели ordinal должен быть меньше device count.",
  },
  {
    name: "cudaErrorInvalidDevicePointer",
    group: "Errors",
    value: "enum",
    meaning: "Указатель не является корректным device pointer для операции.",
    example: "`cudaFree` от host pointer или чужого pointer должен провалиться.",
    labHint: "Связано с ownership памяти в memory lab.",
  },
  {
    name: "cudaErrorInvalidMemcpyDirection",
    group: "Errors",
    value: "enum",
    meaning: "Направление `cudaMemcpyKind` не соответствует указателям или операции.",
    example: "Host pointer как destination с `cudaMemcpyHostToDevice` - ошибка направления.",
    labHint: "Переключай arrows Host/Device в memory lab.",
  },
  {
    name: "cudaErrorLaunchFailure",
    group: "Errors",
    value: "enum",
    meaning: "Kernel launch завершился с ошибкой выполнения.",
    example: "Может проявиться на синхронизации после ошибочного kernel.",
    labHint: "В error lab соответствует ошибке после `cudaDeviceSynchronize`.",
  },
  {
    name: "cudaErrorLaunchOutOfResources",
    group: "Errors",
    value: "enum",
    meaning: "Launch требует больше ресурсов, чем доступно: threads, registers, shared memory.",
    example: "Слишком большой block или dynamic shared memory вызывает launch error.",
    labHint: "В occupancy lab двигай block/registers/shared до красной зоны.",
  },
  {
    name: "cudaErrorIllegalAddress",
    group: "Errors",
    value: "enum",
    meaning: "Kernel обратился к недопустимому адресу памяти.",
    example: "Out-of-bounds write часто обнаруживается на sync.",
    labHint: "В error lab отключи guard и посмотри delayed failure.",
  },
  {
    name: "cudaErrorNotReady",
    group: "Errors",
    value: "enum",
    meaning: "Асинхронная операция или event еще не завершены.",
    example: "`cudaEventQuery(event)` может вернуть `cudaErrorNotReady`.",
    labHint: "В streams lab это состояние marker до конца timeline.",
  },
  {
    name: "cudaErrorNotSupported",
    group: "Errors",
    value: "enum",
    meaning: "Операция не поддерживается текущим устройством или режимом.",
    example: "Некоторые advanced features требуют определенной compute capability.",
    labHint: "Проверяй feature через `cudaDeviceGetAttribute` до использования.",
  },
  {
    name: "cudaErrorUnknown",
    group: "Errors",
    value: "enum",
    meaning: "Неуточненная runtime error.",
    example: "Логируй окружение, device props и минимальный repro.",
    labHint: "В учебнике это сигнал перейти к системной диагностике.",
  },
  {
    name: "cudaMemcpyHostToHost",
    group: "cudaMemcpyKind",
    value: "enum",
    meaning: "Копирование host memory в host memory через CUDA API.",
    example: "`cudaMemcpy(dst_h, src_h, bytes, cudaMemcpyHostToHost)`.",
    labHint: "Стрелка не пересекает границу CPU/GPU.",
  },
  {
    name: "cudaMemcpyHostToDevice",
    group: "cudaMemcpyKind",
    value: "enum",
    meaning: "Копирование CPU -> GPU.",
    example: "Загрузка входного массива перед kernel.",
    labHint: "В memory lab это стрелка Host RAM -> Device global memory.",
  },
  {
    name: "cudaMemcpyDeviceToHost",
    group: "cudaMemcpyKind",
    value: "enum",
    meaning: "Копирование GPU -> CPU.",
    example: "Возврат результата после kernel.",
    labHint: "В memory lab это стрелка Device global memory -> Host RAM.",
  },
  {
    name: "cudaMemcpyDeviceToDevice",
    group: "cudaMemcpyKind",
    value: "enum",
    meaning: "Копирование внутри device memory.",
    example: "Перекладка temporary buffer без участия host.",
    labHint: "Стрелка остается внутри GPU.",
  },
  {
    name: "cudaMemcpyDefault",
    group: "cudaMemcpyKind",
    value: "enum",
    meaning: "Runtime сам определяет направление по unified virtual addressing.",
    example: "`cudaMemcpyAsync(dst, src, bytes, cudaMemcpyDefault, stream)`.",
    labHint: "Удобно, но требует корректных указателей и UVA.",
  },
  {
    name: "cudaHostAllocDefault",
    group: "Host memory flags",
    value: "0",
    meaning: "Обычная pinned host memory.",
    example: "`cudaHostAlloc(&p, bytes, cudaHostAllocDefault)`.",
    labHint: "Ускоряет async copies в streams lab.",
  },
  {
    name: "cudaHostAllocPortable",
    group: "Host memory flags",
    value: "flag",
    meaning: "Pinned allocation доступна всем CUDA contexts.",
    example: "Полезно в multi-context приложениях.",
    labHint: "Меняет область видимости allocation, не паттерн доступа.",
  },
  {
    name: "cudaHostAllocMapped",
    group: "Host memory flags",
    value: "flag",
    meaning: "Host memory можно отобразить в address space device.",
    example: "Получай device pointer через `cudaHostGetDevicePointer`.",
    labHint: "Смотри на это как zero-copy, полезный не для всех workloads.",
  },
  {
    name: "cudaHostAllocWriteCombined",
    group: "Host memory flags",
    value: "flag",
    meaning: "Host allocation оптимизирована для CPU writes и transfer к device.",
    example: "Хорошо для producer buffer, который CPU только записывает.",
    labHint: "Ускоряет один паттерн и ухудшает CPU reads.",
  },
  {
    name: "cudaHostRegisterDefault",
    group: "Host register flags",
    value: "0",
    meaning: "Регистрирует существующую host memory как pinned.",
    example: "`cudaHostRegister(ptr, bytes, cudaHostRegisterDefault)`.",
    labHint: "Используй, когда allocation уже сделан чужим кодом.",
  },
  {
    name: "cudaHostRegisterPortable",
    group: "Host register flags",
    value: "flag",
    meaning: "Registered memory переносима между CUDA contexts.",
    example: "Вариант для сложных multi-context приложений.",
    labHint: "Похож по смыслу на `cudaHostAllocPortable`.",
  },
  {
    name: "cudaHostRegisterMapped",
    group: "Host register flags",
    value: "flag",
    meaning: "Registered memory можно map-нуть для device access.",
    example: "После регистрации получи device pointer.",
    labHint: "Zero-copy access конкурирует с явным copy; измеряй.",
  },
  {
    name: "cudaMemAttachGlobal",
    group: "Unified memory flags",
    value: "flag",
    meaning: "Managed allocation видна всем streams/devices, где это разрешено.",
    example: "Default flag для `cudaMallocManaged`.",
    labHint: "В unified lab это базовый режим общего указателя.",
  },
  {
    name: "cudaMemAttachHost",
    group: "Unified memory flags",
    value: "flag",
    meaning: "Managed allocation изначально привязана к host.",
    example: "GPU доступ требует явной attach/prefetch логики.",
    labHint: "Стартовая позиция страниц - CPU.",
  },
  {
    name: "cudaMemAttachSingle",
    group: "Unified memory flags",
    value: "flag",
    meaning: "Managed allocation связывается с одним stream.",
    example: "Используется для stream-scoped managed memory semantics.",
    labHint: "Сужает область доступа относительно global.",
  },
  {
    name: "cudaMemAdviseSetReadMostly",
    group: "Memory advice",
    value: "enum",
    meaning: "Подсказка: диапазон памяти в основном читают.",
    example: "`cudaMemAdvise(ptr, bytes, cudaMemAdviseSetReadMostly, device)`.",
    labHint: "В unified lab уменьшает лишние миграции при read-only доступе.",
  },
  {
    name: "cudaMemAdviseUnsetReadMostly",
    group: "Memory advice",
    value: "enum",
    meaning: "Отменяет read-mostly advice.",
    example: "Используй, если данные снова часто изменяются.",
    labHint: "Возвращает поведение к default.",
  },
  {
    name: "cudaMemAdviseSetPreferredLocation",
    group: "Memory advice",
    value: "enum",
    meaning: "Подсказывает предпочтительное устройство размещения pages.",
    example: "Для GPU-heavy массива укажи device id.",
    labHint: "В unified lab двигает baseline страниц к GPU.",
  },
  {
    name: "cudaMemAdviseUnsetPreferredLocation",
    group: "Memory advice",
    value: "enum",
    meaning: "Снимает preferred location advice.",
    example: "Полезно после смены owner устройства.",
    labHint: "Убирает bias миграции.",
  },
  {
    name: "cudaMemAdviseSetAccessedBy",
    group: "Memory advice",
    value: "enum",
    meaning: "Подсказывает, что device будет обращаться к диапазону памяти.",
    example: "Может заранее настроить mappings.",
    labHint: "Снижает стоимость первого доступа.",
  },
  {
    name: "cudaMemAdviseUnsetAccessedBy",
    group: "Memory advice",
    value: "enum",
    meaning: "Отменяет accessed-by advice.",
    example: "Сними подсказку, если устройство больше не использует диапазон.",
    labHint: "Чистка устаревших access assumptions.",
  },
  {
    name: "cudaCpuDeviceId",
    group: "Device ids",
    value: "special",
    meaning: "Специальный id CPU для Unified Memory prefetch.",
    example: "`cudaMemPrefetchAsync(ptr, bytes, cudaCpuDeviceId)`.",
    labHint: "В unified lab это перенос страниц обратно к CPU.",
  },
  {
    name: "cudaInvalidDeviceId",
    group: "Device ids",
    value: "special",
    meaning: "Специальное значение невалидного device id.",
    example: "Используется runtime API для обозначения отсутствующего device.",
    labHint: "Не выбирай его как destination для вычислений.",
  },
  {
    name: "cudaStreamDefault",
    group: "Stream flags",
    value: "0",
    meaning: "Stream с default behavior.",
    example: "`cudaStreamCreateWithFlags(&s, cudaStreamDefault)`.",
    labHint: "В streams lab это обычная линия выполнения.",
  },
  {
    name: "cudaStreamNonBlocking",
    group: "Stream flags",
    value: "flag",
    meaning: "Stream не синхронизируется неявно с legacy default stream.",
    example: "Частый выбор для overlap pipeline.",
    labHint: "В streams lab помогает независимым линиям перекрываться.",
  },
  {
    name: "cudaStreamLegacy",
    group: "Special streams",
    value: "handle",
    meaning: "Legacy default stream handle с исторической синхронизацией.",
    example: "Операции в legacy default stream могут неявно синхронизироваться с другими streams.",
    labHint: "Может неожиданно разрушить overlap.",
  },
  {
    name: "cudaStreamPerThread",
    group: "Special streams",
    value: "handle",
    meaning: "Default stream, локальный для host thread.",
    example: "Уменьшает глобальную синхронизацию default stream.",
    labHint: "Полезен в multi-threaded host коде.",
  },
  {
    name: "cudaEventDefault",
    group: "Event flags",
    value: "0",
    meaning: "Event с timing и default synchronization behavior.",
    example: "`cudaEventCreateWithFlags(&e, cudaEventDefault)`.",
    labHint: "В streams lab подходит для измерения времени.",
  },
  {
    name: "cudaEventBlockingSync",
    group: "Event flags",
    value: "flag",
    meaning: "Host thread будет блокироваться более экономно при ожидании event.",
    example: "Полезно, когда ожидание может быть долгим.",
    labHint: "Меняет поведение CPU wait, не GPU timeline.",
  },
  {
    name: "cudaEventDisableTiming",
    group: "Event flags",
    value: "flag",
    meaning: "Event не хранит timing data.",
    example: "Для dependency marker без измерения времени.",
    labHint: "В streams lab уменьшает overhead синхронизационных markers.",
  },
  {
    name: "cudaEventInterprocess",
    group: "Event flags",
    value: "flag",
    meaning: "Event можно использовать для interprocess synchronization.",
    example: "Нужен вместе с IPC event handles.",
    labHint: "Редко нужен в учебных single-process examples.",
  },
  {
    name: "cudaEventRecordDefault",
    group: "Event record flags",
    value: "0",
    meaning: "Default режим записи event.",
    example: "`cudaEventRecordWithFlags(e, stream, cudaEventRecordDefault)`.",
    labHint: "Marker попадает в выбранный stream.",
  },
  {
    name: "cudaEventRecordExternal",
    group: "Event record flags",
    value: "flag",
    meaning: "Запись event учитывается как external node при graph capture.",
    example: "Используется в сложной интеграции CUDA Graphs.",
    labHint: "Относится к graph lab и capture semantics.",
  },
  {
    name: "cudaEventWaitDefault",
    group: "Event wait flags",
    value: "0",
    meaning: "Default режим ожидания event stream-ом.",
    example: "`cudaStreamWaitEvent(stream, event, cudaEventWaitDefault)`.",
    labHint: "Обычная dependency edge между streams.",
  },
  {
    name: "cudaEventWaitExternal",
    group: "Event wait flags",
    value: "flag",
    meaning: "Ожидание event учитывается как external node при graph capture.",
    example: "Нужно для точного capture внешних зависимостей.",
    labHint: "Появляется в graph lab при captured dependencies.",
  },
  {
    name: "cudaLimitStackSize",
    group: "Device limits",
    value: "enum",
    meaning: "Размер stack для device threads.",
    example: "`cudaDeviceSetLimit(cudaLimitStackSize, bytes)` для deep device calls.",
    labHint: "Большой stack уменьшает доступные ресурсы.",
  },
  {
    name: "cudaLimitPrintfFifoSize",
    group: "Device limits",
    value: "enum",
    meaning: "Размер FIFO для device-side `printf`.",
    example: "Увеличь лимит перед debug kernel с большим количеством printf.",
    labHint: "Debug удобство, не performance path.",
  },
  {
    name: "cudaLimitMallocHeapSize",
    group: "Device limits",
    value: "enum",
    meaning: "Размер heap для device-side malloc/free.",
    example: "`cudaDeviceSetLimit(cudaLimitMallocHeapSize, 64 << 20)`.",
    labHint: "Device malloc часто дорогой; используй осознанно.",
  },
  {
    name: "cudaLimitDevRuntimeSyncDepth",
    group: "Device limits",
    value: "enum",
    meaning: "Глубина device runtime synchronization для dynamic parallelism.",
    example: "Нужен только для kernels, запускающих kernels.",
    labHint: "Продвинутая тема за пределами базового маршрута.",
  },
  {
    name: "cudaLimitDevRuntimePendingLaunchCount",
    group: "Device limits",
    value: "enum",
    meaning: "Количество pending launches для dynamic parallelism.",
    example: "Настраивается для device-side kernel launches.",
    labHint: "Связано с nested launches.",
  },
  {
    name: "cudaLimitMaxL2FetchGranularity",
    group: "Device limits",
    value: "enum",
    meaning: "Подсказка runtime для L2 fetch granularity.",
    example: "Редко используется в начальном CUDA-коде.",
    labHint: "Относится к тонкой настройке memory behavior.",
  },
  {
    name: "cudaLimitPersistingL2CacheSize",
    group: "Device limits",
    value: "enum",
    meaning: "Размер persisting L2 cache set-aside.",
    example: "Используется с access policy windows.",
    labHint: "Продвинутая оптимизация повторного доступа.",
  },
  {
    name: "cudaFuncCachePreferNone",
    group: "Function cache",
    value: "enum",
    meaning: "Нет явного preference между L1 и shared memory.",
    example: "`cudaFuncSetCacheConfig(kernel, cudaFuncCachePreferNone)`.",
    labHint: "Default выбор архитектуры/runtime.",
  },
  {
    name: "cudaFuncCachePreferShared",
    group: "Function cache",
    value: "enum",
    meaning: "Предпочесть больше shared memory относительно L1.",
    example: "Полезно для kernels с тяжелым shared-memory tiling.",
    labHint: "В tiling lab увеличивает пространство для shared tiles.",
  },
  {
    name: "cudaFuncCachePreferL1",
    group: "Function cache",
    value: "enum",
    meaning: "Предпочесть больше L1 cache относительно shared memory.",
    example: "Может помочь read-heavy kernels без больших shared tiles.",
    labHint: "В memory lab полезно для cache-friendly global reads.",
  },
  {
    name: "cudaFuncCachePreferEqual",
    group: "Function cache",
    value: "enum",
    meaning: "Предпочесть равное деление L1/shared, если архитектура поддерживает.",
    example: "Компромисс для смешанного workload.",
    labHint: "Балансирует cache и managed shared memory.",
  },
  {
    name: "cudaSharedMemBankSizeDefault",
    group: "Shared memory config",
    value: "enum",
    meaning: "Default размер bank shared memory.",
    example: "`cudaDeviceSetSharedMemConfig(cudaSharedMemBankSizeDefault)`.",
    labHint: "В bank-conflict lab это базовая модель 32 banks.",
  },
  {
    name: "cudaSharedMemBankSizeFourByte",
    group: "Shared memory config",
    value: "enum",
    meaning: "Настройка bank size 4 bytes.",
    example: "Естественный режим для float/int access patterns.",
    labHint: "Каждый float lane может попасть в отдельный bank.",
  },
  {
    name: "cudaSharedMemBankSizeEightByte",
    group: "Shared memory config",
    value: "enum",
    meaning: "Настройка bank size 8 bytes.",
    example: "Может быть полезна для double-heavy access patterns на поддерживаемых GPU.",
    labHint: "Меняет mapping адресов на banks.",
  },
  {
    name: "cudaDevAttrMaxThreadsPerBlock",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Максимальное количество потоков в одном block.",
    example: "Проверь перед выбором block size.",
    labHint: "В launch lab это верхняя граница slider blockDim.",
  },
  {
    name: "cudaDevAttrMaxBlockDimX",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Максимальный `blockDim.x`.",
    example: "Для 1D kernels ограничивает threads per block по x.",
    labHint: "Связан с размером коробки block.",
  },
  {
    name: "cudaDevAttrMaxBlockDimY",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Максимальный `blockDim.y`.",
    example: "В 2D kernels проверяй y размер block.",
    labHint: "В tiling lab ограничивает tile height.",
  },
  {
    name: "cudaDevAttrMaxBlockDimZ",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Максимальный `blockDim.z`.",
    example: "Используется для 3D grids/volumes.",
    labHint: "Расширяет модель block в третью ось.",
  },
  {
    name: "cudaDevAttrMaxGridDimX",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Максимальный `gridDim.x`.",
    example: "Ограничивает количество blocks в x dimension.",
    labHint: "В launch lab помогает понять огромные arrays.",
  },
  {
    name: "cudaDevAttrMaxGridDimY",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Максимальный `gridDim.y`.",
    example: "Для 2D image kernels.",
    labHint: "В tiling lab это число tile columns/rows.",
  },
  {
    name: "cudaDevAttrMaxGridDimZ",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Максимальный `gridDim.z`.",
    example: "Для 3D volume processing.",
    labHint: "Добавляет третью координату сетки.",
  },
  {
    name: "cudaDevAttrMaxSharedMemoryPerBlock",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Максимум shared memory на block без opt-in расширений.",
    example: "Сравни с `dynamic_smem_bytes` в kernel launch.",
    labHint: "В occupancy lab ограничивает blocks per SM.",
  },
  {
    name: "cudaDevAttrMaxSharedMemoryPerBlockOptin",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Максимум dynamic shared memory на block при opt-in.",
    example: "Требует `cudaFuncSetAttribute`.",
    labHint: "В tiling lab позволяет большие tiles на новых GPU.",
  },
  {
    name: "cudaDevAttrTotalConstantMemory",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Общий объем constant memory.",
    example: "Проверяй перед размещением больших lookup tables.",
    labHint: "В memory lab constant memory показана как отдельная область.",
  },
  {
    name: "cudaDevAttrWarpSize",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Размер warp в потоках.",
    example: "Чаще всего 32, но лучше не хардкодить без причины.",
    labHint: "В warp lab это число lanes.",
  },
  {
    name: "cudaDevAttrMaxPitch",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Максимальный pitch для pitched allocations.",
    example: "Проверяется для больших 2D allocations.",
    labHint: "Связан с image/pitched memory layouts.",
  },
  {
    name: "cudaDevAttrMaxRegistersPerBlock",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Максимум registers, доступных одному block.",
    example: "Registers per thread * threads per block не должен превысить лимит.",
    labHint: "В occupancy lab это один из главных ограничителей.",
  },
  {
    name: "cudaDevAttrClockRate",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Clock rate устройства в kHz.",
    example: "Используется для диагностики, но не заменяет benchmark.",
    labHint: "Не путай частоту с реальной throughput.",
  },
  {
    name: "cudaDevAttrTextureAlignment",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Требование alignment для texture bindings.",
    example: "Важно для legacy texture reference workflows.",
    labHint: "Относится к texture memory.",
  },
  {
    name: "cudaDevAttrMultiProcessorCount",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Количество streaming multiprocessors.",
    example: "Полезно для оценки общего параллелизма и grid sizing.",
    labHint: "В occupancy lab SM count масштабирует весь GPU.",
  },
  {
    name: "cudaDevAttrKernelExecTimeout",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Есть ли watchdog timeout для долгих kernels.",
    example: "На display GPU долгий kernel может быть прерван.",
    labHint: "Учитывай при debug на desktop GPU.",
  },
  {
    name: "cudaDevAttrIntegrated",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Устройство интегрировано с host memory subsystem.",
    example: "Влияет на memory transfer assumptions.",
    labHint: "Меняет mental model Host RAM vs Device RAM.",
  },
  {
    name: "cudaDevAttrCanMapHostMemory",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Устройство может map-ить host memory в device address space.",
    example: "Нужно для mapped pinned memory.",
    labHint: "Связано с `cudaHostAllocMapped`.",
  },
  {
    name: "cudaDevAttrComputeMode",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Compute mode устройства: default, exclusive, prohibited.",
    example: "В кластере может ограничивать одновременных пользователей.",
    labHint: "Это режим доступа к GPU, не kernel property.",
  },
  {
    name: "cudaDevAttrConcurrentKernels",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Поддерживает ли устройство одновременное выполнение kernels.",
    example: "Важно для overlap нескольких streams.",
    labHint: "В streams lab влияет на параллельные kernel bars.",
  },
  {
    name: "cudaDevAttrEccEnabled",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Включена ли ECC память.",
    example: "Важно для надежности и диагностики datacenter GPU.",
    labHint: "Может влиять на effective memory bandwidth.",
  },
  {
    name: "cudaDevAttrPciBusId",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "PCI bus id устройства.",
    example: "Используй для сопоставления с `nvidia-smi`.",
    labHint: "Помогает выбрать физический GPU.",
  },
  {
    name: "cudaDevAttrMemoryClockRate",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Memory clock rate.",
    example: "Вместе с bus width дает грубую оценку bandwidth.",
    labHint: "В memory lab это фон для bandwidth bars.",
  },
  {
    name: "cudaDevAttrGlobalMemoryBusWidth",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Ширина memory bus в битах.",
    example: "Используется для теоретической оценки bandwidth.",
    labHint: "Шире bus - потенциально выше throughput для coalesced access.",
  },
  {
    name: "cudaDevAttrL2CacheSize",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Размер L2 cache.",
    example: "Важен для kernels с reuse через global memory.",
    labHint: "В memory lab cache находится между SM и global memory.",
  },
  {
    name: "cudaDevAttrMaxThreadsPerMultiProcessor",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Максимальное число resident threads на SM.",
    example: "Один из лимитов occupancy.",
    labHint: "В occupancy lab задает потолок active threads.",
  },
  {
    name: "cudaDevAttrUnifiedAddressing",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Поддержка unified virtual addressing.",
    example: "Нужна для некоторых pointer direction conveniences.",
    labHint: "Связана с `cudaMemcpyDefault`.",
  },
  {
    name: "cudaDevAttrComputeCapabilityMajor",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Major version compute capability.",
    example: "Feature gates часто зависят от major/minor.",
    labHint: "Используй для выбора advanced paths.",
  },
  {
    name: "cudaDevAttrComputeCapabilityMinor",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Minor version compute capability.",
    example: "Пара с major описывает архитектурные возможности.",
    labHint: "Сравнивай как пару, а не одну цифру.",
  },
  {
    name: "cudaDevAttrManagedMemory",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Поддержка Managed/Unified Memory.",
    example: "Проверяй перед reliance на `cudaMallocManaged`.",
    labHint: "В unified lab это feature switch.",
  },
  {
    name: "cudaDevAttrConcurrentManagedAccess",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "CPU/GPU могут конкурентно обращаться к managed memory с соответствующей поддержкой.",
    example: "Влияет на сложные unified memory workflows.",
    labHint: "Определяет, насколько свободно страницы доступны одновременно.",
  },
  {
    name: "cudaDevAttrPageableMemoryAccess",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Устройство может обращаться к pageable host memory при поддержке системы.",
    example: "Не отменяет полезность pinned memory для performance.",
    labHint: "В memory lab это advanced path.",
  },
  {
    name: "cudaDevAttrCooperativeLaunch",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Поддержка cooperative kernel launch.",
    example: "Нужна для grid-wide synchronization patterns.",
    labHint: "Продвинутая синхронизация за пределами базовых blocks.",
  },
  {
    name: "cudaDevAttrMaxSharedMemoryPerMultiprocessor",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Максимум shared memory на SM.",
    example: "Ограничивает число resident blocks с shared memory.",
    labHint: "В occupancy lab shared per block делит этот бюджет.",
  },
  {
    name: "cudaDevAttrMaxBlocksPerMultiprocessor",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Максимальное число resident blocks на SM.",
    example: "Даже маленькие blocks не могут превысить этот лимит.",
    labHint: "В occupancy lab это потолок blocks per SM.",
  },
  {
    name: "cudaDevAttrDirectManagedMemAccessFromHost",
    group: "Device attributes",
    value: "cudaDeviceAttr",
    meaning: "Host может напрямую обращаться к managed memory на устройстве при поддержке платформы.",
    example: "Редкий advanced attribute для managed memory.",
    labHint: "Связан с unified memory placement.",
  },
  {
    name: "cudaDeviceScheduleAuto",
    group: "Device flags",
    value: "flag",
    meaning: "Runtime сам выбирает scheduling policy host thread при ожидании device.",
    example: "`cudaSetDeviceFlags(cudaDeviceScheduleAuto)`.",
    labHint: "Меняет CPU-side wait behavior.",
  },
  {
    name: "cudaDeviceScheduleSpin",
    group: "Device flags",
    value: "flag",
    meaning: "Host thread активно крутится при ожидании, снижая latency ценой CPU.",
    example: "Для low-latency коротких waits.",
    labHint: "Быстрее реагирует, но сжигает CPU core.",
  },
  {
    name: "cudaDeviceScheduleYield",
    group: "Device flags",
    value: "flag",
    meaning: "Host thread уступает CPU при ожидании.",
    example: "Компромисс для multi-threaded CPU workloads.",
    labHint: "Меняет CPU responsiveness.",
  },
  {
    name: "cudaDeviceScheduleBlockingSync",
    group: "Device flags",
    value: "flag",
    meaning: "Host thread блокируется при синхронизации.",
    example: "Полезно, когда нужно экономить CPU во время долгих GPU tasks.",
    labHint: "Похоже на blocking event wait на уровне device flags.",
  },
  {
    name: "cudaDeviceMapHost",
    group: "Device flags",
    value: "flag",
    meaning: "Разрешает mapped pinned allocations.",
    example: "Устанавливается до использования mapped host memory на старых flows.",
    labHint: "Связано с zero-copy path.",
  },
  {
    name: "cudaDeviceLmemResizeToMax",
    group: "Device flags",
    value: "flag",
    meaning: "Сохраняет local memory allocation на максимальном размере между launches.",
    example: "Может уменьшить allocation overhead для kernels с local memory.",
    labHint: "Относится к register spill/local memory behavior.",
  },
  {
    name: "cudaComputeModeDefault",
    group: "Compute mode",
    value: "enum",
    meaning: "Default mode: несколько host threads/processes могут использовать GPU согласно правилам драйвера.",
    example: "Обычный режим рабочей станции.",
    labHint: "Не ограничивает учебные examples.",
  },
  {
    name: "cudaComputeModeExclusive",
    group: "Compute mode",
    value: "enum",
    meaning: "Legacy exclusive mode для одного CUDA context.",
    example: "Встречается на старых конфигурациях.",
    labHint: "Может мешать нескольким процессам.",
  },
  {
    name: "cudaComputeModeProhibited",
    group: "Compute mode",
    value: "enum",
    meaning: "Compute запрещен на устройстве.",
    example: "Runtime не сможет запускать kernels.",
    labHint: "Pre-flight должен остановить программу.",
  },
  {
    name: "cudaComputeModeExclusiveProcess",
    group: "Compute mode",
    value: "enum",
    meaning: "Только один процесс может создать CUDA context на GPU.",
    example: "Частый режим в shared clusters.",
    labHint: "Нужен для администрирования, не для kernel code.",
  },
  {
    name: "cudaArrayDefault",
    group: "Array flags",
    value: "0",
    meaning: "Default CUDA array allocation.",
    example: "Базовый flag для texture/surface arrays.",
    labHint: "Texture memory тема для дальнейшего изучения.",
  },
  {
    name: "cudaArrayLayered",
    group: "Array flags",
    value: "flag",
    meaning: "CUDA array состоит из слоев.",
    example: "Используется для layered textures.",
    labHint: "Добавляет измерение layer.",
  },
  {
    name: "cudaArraySurfaceLoadStore",
    group: "Array flags",
    value: "flag",
    meaning: "Array можно использовать с surface load/store.",
    example: "Нужно для surface writes.",
    labHint: "Surface path позволяет писать в array.",
  },
  {
    name: "cudaArrayCubemap",
    group: "Array flags",
    value: "flag",
    meaning: "Array представляет cubemap.",
    example: "Графика и environment maps.",
    labHint: "Специализированная texture layout.",
  },
  {
    name: "cudaArrayTextureGather",
    group: "Array flags",
    value: "flag",
    meaning: "Array поддерживает texture gather операции.",
    example: "Используется с texture sampling features.",
    labHint: "Продвинутый texture access.",
  },
  {
    name: "cudaArrayColorAttachment",
    group: "Array flags",
    value: "flag",
    meaning: "Array может быть color attachment в graphics interop.",
    example: "CUDA/OpenGL/Vulkan interop сценарии.",
    labHint: "За пределами базового CUDA C++ маршрута.",
  },
  {
    name: "cudaReadModeElementType",
    group: "Texture read mode",
    value: "enum",
    meaning: "Texture read возвращает исходный тип элемента.",
    example: "Integer texture read остается integer.",
    labHint: "Контролирует интерпретацию texture fetch.",
  },
  {
    name: "cudaReadModeNormalizedFloat",
    group: "Texture read mode",
    value: "enum",
    meaning: "Texture read нормализует integer data в float диапазон.",
    example: "Удобно для normalized image data.",
    labHint: "Меняет значение, а не адрес.",
  },
  {
    name: "cudaFilterModePoint",
    group: "Texture filter mode",
    value: "enum",
    meaning: "Texture fetch берет ближайший элемент.",
    example: "Nearest-neighbor sampling.",
    labHint: "Дискретный выбор texel.",
  },
  {
    name: "cudaFilterModeLinear",
    group: "Texture filter mode",
    value: "enum",
    meaning: "Texture fetch интерполирует соседние элементы.",
    example: "Linear interpolation for images/fields.",
    labHint: "Аппаратная интерполяция между samples.",
  },
  {
    name: "cudaAddressModeWrap",
    group: "Texture address mode",
    value: "enum",
    meaning: "Texture coordinates wrap around.",
    example: "Координата 1.2 превращается в 0.2 для normalized wrap.",
    labHint: "Полезно для периодических данных.",
  },
  {
    name: "cudaAddressModeClamp",
    group: "Texture address mode",
    value: "enum",
    meaning: "Texture coordinates clamp к границе.",
    example: "Out-of-range reads возвращают крайний texel.",
    labHint: "Защищает sampling на краях изображения.",
  },
  {
    name: "cudaAddressModeMirror",
    group: "Texture address mode",
    value: "enum",
    meaning: "Texture coordinates отражаются зеркально.",
    example: "Используется для mirror tiling.",
    labHint: "Граница ведет себя как зеркало.",
  },
  {
    name: "cudaAddressModeBorder",
    group: "Texture address mode",
    value: "enum",
    meaning: "Out-of-range texture access возвращает border color/value.",
    example: "Удобно для convolution borders.",
    labHint: "Граница не clamp-ится, а заполняется border.",
  },
  {
    name: "cudaStreamCaptureModeGlobal",
    group: "Graph capture",
    value: "enum",
    meaning: "Строгий capture mode: потенциально unsafe CUDA calls из других threads конфликтуют с capture.",
    example: "`cudaStreamBeginCapture(stream, cudaStreamCaptureModeGlobal)`.",
    labHint: "В graphs lab это самый осторожный режим capture.",
  },
  {
    name: "cudaStreamCaptureModeThreadLocal",
    group: "Graph capture",
    value: "enum",
    meaning: "Capture ограничения применяются к текущему host thread.",
    example: "Удобнее для multi-threaded host code, если зависимости контролируются.",
    labHint: "Меняет область контроля capture.",
  },
  {
    name: "cudaStreamCaptureModeRelaxed",
    group: "Graph capture",
    value: "enum",
    meaning: "Менее строгий capture mode.",
    example: "Используй только если понимаешь side effects runtime calls.",
    labHint: "В graphs lab это режим для экспертов.",
  },
  {
    name: "cudaGraphInstantiateFlagAutoFreeOnLaunch",
    group: "Graph flags",
    value: "flag",
    meaning: "Флаг instantiate для автоматического освобождения некоторых graph allocations на launch.",
    example: "Используется со stream-ordered allocation nodes.",
    labHint: "Продвинутая оптимизация graph memory lifecycle.",
  },
  {
    name: "cudaMemPoolReuseFollowEventDependencies",
    group: "Memory pool flags",
    value: "flag",
    meaning: "Memory pool reuse учитывает event dependencies.",
    example: "Настраивается через mempool attributes.",
    labHint: "Связано с async allocator correctness.",
  },
  {
    name: "cudaMemPoolReuseAllowOpportunistic",
    group: "Memory pool flags",
    value: "flag",
    meaning: "Разрешает opportunistic reuse памяти в pool.",
    example: "Может улучшить reuse при stream-ordered allocations.",
    labHint: "Оптимизация allocator behavior.",
  },
  {
    name: "cudaMemPoolReuseAllowInternalDependencies",
    group: "Memory pool flags",
    value: "flag",
    meaning: "Runtime может добавлять internal dependencies для безопасного reuse.",
    example: "Помогает memory pool переиспользовать blocks между streams.",
    labHint: "Может добавить зависимости ради correctness.",
  },
];

export const sources = [
  {
    label: "CUDA Toolkit Documentation 13.2 Update 1",
    url: "https://docs.nvidia.com/cuda/",
  },
  {
    label: "CUDA Programming Guide",
    url: "https://docs.nvidia.com/cuda/cuda-programming-guide/index.html",
  },
  {
    label: "CUDA C++ Best Practices Guide",
    url: "https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/index.html",
  },
  {
    label: "CUDA Runtime API",
    url: "https://docs.nvidia.com/cuda/cuda-runtime-api/index.html",
  },
];
