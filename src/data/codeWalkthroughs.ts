export type CodeWalkthrough = {
  title: string;
  excerpt: string;
  points: Array<{
    code: string;
    explanation: string;
  }>;
  takeaway: string;
};

export const codeWalkthroughs: Record<string, CodeWalkthrough> = {
  "start-map": {
    title: "Минимальная CUDA-программа: host управляет, GPU считает",
    excerpt: `__global__ void add_one(float* data, int n) {
  int i = blockIdx.x * blockDim.x + threadIdx.x;
  if (i < n) data[i] += 1.0f;
}

float* d_data = nullptr;
cudaMalloc(&d_data, n * sizeof(float));
add_one<<<grid, block>>>(d_data, n);
cudaDeviceSynchronize();
cudaFree(d_data);`,
    points: [
      {
        code: "__global__ void add_one(...)",
        explanation:
          "`__global__` говорит компилятору CUDA, что функция вызывается с CPU, но выполняется на GPU. Это не обычный C++ вызов: при launch будет создано много потоков, и каждый поток выполнит тело этой функции.",
      },
      {
        code: "int i = blockIdx.x * blockDim.x + threadIdx.x;",
        explanation:
          "Каждый поток сам вычисляет, какой элемент массива ему принадлежит. `blockIdx.x * blockDim.x` пропускает элементы предыдущих блоков, а `threadIdx.x` выбирает позицию внутри текущего блока.",
      },
      {
        code: "if (i < n) data[i] += 1.0f;",
        explanation:
          "Последний блок часто содержит лишние потоки. Проверка `i < n` не дает этим потокам обратиться за пределы массива. В CUDA такой guard почти всегда нужен в kernels над массивами произвольной длины.",
      },
      {
        code: "cudaMalloc(&d_data, n * sizeof(float));",
        explanation:
          "Память выделяется на GPU. CPU получает handle-указатель, но не должен читать или писать `d_data` как обычный host pointer.",
      },
      {
        code: "add_one<<<grid, block>>>(d_data, n);",
        explanation:
          "Тройные угловые скобки задают launch configuration. `grid` - сколько блоков создать, `block` - сколько потоков будет в каждом блоке.",
      },
      {
        code: "cudaDeviceSynchronize();",
        explanation:
          "Kernel launch асинхронен относительно CPU. Синхронизация нужна, чтобы дождаться выполнения и увидеть возможную ошибку kernel до освобождения памяти или чтения результата.",
      },
    ],
    takeaway:
      "В первой CUDA-программе важно видеть две части: host-код строит окружение и запускает работу, а device-код описывает действие одного GPU-потока.",
  },

  "kernel-indexing": {
    title: "SAXPY: один поток считает один элемент",
    excerpt: `__global__ void saxpy(float a, const float* x, float* y, int n) {
  int i = blockIdx.x * blockDim.x + threadIdx.x;
  if (i < n) {
    y[i] = a * x[i] + y[i];
  }
}

int block = 128;
int grid = (n + block - 1) / block;
saxpy<<<grid, block>>>(2.0f, d_x, d_y, n);`,
    points: [
      {
        code: "float a, const float* x, float* y, int n",
        explanation:
          "`a` - scalar, `x` и `y` - device pointers, `n` - длина массива. `x` помечен `const`, потому что kernel только читает его; `y` изменяется.",
      },
      {
        code: "int i = blockIdx.x * blockDim.x + threadIdx.x;",
        explanation:
          "Это линейная нумерация всех потоков grid. Если block size равен 128, поток `threadIdx.x = 5` в блоке `blockIdx.x = 3` получает индекс `3 * 128 + 5 = 389`.",
      },
      {
        code: "if (i < n)",
        explanation:
          "Launch обычно округляет число потоков вверх. Guard отсекает лишние потоки, которые существуют только потому, что размер блока фиксированный.",
      },
      {
        code: "y[i] = a * x[i] + y[i];",
        explanation:
          "Это вся полезная работа SAXPY. Каждый поток читает `x[i]`, читает старый `y[i]`, считает новое значение и пишет обратно ровно один элемент.",
      },
      {
        code: "int grid = (n + block - 1) / block;",
        explanation:
          "Это integer ceiling division. Она гарантирует, что потоков хватит на весь массив, даже если `n` не кратно `block`.",
      },
    ],
    takeaway:
      "Если kernel обрабатывает массив, сначала проверь три вещи: глобальный индекс, guard и то, что каждый поток пишет в уникальный адрес.",
  },

  "warp-simd": {
    title: "Ветвление внутри warp",
    excerpt: `__global__ void threshold(float* out, const float* in, int n, float t) {
  int i = blockIdx.x * blockDim.x + threadIdx.x;
  if (i >= n) return;

  if (in[i] > t) {
    out[i] = sqrtf(in[i]);
  } else {
    out[i] = in[i] * in[i];
  }
}`,
    points: [
      {
        code: "if (i >= n) return;",
        explanation:
          "Это guard в форме раннего выхода. Он защищает память и обычно создает divergence только на хвосте массива, где лишние потоки последнего блока завершаются сразу.",
      },
      {
        code: "if (in[i] > t)",
        explanation:
          "Это data-dependent branch. Разные lanes одного warp могут увидеть разные значения `in[i]` и пойти в разные ветки.",
      },
      {
        code: "out[i] = sqrtf(in[i]);",
        explanation:
          "Если часть lanes идет сюда, GPU выполняет эту ветку с маской активных lanes. Остальные lanes warp в этот момент не делают полезной работы.",
      },
      {
        code: "out[i] = in[i] * in[i];",
        explanation:
          "После первой ветки GPU выполняет `else` для lanes, которые не прошли условие. Поэтому результат корректен, но ветки одного warp сериализуются.",
      },
    ],
    takeaway:
      "Ветвления в CUDA разрешены. Опасность не в неправильности, а в том, что один warp может тратить несколько проходов на разные ветки.",
  },

  "memory-model": {
    title: "Stencil: загрузить соседей в shared memory",
    excerpt: `extern __shared__ float tile[];
int i = blockIdx.x * blockDim.x + threadIdx.x;
int t = threadIdx.x + 1;

if (i < n) tile[t] = in[i];
if (threadIdx.x == 0 && i > 0) tile[0] = in[i - 1];
__syncthreads();

out[i] = 0.25f * tile[t - 1] + 0.5f * tile[t] + 0.25f * tile[t + 1];`,
    points: [
      {
        code: "extern __shared__ float tile[];",
        explanation:
          "Это dynamic shared memory. Ее размер задается при launch третьим параметром `kernel<<<grid, block, sharedBytes>>>`.",
      },
      {
        code: "int t = threadIdx.x + 1;",
        explanation:
          "Внутри shared tile оставляется место слева для halo-элемента. Поэтому основной элемент потока кладется не в `tile[threadIdx.x]`, а в `tile[threadIdx.x + 1]`.",
      },
      {
        code: "tile[t] = in[i];",
        explanation:
          "Каждый поток загружает свой центральный элемент из global memory в shared memory. Потом соседи смогут читать его быстро из shared.",
      },
      {
        code: "if (threadIdx.x == 0 && i > 0) tile[0] = in[i - 1];",
        explanation:
          "Первый поток блока дополнительно загружает левый halo. Без halo крайний поток блока не смог бы посчитать stencil, потому что его левый сосед находится в предыдущем блоке.",
      },
      {
        code: "__syncthreads();",
        explanation:
          "Все потоки блока должны закончить заполнение shared memory до того, как кто-то начнет читать `tile[t - 1]`, `tile[t]` и `tile[t + 1]`.",
      },
    ],
    takeaway:
      "Shared memory полезна, когда блок потоков сначала совместно загружает данные, а затем переиспользует их несколько раз.",
  },

  "host-device-memory": {
    title: "Жизненный цикл device buffer",
    excerpt: `float* d_x = nullptr;
cudaMalloc(&d_x, n * sizeof(float));
cudaMemcpy(d_x, h_x.data(), n * sizeof(float), cudaMemcpyHostToDevice);

scale<<<grid, block>>>(d_x, n, 0.5f);
cudaMemcpy(h_x.data(), d_x, n * sizeof(float), cudaMemcpyDeviceToHost);
cudaFree(d_x);`,
    points: [
      {
        code: "float* d_x = nullptr;",
        explanation:
          "Префикс `d_` - распространенная договоренность: указатель относится к device memory. Это помогает не перепутать host и device pointers.",
      },
      {
        code: "cudaMalloc(&d_x, n * sizeof(float));",
        explanation:
          "Runtime выделяет память на GPU. Размер всегда указывается в байтах, поэтому нужен `sizeof(float)`.",
      },
      {
        code: "cudaMemcpy(..., cudaMemcpyHostToDevice);",
        explanation:
          "Данные из `std::vector` на CPU копируются в device buffer. После этой строки kernel может читать `d_x`.",
      },
      {
        code: "scale<<<grid, block>>>(d_x, n, 0.5f);",
        explanation:
          "В kernel передается device pointer. Передавать сюда `h_x.data()` в классической CUDA-модели нельзя.",
      },
      {
        code: "cudaMemcpy(..., cudaMemcpyDeviceToHost);",
        explanation:
          "Результат возвращается в host memory. Направление копирования теперь обратное.",
      },
      {
        code: "cudaFree(d_x);",
        explanation:
          "Device allocation нужно освобождать явно. В реальном коде это лучше оборачивать в RAII-класс, чтобы не терять память при exceptions.",
      },
    ],
    takeaway:
      "В простом CUDA pipeline всегда держи в голове стрелки: host input -> device buffer -> kernel -> host output.",
  },

  "shared-bank-conflicts": {
    title: "Transpose tile с padding",
    excerpt: `__shared__ float tile[32][33]; // +1 column breaks many bank conflicts

tile[threadIdx.y][threadIdx.x] = input[y * width + x];
__syncthreads();

output[x * height + y] = tile[threadIdx.x][threadIdx.y];`,
    points: [
      {
        code: "float tile[32][33];",
        explanation:
          "Логический tile остается 32x32, но физическая ширина строки становится 33. Это меняет stride между строками в shared memory.",
      },
      {
        code: "tile[threadIdx.y][threadIdx.x] = input[...]",
        explanation:
          "Потоки загружают данные в shared memory в естественном порядке. Обычно это хорошо сочетается с coalesced global reads.",
      },
      {
        code: "__syncthreads();",
        explanation:
          "Перед transpose-read нужно гарантировать, что все элементы tile уже записаны всеми потоками блока.",
      },
      {
        code: "tile[threadIdx.x][threadIdx.y]",
        explanation:
          "Это чтение транспонированного tile. Без padding stride мог бы привести к тому, что lanes warp попадут в один shared memory bank.",
      },
      {
        code: "output[x * height + y]",
        explanation:
          "Запись идет по транспонированному адресу: строки и столбцы меняются местами.",
      },
    ],
    takeaway:
      "Padding не меняет математику transpose, но меняет физическое расположение строк так, чтобы shared memory banks не конфликтовали.",
  },

  reductions: {
    title: "Block-level reduction через shared memory",
    excerpt: `s[tid] = x;
__syncthreads();

for (int stride = blockDim.x / 2; stride > 0; stride >>= 1) {
  if (tid < stride) s[tid] += s[tid + stride];
  __syncthreads();
}

if (tid == 0) partial[blockIdx.x] = s[0];`,
    points: [
      {
        code: "s[tid] = x;",
        explanation:
          "Каждый поток кладет свой локальный вклад в shared memory. Теперь значения доступны другим потокам этого же блока.",
      },
      {
        code: "__syncthreads();",
        explanation:
          "Нельзя начинать суммирование, пока не все потоки записали `s[tid]`.",
      },
      {
        code: "stride = blockDim.x / 2; stride >>= 1",
        explanation:
          "Stride задает расстояние до пары. На каждом шаге активных потоков становится вдвое меньше, а значения постепенно сворачиваются к `s[0]`.",
      },
      {
        code: "if (tid < stride) s[tid] += s[tid + stride];",
        explanation:
          "Только первая половина активных потоков складывает свою ячейку с парной ячейкой из второй половины.",
      },
      {
        code: "if (tid == 0) partial[blockIdx.x] = s[0];",
        explanation:
          "Один поток блока пишет итог блока в global memory. Потом эти partial results можно свернуть вторым kernel.",
      },
    ],
    takeaway:
      "Reduction в CUDA - это не один общий accumulator, а дерево частичных результатов с синхронизацией внутри блока.",
  },

  "atomics-races": {
    title: "Histogram через atomicAdd",
    excerpt: `__global__ void histogram(const unsigned char* data, int* bins, int n) {
  int i = blockIdx.x * blockDim.x + threadIdx.x;
  if (i < n) {
    atomicAdd(&bins[data[i]], 1);
  }
}`,
    points: [
      {
        code: "int i = blockIdx.x * blockDim.x + threadIdx.x;",
        explanation:
          "Каждый поток берет один input byte и решает, какую histogram bin нужно увеличить.",
      },
      {
        code: "if (i < n)",
        explanation:
          "Guard нужен по той же причине, что и в SAXPY: последний block может содержать лишние потоки.",
      },
      {
        code: "bins[data[i]]",
        explanation:
          "Значение пикселя или байта выбирает корзину histogram. Многие потоки могут выбрать одну и ту же корзину.",
      },
      {
        code: "atomicAdd(&bins[data[i]], 1);",
        explanation:
          "Без atomic обычный increment потерял бы часть обновлений. `atomicAdd` гарантирует, что каждый поток увеличит счетчик ровно один раз.",
      },
    ],
    takeaway:
      "Atomics нужны не потому, что потоков много, а потому что несколько потоков могут обновлять один и тот же адрес.",
  },

  "streams-events": {
    title: "Async pipeline в одном stream",
    excerpt: `cudaStreamCreateWithFlags(&stream, cudaStreamNonBlocking);

cudaMemcpyAsync(d_x, h_x, bytes, cudaMemcpyHostToDevice, stream);
kernel<<<grid, block, 0, stream>>>(d_x, d_y, n);
cudaMemcpyAsync(h_y, d_y, bytes, cudaMemcpyDeviceToHost, stream);

cudaStreamSynchronize(stream);`,
    points: [
      {
        code: "cudaStreamCreateWithFlags(..., cudaStreamNonBlocking);",
        explanation:
          "Создается stream, который не обязан неявно синхронизироваться с legacy default stream. Это важно для overlap.",
      },
      {
        code: "cudaMemcpyAsync(..., cudaMemcpyHostToDevice, stream);",
        explanation:
          "Копирование input ставится в очередь stream. Для настоящей асинхронности host memory обычно должна быть pinned.",
      },
      {
        code: "kernel<<<grid, block, 0, stream>>>",
        explanation:
          "Kernel запускается в тот же stream, поэтому начнется после H2D copy. Третий параметр `0` - dynamic shared memory bytes.",
      },
      {
        code: "cudaMemcpyAsync(..., cudaMemcpyDeviceToHost, stream);",
        explanation:
          "D2H copy результата начнется после kernel, потому что все три операции стоят в одном stream.",
      },
      {
        code: "cudaStreamSynchronize(stream);",
        explanation:
          "CPU ждет только этот stream. Это точнее, чем `cudaDeviceSynchronize`, если в других streams идет независимая работа.",
      },
    ],
    takeaway:
      "Stream - это упорядоченная очередь. Overlap появляется не внутри одной очереди, а между несколькими независимыми очередями.",
  },

  "occupancy-performance": {
    title: "Автоподбор block size через occupancy helper",
    excerpt: `int minGrid = 0;
int block = 0;
cudaOccupancyMaxPotentialBlockSize(&minGrid, &block, my_kernel, 0, 0);

int grid = (n + block - 1) / block;
my_kernel<<<grid, block>>>(args...);`,
    points: [
      {
        code: "cudaOccupancyMaxPotentialBlockSize(...)",
        explanation:
          "Runtime оценивает block size, который дает хороший theoretical occupancy для конкретного kernel и ограничений устройства.",
      },
      {
        code: "&minGrid, &block",
        explanation:
          "`block` получает рекомендуемый размер блока. `minGrid` показывает минимальный grid size, который может понадобиться для заполнения устройства.",
      },
      {
        code: "my_kernel, 0, 0",
        explanation:
          "Здесь передается kernel function и параметры dynamic shared memory/block size limit. Если kernel использует dynamic shared memory, ноль нужно заменить реальным размером или callback-логикой.",
      },
      {
        code: "grid = (n + block - 1) / block;",
        explanation:
          "Даже если block подобран автоматически, grid все равно должен покрывать весь input.",
      },
      {
        code: "my_kernel<<<grid, block>>>(args...);",
        explanation:
          "Occupancy helper дает стартовую точку. Финальный выбор block size нужно проверять benchmark-ом.",
      },
    ],
    takeaway:
      "Occupancy helper полезен как первый ориентир, но не заменяет измерения реального времени kernel.",
  },

  "matmul-tiling": {
    title: "Tiled matrix multiply",
    excerpt: `__shared__ float As[TILE][TILE];
__shared__ float Bs[TILE][TILE];

for (int k = 0; k < N; k += TILE) {
  As[threadIdx.y][threadIdx.x] = A[row * N + (k + threadIdx.x)];
  Bs[threadIdx.y][threadIdx.x] = B[(k + threadIdx.y) * N + col];
  __syncthreads();

  for (int j = 0; j < TILE; ++j) acc += As[threadIdx.y][j] * Bs[j][threadIdx.x];
  __syncthreads();
}`,
    points: [
      {
        code: "__shared__ float As[TILE][TILE];",
        explanation:
          "Block выделяет shared tile для матрицы A. Все потоки блока смогут читать эти значения много раз.",
      },
      {
        code: "__shared__ float Bs[TILE][TILE];",
        explanation:
          "Аналогичный tile для матрицы B. Вместе они дают reuse: один global load используется несколькими multiply-add операциями.",
      },
      {
        code: "for (int k = 0; k < N; k += TILE)",
        explanation:
          "Матрица перемножается по частям вдоль общей размерности `k`. На каждой итерации загружается следующая пара tiles A/B.",
      },
      {
        code: "As[...] = A[...]; Bs[...] = B[...];",
        explanation:
          "Каждый поток загружает один элемент A tile и один элемент B tile из global memory в shared memory.",
      },
      {
        code: "__syncthreads();",
        explanation:
          "Все элементы tiles должны быть загружены до того, как любой поток начнет считать `acc`.",
      },
      {
        code: "acc += As[threadIdx.y][j] * Bs[j][threadIdx.x];",
        explanation:
          "Поток считает один элемент C, пробегая по строке A tile и столбцу B tile.",
      },
    ],
    takeaway:
      "Tiling ускоряет matmul потому, что переносит повторно используемые куски A/B из global memory в shared memory.",
  },

  "unified-memory": {
    title: "Managed pointer и prefetch",
    excerpt: `float* x = nullptr;
cudaMallocManaged(&x, n * sizeof(float));

for (int i = 0; i < n; ++i) x[i] = static_cast<float>(i);
cudaMemPrefetchAsync(x, n * sizeof(float), device);

kernel<<<grid, block>>>(x, n);
cudaDeviceSynchronize();
cudaFree(x);`,
    points: [
      {
        code: "cudaMallocManaged(&x, ...);",
        explanation:
          "Выделяется managed memory. Один pointer `x` можно использовать и в CPU-коде, и в GPU-kernel.",
      },
      {
        code: "for (...) x[i] = ...;",
        explanation:
          "CPU инициализирует данные напрямую через тот же pointer. В классической `cudaMalloc` модели так делать с device pointer нельзя.",
      },
      {
        code: "cudaMemPrefetchAsync(..., device);",
        explanation:
          "Runtime получает подсказку заранее перенести pages к GPU. Это уменьшает page faults во время kernel.",
      },
      {
        code: "kernel<<<grid, block>>>(x, n);",
        explanation:
          "Kernel получает тот же pointer. Если pages уже на GPU, доступ будет намного предсказуемее.",
      },
      {
        code: "cudaDeviceSynchronize();",
        explanation:
          "Перед CPU-доступом к результатам нужно дождаться завершения kernel, иначе CPU может читать данные до окончания записи GPU.",
      },
    ],
    takeaway:
      "Unified Memory упрощает ownership pointer-а, но performance все равно зависит от того, где физически находятся pages.",
  },

  "errors-debugging": {
    title: "Проверка launch error и execution error",
    excerpt: `kernel<<<grid, block>>>(args);
CUDA_CHECK(cudaGetLastError());       // launch configuration
CUDA_CHECK(cudaDeviceSynchronize());  // execution result`,
    points: [
      {
        code: "kernel<<<grid, block>>>(args);",
        explanation:
          "CPU ставит kernel в очередь. Сам launch обычно возвращается быстро и не означает, что kernel уже завершился.",
      },
      {
        code: "cudaGetLastError()",
        explanation:
          "Эта проверка ловит ошибки постановки запуска: неверная конфигурация, слишком много ресурсов, invalid function и похожие проблемы.",
      },
      {
        code: "cudaDeviceSynchronize()",
        explanation:
          "Синхронизация ждет выполнения kernel. Именно здесь часто всплывают ошибки вроде illegal memory access внутри kernel.",
      },
      {
        code: "CUDA_CHECK(...)",
        explanation:
          "Макрос не должен молча игнорировать ошибку. Обычно он печатает `cudaGetErrorString(err)`, файл, строку и останавливает программу или бросает exception.",
      },
    ],
    takeaway:
      "После kernel нужны две разные проверки: launch был корректно поставлен, а затем kernel действительно успешно выполнился.",
  },

  "graphs-libraries-next": {
    title: "Stream capture в CUDA Graph",
    excerpt: `cudaStreamBeginCapture(stream, cudaStreamCaptureModeGlobal);
cudaMemcpyAsync(d_x, h_x, bytes, cudaMemcpyHostToDevice, stream);
kernel<<<grid, block, 0, stream>>>(d_x, d_y, n);
cudaMemcpyAsync(h_y, d_y, bytes, cudaMemcpyDeviceToHost, stream);
cudaStreamEndCapture(stream, &graph);

cudaGraphInstantiate(&graphExec, graph, nullptr, nullptr, 0);
cudaGraphLaunch(graphExec, stream);`,
    points: [
      {
        code: "cudaStreamBeginCapture(...)",
        explanation:
          "CUDA начинает записывать операции stream в graph вместо того, чтобы рассматривать их как обычную одноразовую последовательность.",
      },
      {
        code: "cudaMemcpyAsync ... kernel ... cudaMemcpyAsync",
        explanation:
          "В graph попадает весь pipeline: копирование input, вычисление, копирование output. Зависимости сохраняются благодаря порядку в stream.",
      },
      {
        code: "cudaStreamEndCapture(stream, &graph);",
        explanation:
          "Capture завершается, и runtime возвращает объект graph, описывающий записанные операции и зависимости.",
      },
      {
        code: "cudaGraphInstantiate(&graphExec, graph, ...);",
        explanation:
          "Graph подготавливается к запуску. Это похоже на компиляцию плана выполнения.",
      },
      {
        code: "cudaGraphLaunch(graphExec, stream);",
        explanation:
          "Готовый graph можно запускать много раз с меньшим overhead, чем повторно ставить каждую операцию отдельно.",
      },
    ],
    takeaway:
      "CUDA Graph полезен, когда один и тот же pipeline повторяется много раз и overhead отдельных launches становится заметен.",
  },
};
