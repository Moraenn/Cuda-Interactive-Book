export type LessonNote = {
  summary: string[];
  terms: Array<{
    term: string;
    meaning: string;
  }>;
  flow: string[];
  pitfalls: string[];
  checkpoints: string[];
};

export const lessonNotes: Record<string, LessonNote> = {
  "start-map": {
    summary: [
      "CUDA стоит понимать как расширение обычной C++ программы, а не как отдельный язык. Ты по-прежнему пишешь host-код, управляющий памятью и запуском, но самые массовые вычисления выносишь в функции, которые исполняются на GPU.",
      "CPU и GPU хорошо справляются с разными видами работы. CPU силен в сложной логике, ветвлениях, системных вызовах и управлении программой. GPU силен там, где одну и ту же простую операцию нужно применить к огромному количеству независимых элементов.",
      "Kernel описывает работу одного потока. Главный сдвиг мышления в CUDA: ты не пишешь цикл `for i in 0..n` внутри одного CPU-потока, а описываешь, что должен сделать поток с индексом `i`. CUDA создает много таких потоков и распределяет их по GPU.",
      "Данные обычно живут в разных адресных пространствах: host memory на стороне CPU и device/global memory на стороне GPU. Поэтому классическая CUDA-программа явно выделяет device memory, копирует входные данные на GPU, запускает kernel, синхронизируется и копирует результат обратно.",
      "На macOS этот учебник выполняет симуляции. Это важно: симулятор помогает понять модель CUDA, но реальная производительность, ограничения регистров, occupancy, cache и драйверные ошибки проявляются только на машине с NVIDIA GPU и CUDA Toolkit.",
    ],
    terms: [
      {
        term: "Host",
        meaning: "CPU-часть программы: обычный C++ код, который выделяет память, вызывает CUDA Runtime API и запускает kernels.",
      },
      {
        term: "Device",
        meaning: "GPU-часть вычислений. Device исполняет kernels и хранит device memory.",
      },
      {
        term: "Kernel",
        meaning: "Функция с `__global__`, вызываемая с host и исполняемая множеством GPU-потоков.",
      },
      {
        term: "Launch",
        meaning: "Запуск kernel через синтаксис `kernel<<<grid, block>>>(...)`, где задается форма сетки потоков.",
      },
      {
        term: "Thread",
        meaning: "Одна логическая CUDA-нить выполнения. Обычно один thread обрабатывает один или несколько элементов данных.",
      },
    ],
    flow: [
      "Проверить, что CUDA device доступен, например через `cudaGetDeviceCount`.",
      "Подготовить input на CPU: массивы, размеры, параметры алгоритма.",
      "Выделить device memory через `cudaMalloc` или managed memory через `cudaMallocManaged`.",
      "Скопировать входные данные на GPU через `cudaMemcpy` или async-вариант в stream.",
      "Выбрать `blockDim` и вычислить `gridDim`, чтобы покрыть все элементы.",
      "Запустить kernel и сразу проверить launch error через `cudaGetLastError`.",
      "Синхронизироваться, если нужно получить результат или поймать execution error.",
      "Скопировать результат обратно и освободить CUDA resources.",
    ],
    pitfalls: [
      "Думать, что GPU сам видит обычный `std::vector` на CPU. В классической модели данные нужно явно перенести или использовать Unified Memory.",
      "Писать kernel как обычную CPU-функцию с большим циклом, вместо того чтобы распределить элементы по потокам.",
      "Забывать guard `if (i < n)`: последний block часто содержит лишние потоки.",
      "Измерять только kernel и забывать стоимость копирования данных между CPU и GPU.",
      "Сравнивать CUDA и CPU на маленьких массивах: overhead запуска и копирования может быть больше пользы от параллелизма.",
    ],
    checkpoints: [
      "Можешь ли ты объяснить, какие строки минимальной программы исполняются на CPU, а какие на GPU?",
      "Почему `add_one<<<grid, block>>>(...)` не вызывает функцию один раз в обычном C++ смысле?",
      "Что произойдет, если выделить память через `cudaMalloc`, но забыть `cudaFree`?",
      "Почему на macOS учебный runner не является заменой реального CUDA Toolkit?",
    ],
  },

  "kernel-indexing": {
    summary: [
      "Индексация потоков - фундамент CUDA. Большинство первых kernels сводятся к формуле глобального индекса и guard-проверке. Если ты уверенно читаешь `blockIdx.x * blockDim.x + threadIdx.x`, половина начальной CUDA-механики уже понятна.",
      "`threadIdx.x` показывает позицию потока внутри блока. `blockIdx.x` показывает позицию блока внутри grid. `blockDim.x` говорит, сколько потоков в одном блоке. Умножение `blockIdx.x * blockDim.x` пропускает все потоки предыдущих блоков.",
      "Grid/block не обязаны идеально совпадать с размером массива. Обычно выбирают удобный block size, например 128 или 256, а grid считают округлением вверх. Из-за этого последний block может выйти за конец массива, и guard обязателен.",
      "Формула для 1D массива легко обобщается. Для 2D задач, например изображений или матриц, считают `row` и `col` через `blockIdx.y/x`, `threadIdx.y/x`, затем переводят их в линейный адрес `row * width + col`.",
      "Выбор block size - не чисто математический вопрос. Он влияет на occupancy, coalescing, shared memory layout и количество warps. Но на старте лучше писать корректный kernel с понятной индексацией и только потом оптимизировать.",
    ],
    terms: [
      { term: "threadIdx", meaning: "Встроенная переменная CUDA с координатами потока внутри блока." },
      { term: "blockIdx", meaning: "Встроенная переменная CUDA с координатами блока внутри grid." },
      { term: "blockDim", meaning: "Размер блока в потоках по каждой оси." },
      { term: "gridDim", meaning: "Размер grid в блоках по каждой оси." },
      { term: "Guard", meaning: "Проверка границ, обычно `if (i < n)`, защищающая от out-of-bounds доступа." },
    ],
    flow: [
      "Выбери block size, который не превышает лимит устройства.",
      "Вычисли grid size как `(n + block - 1) / block`.",
      "Внутри kernel вычисли глобальный индекс потока.",
      "Проверь, что индекс попадает в диапазон данных.",
      "Выполни работу только для валидного индекса.",
      "Для 2D/3D задач повтори ту же идею по каждой координате.",
    ],
    pitfalls: [
      "Использовать `threadIdx.x` как глобальный индекс. Тогда каждый block будет повторно обрабатывать первые элементы.",
      "Считать `grid = n / block` без округления вверх, теряя хвост массива.",
      "Забывать, что `blockDim.x` может измениться между запусками, если он передается как параметр launch.",
      "Писать guard после первого чтения из массива. Guard должен стоять до любого потенциально опасного доступа.",
      "Использовать слишком большой block size и получить `cudaErrorLaunchOutOfResources`.",
    ],
    checkpoints: [
      "Для `n = 1000` и `block = 256` сколько будет блоков и лишних потоков?",
      "Почему `i = threadIdx.x` работает только для одного блока?",
      "Как получить `row` и `col` для 2D matrix kernel?",
      "Где должен стоять guard относительно чтения `x[i]`?",
    ],
  },

  "warp-simd": {
    summary: [
      "Warp - аппаратная группа потоков, которая исполняет инструкции вместе. В большинстве CUDA-архитектур warp содержит 32 lanes. Программист видит отдельные threads, но планировщик GPU работает с warps.",
      "CUDA называется SIMT: Single Instruction, Multiple Threads. Это похоже на SIMD, но каждый поток имеет собственные регистры, индекс и путь выполнения. Пока потоки warp идут одним путем, GPU использует lanes эффективно.",
      "Divergence возникает, когда lanes одного warp попадают в разные ветки `if/else`. GPU не может одновременно исполнять две разные инструкции для одного warp, поэтому он выполняет одну ветку с частью активных lanes, затем другую ветку.",
      "Divergence особенно дорогая в горячих циклах и тяжелых ветках. Если ветка короткая, цена может быть небольшой. Если одна ветка делает много memory access или дорогую математику, потери становятся заметными.",
      "Главная практическая мысль: соседние потоки желательно кормить похожими данными. Если данные можно предварительно сгруппировать так, чтобы один warp чаще шел одной веткой, kernel может стать быстрее.",
    ],
    terms: [
      { term: "Warp", meaning: "Группа из 32 потоков, планируемая и исполняемая GPU как единица." },
      { term: "Lane", meaning: "Позиция потока внутри warp, от 0 до 31." },
      { term: "SIMT", meaning: "Модель, где многие threads исполняют общий поток инструкций, но имеют собственное состояние." },
      { term: "Divergence", meaning: "Расхождение потоков одного warp по разным веткам управления." },
      { term: "Predication", meaning: "Исполнение инструкций под условной маской вместо явного branch." },
    ],
    flow: [
      "Потоки создаются блоками, но аппаратно разбиваются на warps.",
      "Warp выбирает следующую инструкцию для исполнения.",
      "Если все lanes активны на одной ветке, инструкция выполняется эффективно.",
      "Если lanes расходятся, GPU сохраняет маски активности для разных путей.",
      "Каждый путь выполняется последовательно, а неактивные lanes ждут.",
      "После слияния веток warp продолжает общий поток инструкций.",
    ],
    pitfalls: [
      "Считать, что divergence меняет правильность результата. Она обычно влияет на скорость, а не на корректность.",
      "Бояться любого `if`. Guard `if (i < n)` почти всегда нужен и обычно затрагивает только последний warp/block.",
      "Оптимизировать divergence без профилирования. Иногда branchless-выражение делает больше лишней работы, чем экономит.",
      "Смешивать warp divergence и race condition. Это разные проблемы.",
      "Предполагать, что разные blocks синхронизируются между собой. Warp-level поведение не дает grid-wide синхронизации.",
    ],
    checkpoints: [
      "Почему warp с 16 lanes в `if` и 16 lanes в `else` может работать почти в два прохода?",
      "Чем divergence отличается от обычного branch на CPU?",
      "Когда branchless-код может быть хуже обычного `if`?",
      "Почему guard на хвосте массива обычно приемлем?",
    ],
  },

  "memory-model": {
    summary: [
      "Производительность CUDA часто ограничена памятью. GPU может выполнять огромное количество операций, но если потоки читают данные медленно или хаотично, вычислительные блоки простаивают.",
      "Global memory большая и доступна всем потокам, но имеет высокую задержку. Хороший kernel организует доступ так, чтобы соседние lanes warp читали соседние адреса. Такой паттерн называется coalesced access.",
      "Shared memory - быстрая память внутри streaming multiprocessor, общая для потоков одного блока. Она полезна, когда данные можно загрузить один раз из global memory и переиспользовать много раз внутри блока.",
      "Registers - самая быстрая память, приватная для потока. Но регистров ограниченное количество. Если поток использует слишком много временных значений, компилятор может spill-ить их в local memory, что намного медленнее.",
      "Constant memory хороша для read-only значений, которые одинаковы для многих потоков. Если весь warp читает один constant address, hardware может сделать broadcast.",
    ],
    terms: [
      { term: "Global memory", meaning: "Большая device memory, доступная всем потокам и host-коду через копирование." },
      { term: "Shared memory", meaning: "Быстрая on-chip memory, общая для потоков одного блока." },
      { term: "Register", meaning: "Приватное хранилище потока с минимальной задержкой." },
      { term: "Local memory", meaning: "Память для данных потока, которые не поместились в registers; физически обычно находится в global memory." },
      { term: "Coalescing", meaning: "Объединение соседних memory accesses warp в эффективные транзакции." },
    ],
    flow: [
      "Определи, какие данные каждый поток читает один раз, а какие переиспользует.",
      "Для линейных массивов добейся, чтобы lane `k` читал элемент `base + k`.",
      "Если block много раз использует соседний tile, загрузи tile в shared memory.",
      "Поставь `__syncthreads`, если потоки должны увидеть shared memory записи друг друга.",
      "Держи часто используемые временные значения в простых локальных переменных.",
      "Для общих read-only коэффициентов рассмотри `__constant__` memory.",
    ],
    pitfalls: [
      "Использовать shared memory как магическое ускорение. Если данные не переиспользуются, shared memory только добавит работу.",
      "Делать scattered global reads там, где можно переставить layout данных.",
      "Забывать `__syncthreads` после загрузки shared tile.",
      "Хранить большие per-thread массивы и получать register spill в local memory.",
      "Копировать данные между CPU/GPU мелкими кусочками вместо крупных contiguous buffers.",
    ],
    checkpoints: [
      "Почему соседние потоки должны читать соседние адреса?",
      "Когда shared memory не даст ускорения?",
      "Что означает register spill?",
      "Почему constant memory хороша для одинаковых коэффициентов фильтра?",
    ],
  },

  "host-device-memory": {
    summary: [
      "Управление host/device memory - первая практическая дисциплина CUDA. Kernel не может корректно обработать данные, если они не находятся в памяти, доступной GPU, или если копирование выполнено в неправильном направлении.",
      "`cudaMalloc` выделяет память на device. Это не обычный `malloc`: указатель указывает на память GPU, и CPU не должен напрямую разыменовывать его как обычный host pointer.",
      "`cudaMemcpy` требует правильного направления. `cudaMemcpyHostToDevice` загружает входные данные на GPU, а `cudaMemcpyDeviceToHost` возвращает результат. Ошибка направления часто дает неправильную работу или runtime error.",
      "Pinned host memory фиксируется в RAM и не может быть перемещена OS во время DMA transfer. Это делает host-device копирование быстрее и позволяет настоящую асинхронность с `cudaMemcpyAsync`.",
      "Практический performance принцип: уменьшай количество transfers и укрупняй их. Если после каждого маленького шага копировать данные обратно на CPU, GPU почти наверняка проиграет из-за overhead.",
    ],
    terms: [
      { term: "Device pointer", meaning: "Указатель на память GPU, полученный через CUDA allocation API." },
      { term: "Host pointer", meaning: "Обычный CPU pointer или память контейнера вроде `std::vector`." },
      { term: "Pinned memory", meaning: "Page-locked host memory, удобная для быстрых и async transfers." },
      { term: "Pageable memory", meaning: "Обычная host memory, которую OS может перемещать или выгружать." },
      { term: "Memcpy kind", meaning: "Enum, задающий направление копирования: H2D, D2H, D2D и другие." },
    ],
    flow: [
      "Посчитай размер буфера в байтах: `n * sizeof(T)`.",
      "Выдели device buffer через `cudaMalloc`.",
      "Скопируй input с host на device.",
      "Запусти kernel с device pointers.",
      "Синхронизируйся или дождись stream, если результат нужен на CPU.",
      "Скопируй output с device на host.",
      "Освободи device memory через `cudaFree`.",
    ],
    pitfalls: [
      "Передать `std::vector.data()` прямо в kernel как device pointer.",
      "Перепутать `cudaMemcpyHostToDevice` и `cudaMemcpyDeviceToHost`.",
      "Освободить device memory до завершения stream, который ее использует.",
      "Использовать pinned memory для огромной доли RAM и ухудшить работу системы.",
      "Не проверять результат `cudaMalloc`: при нехватке памяти следующий kernel будет работать с invalid pointer.",
    ],
    checkpoints: [
      "Почему CPU не должен читать device pointer напрямую?",
      "Какие две копии нужны для простого input -> kernel -> output pipeline?",
      "Когда pinned memory оправдана?",
      "Что будет, если забыть `cudaFree` в долгоживущем приложении?",
    ],
  },

  "shared-bank-conflicts": {
    summary: [
      "Shared memory быстрая, но не бесконечно параллельная. Она разделена на banks. Если lanes warp обращаются к разным адресам, которые попадают в один bank, hardware вынужден сериализовать часть accesses.",
      "Bank conflict часто проявляется в transpose и tiled algorithms. Например, запись в shared может быть coalesced, а чтение транспонированного tile внезапно идет с stride, кратным 32, и многие lanes попадают в один bank.",
      "Padding - простой прием: добавить лишний столбец к shared tile, например `tile[32][33]`. Это меняет stride между строками и разносит lanes по разным banks.",
      "`__syncthreads` решает другую проблему: видимость записей между потоками блока. Он не исправляет bank conflicts, но без него потоки могут прочитать shared tile до того, как соседи его заполнили.",
      "Bank conflicts нужно оптимизировать в контексте конкретного kernel. Если shared memory access не является bottleneck, padding может не дать заметной пользы.",
    ],
    terms: [
      { term: "Bank", meaning: "Один из независимых каналов доступа внутри shared memory." },
      { term: "Bank conflict", meaning: "Ситуация, когда несколько lanes одного warp требуют разные адреса одного bank." },
      { term: "Broadcast", meaning: "Особый случай, когда lanes читают один адрес; hardware может обслужить это эффективно." },
      { term: "Padding", meaning: "Добавление лишних элементов в layout, чтобы изменить stride и убрать конфликты." },
      { term: "Transpose tile", meaning: "Блок матрицы, который читается или пишется с перестановкой строк и столбцов." },
    ],
    flow: [
      "Определи формулу адреса shared memory для каждого lane.",
      "Посмотри на stride между адресами соседних lanes.",
      "Вычисли mapping address -> bank, обычно через modulo 32 в учебной модели.",
      "Если многие lanes попадают в один bank, попробуй изменить layout.",
      "Добавь padding к размерности, которая создает конфликтный stride.",
      "Проверь, что синхронизация стоит между фазами fill и read shared tile.",
    ],
    pitfalls: [
      "Путать bank conflicts с global memory coalescing. Это разные уровни памяти.",
      "Думать, что `__syncthreads` ускоряет shared memory. Он синхронизирует, но сам имеет overhead.",
      "Добавлять padding к неправильной оси tile.",
      "Забывать пересчитать shared memory usage после padding.",
      "Игнорировать тип данных: bank mapping зависит от размера элемента и конфигурации.",
    ],
    checkpoints: [
      "Почему `tile[32][32]` может конфликтовать при transpose?",
      "Как `tile[32][33]` меняет stride?",
      "Что именно гарантирует `__syncthreads`?",
      "Чем shared bank conflict отличается от race condition?",
    ],
  },

  reductions: {
    summary: [
      "Reduction - один из базовых параллельных паттернов. Он превращает много значений в одно: сумму, максимум, минимум, логическое И/ИЛИ, количество элементов по условию.",
      "На CPU reduction часто выглядит как простой цикл. На GPU нужно организовать дерево операций, потому что тысячи потоков не могут одновременно безопасно записать один accumulator обычным `+=`.",
      "Типичная схема: каждый block считает частичный результат в shared memory, один поток блока записывает partial result в global memory, затем второй kernel уменьшает массив partial results.",
      "Внутри block-level reduction важно синхронизировать потоки после каждого шага, где одни lanes записывают значения, а другие читают их на следующем stride.",
      "Оптимизированные reductions используют несколько элементов на поток, warp shuffle primitives и избегают лишних `__syncthreads` на последнем warp. Но учебная shared-memory версия лучше показывает идею.",
    ],
    terms: [
      { term: "Reduction", meaning: "Сворачивание массива в одно значение через ассоциативную операцию." },
      { term: "Partial result", meaning: "Промежуточный результат одного block или chunk данных." },
      { term: "Associative operation", meaning: "Операция, где можно менять группировку: сумма, максимум, минимум." },
      { term: "Tree reduction", meaning: "Схема попарного объединения значений с уменьшением активных элементов вдвое." },
      { term: "Warp shuffle", meaning: "Инструкции обмена значениями между lanes warp без shared memory." },
    ],
    flow: [
      "Каждый поток загружает один или несколько элементов input.",
      "Потоки кладут локальные значения в shared memory.",
      "После синхронизации начинается цикл по stride: половина потоков добавляет значения второй половины.",
      "После каждого шага нужна синхронизация, пока участвует больше одного warp.",
      "Поток `tid == 0` записывает результат блока в массив partial results.",
      "Если partial results больше одного, запускается следующий reduction pass.",
    ],
    pitfalls: [
      "Использовать обычный global accumulator без atomic или reduction.",
      "Забывать обработать `n`, не кратное block size.",
      "Считать, что floating-point сумма будет бит-в-бит такой же, как на CPU. Порядок сложения меняется.",
      "Синхронизировать потоки условно так, что не все threads блока доходят до `__syncthreads`.",
      "Писать grid-wide reduction в одном kernel без cooperative groups или других специальных механизмов.",
    ],
    checkpoints: [
      "Почему сумма float на GPU может немного отличаться от CPU?",
      "Зачем нужен массив partial results?",
      "Почему `__syncthreads` внутри divergent branch опасен?",
      "Какие операции подходят для reduction, а какие нет?",
    ],
  },

  "atomics-races": {
    summary: [
      "Race condition появляется, когда несколько потоков одновременно читают и пишут один адрес без координации. На GPU это особенно легко получить, потому что потоков очень много.",
      "`counter++` не является одной операцией. Это read, add, write. Если два потока прочитали старое значение одновременно, оба могут записать одинаковый результат, потеряв один increment.",
      "Atomic operations делают read-modify-write неделимым для конкретного адреса. `atomicAdd(&counter, 1)` гарантирует, что каждый increment будет учтен.",
      "Корректность atomics не означает высокую скорость. Если тысячи потоков спорят за один адрес, они фактически выстраиваются в очередь. Поэтому histogram часто считают сначала локально в shared memory, а затем сливают partial bins.",
      "Atomics полезны для counters, histograms, sparse updates и work queues. Но если задачу можно переформулировать как reduction или prefix sum, это часто быстрее.",
    ],
    terms: [
      { term: "Race condition", meaning: "Ошибка, зависящая от непредсказуемого порядка доступа потоков к общим данным." },
      { term: "Atomic operation", meaning: "Операция, которая выполняется неделимо относительно других atomic операций на тот же адрес." },
      { term: "Contention", meaning: "Ситуация, когда много потоков конкурируют за один и тот же адрес или ресурс." },
      { term: "Histogram", meaning: "Подсчет количества элементов, попадающих в каждую корзину." },
      { term: "Shared bins", meaning: "Локальные корзины histogram внутри block, уменьшающие global atomic contention." },
    ],
    flow: [
      "Определи, могут ли два потока записать один и тот же адрес.",
      "Если пишут независимые адреса, atomic не нужен.",
      "Если обновляют общий счетчик, используй atomic или измени алгоритм.",
      "Для histogram сначала обнули bins.",
      "Простой вариант: каждый поток делает `atomicAdd` в global bin.",
      "Быстрый вариант: block считает shared bins, затем сливает их в global bins.",
    ],
    pitfalls: [
      "Думать, что `__syncthreads` защищает global counter между блоками. Он синхронизирует только threads одного block.",
      "Использовать atomic там, где каждый поток пишет уникальный `out[i]`.",
      "Забывать обнулить counters перед запуском kernel.",
      "Считать atomics бесплатными на новых GPU.",
      "Смешивать atomic correctness и deterministic ordering: atomic сохраняет обновления, но порядок может оставаться недетерминированным.",
    ],
    checkpoints: [
      "Почему `counter++` теряет updates?",
      "Когда global atomics приемлемы?",
      "Как shared-memory histogram уменьшает contention?",
      "Почему `__syncthreads` не синхронизирует разные blocks?",
    ],
  },

  "streams-events": {
    summary: [
      "CUDA operations обычно асинхронны относительно CPU. Host thread ставит работу в очередь и может продолжать выполнение. Stream определяет порядок операций в этой очереди.",
      "Внутри одного stream операции выполняются последовательно: copy, затем kernel, затем copy back. Между разными streams независимые операции могут перекрываться, если устройство и память это поддерживают.",
      "`cudaMemcpyAsync` не гарантирует полезный overlap сам по себе. Для host-device transfers обычно нужна pinned host memory, иначе runtime может синхронно staging-ить данные.",
      "Events - markers на timeline stream. Их используют для измерения времени GPU-участков и для зависимостей между streams без полной `cudaDeviceSynchronize`.",
      "Главная идея overlap: разбить большой массив на chunks. Пока stream 0 считает chunk A, stream 1 может копировать chunk B, а stream 2 возвращать chunk C.",
    ],
    terms: [
      { term: "Stream", meaning: "Очередь CUDA operations с сохранением порядка внутри нее." },
      { term: "Default stream", meaning: "Специальный stream по умолчанию; legacy behavior может неявно синхронизироваться с другими streams." },
      { term: "Overlap", meaning: "Параллельное выполнение копирования и вычисления или нескольких независимых kernels." },
      { term: "Event", meaning: "Marker, записываемый в stream для timing или synchronization." },
      { term: "Pinned memory", meaning: "Host memory, нужная для надежного async transfer между CPU и GPU." },
    ],
    flow: [
      "Выдели pinned host buffers и device buffers для chunks.",
      "Создай несколько non-blocking streams.",
      "Для каждого chunk поставь в свой stream H2D copy.",
      "Следом в тот же stream поставь kernel для offset chunk.",
      "После kernel поставь D2H copy результата.",
      "Синхронизируй streams или жди events перед использованием результата на CPU.",
      "Освободи streams и память после завершения работы.",
    ],
    pitfalls: [
      "Использовать `cudaMemcpy` вместо `cudaMemcpyAsync` и ожидать overlap.",
      "Использовать pageable host memory и удивляться отсутствию настоящей асинхронности.",
      "Случайно запускать часть работы в legacy default stream и ломать overlap неявной синхронизацией.",
      "Освободить или перезаписать host buffer до завершения async copy.",
      "Измерять время CPU timer без учета асинхронности GPU.",
    ],
    checkpoints: [
      "Что гарантирует порядок внутри одного stream?",
      "Почему pinned memory важна для `cudaMemcpyAsync`?",
      "Чем `cudaStreamSynchronize` лучше полной `cudaDeviceSynchronize` в pipeline?",
      "Как event помогает связать два streams?",
    ],
  },

  "occupancy-performance": {
    summary: [
      "Occupancy показывает, сколько warps может одновременно находиться на SM относительно аппаратного максимума. Высокий occupancy помогает скрывать latency: пока один warp ждет память, другой warp исполняется.",
      "Resident blocks на SM ограничены несколькими ресурсами: threads per block, registers per thread, shared memory per block и max blocks per SM. Самый жесткий из этих лимитов определяет фактический occupancy.",
      "Registers - частая причина падения occupancy. Если kernel использует много регистров на поток, на SM помещается меньше потоков. Но искусственно уменьшать registers тоже опасно: можно получить spill в local memory.",
      "Shared memory per block похожа на бюджет. Чем больше tile ты кладешь в shared, тем меньше blocks одновременно помещается на SM.",
      "Occupancy - не финальная метрика производительности. Kernel с 50% occupancy и хорошим data reuse может быть быстрее kernel со 100% occupancy и плохой памятью.",
    ],
    terms: [
      { term: "SM", meaning: "Streaming Multiprocessor, основной вычислительный блок NVIDIA GPU." },
      { term: "Occupancy", meaning: "Доля активных resident warps относительно максимума на SM." },
      { term: "Resident block", meaning: "Block, который загружен на SM и ожидает/исполняется." },
      { term: "Register pressure", meaning: "Потребление регистров kernel-ом, ограничивающее число resident warps." },
      { term: "Latency hiding", meaning: "Сокрытие задержек за счет переключения между готовыми warps." },
    ],
    flow: [
      "Выбери начальный block size, обычно 128 или 256.",
      "Оцени registers per thread из compiler output или profiler.",
      "Оцени shared memory per block, включая dynamic shared memory.",
      "Посчитай, сколько blocks помещается по каждому ресурсу.",
      "Минимум этих значений дает resident blocks per SM.",
      "Переведи resident blocks в active warps и occupancy.",
      "Проверь реальную скорость benchmark-ом, а не только occupancy calculator.",
    ],
    pitfalls: [
      "Гнаться за 100% occupancy любой ценой.",
      "Увеличивать block size, не учитывая registers и shared memory.",
      "Игнорировать memory coalescing и cache locality.",
      "Сравнивать occupancy разных kernels без учета выполняемой работы.",
      "Делать выводы по одному запуску без прогрева и повторений.",
    ],
    checkpoints: [
      "Какие ресурсы ограничивают resident blocks per SM?",
      "Почему больше occupancy не всегда быстрее?",
      "Что такое register spill и почему он опасен?",
      "Как shared memory tile влияет на occupancy?",
    ],
  },

  "matmul-tiling": {
    summary: [
      "Matrix multiply показывает главный принцип оптимизации CUDA: нужно уменьшать число дорогих global memory reads за счет переиспользования данных.",
      "Наивный GEMM читает элементы A и B из global memory много раз. Каждый элемент A используется для нескольких элементов C в строке, каждый элемент B - для нескольких элементов C в столбце.",
      "Tiling разбивает матрицы на квадратные блоки. Потоки одного block совместно загружают tile A и tile B в shared memory, синхронизируются, делают несколько multiply-add операций и переходят к следующему tile.",
      "Размер tile - компромисс. Большой tile повышает reuse, но потребляет больше shared memory и registers. Маленький tile проще размещается на SM, но дает меньше reuse.",
      "Production GEMM обычно стоит брать из cuBLAS. Свой matmul полезен как учебный пример и когда операция нестандартная, например fused transform + multiply + custom layout.",
    ],
    terms: [
      { term: "GEMM", meaning: "General Matrix Multiply, операция C = A * B." },
      { term: "Tile", meaning: "Подматрица фиксированного размера, которую block обрабатывает совместно." },
      { term: "FMA", meaning: "Fused multiply-add, операция `acc += a * b`." },
      { term: "Reuse", meaning: "Повторное использование загруженных данных без нового чтения из global memory." },
      { term: "Boundary guard", meaning: "Проверка границ для матриц, размер которых не кратен tile size." },
    ],
    flow: [
      "Назначь block на tile результата C.",
      "Каждый поток соответствует одному или нескольким элементам внутри tile C.",
      "Для каждого `k`-tile загрузи кусок A и B в shared memory.",
      "Поставь `__syncthreads`, чтобы весь tile был готов.",
      "Каждый поток пробегает по shared tile и накапливает `acc`.",
      "Снова синхронизируйся перед перезаписью shared memory следующим tile.",
      "После всех фаз запиши `acc` в C, если `row` и `col` внутри границ.",
    ],
    pitfalls: [
      "Не обрабатывать `N`, не кратное `TILE`.",
      "Забывать guard при загрузке A/B или финальной записи C.",
      "Использовать tile size, который слишком много потребляет shared memory.",
      "Получить bank conflicts при некоторых shared memory layouts.",
      "Сравнивать учебный kernel с cuBLAS и ожидать равной скорости.",
    ],
    checkpoints: [
      "Почему tiling уменьшает global reads?",
      "Зачем нужны две `__syncthreads` в цикле по tiles?",
      "Что делать с элементами за границей матрицы?",
      "Почему cuBLAS обычно лучше собственного GEMM?",
    ],
  },

  "unified-memory": {
    summary: [
      "Unified Memory упрощает программирование: один pointer можно использовать на CPU и GPU. Но физически данные все равно находятся в памяти конкретного процессора или мигрируют страницами.",
      "`cudaMallocManaged` полезен для прототипов, графовых структур, деревьев и кода, где явные copies сильно усложняют ownership данных.",
      "Цена Unified Memory проявляется как page faults и migration. Если GPU впервые обращается к страницам, которые находятся у CPU, runtime переносит их. Это может произойти прямо во время kernel и сильно замедлить его.",
      "`cudaMemPrefetchAsync` переносит pages заранее. `cudaMemAdvise` сообщает runtime, где данные предпочтительно держать и кто будет их читать.",
      "Для плотных массивов с понятным lifecycle явные `cudaMalloc` + `cudaMemcpy` часто дают более предсказуемую производительность. Unified Memory стоит выбирать осознанно.",
    ],
    terms: [
      { term: "Managed memory", meaning: "Память, доступная CPU и GPU через один virtual pointer." },
      { term: "Page migration", meaning: "Перенос страниц памяти между CPU и GPU по мере доступа." },
      { term: "Page fault", meaning: "Событие, когда processor обращается к странице, находящейся не там, где нужно." },
      { term: "Prefetch", meaning: "Заранее перенести pages к CPU или GPU до фактического доступа." },
      { term: "Memory advice", meaning: "Подсказки runtime о read-mostly, preferred location и accessed-by паттернах." },
    ],
    flow: [
      "Выдели managed memory через `cudaMallocManaged`.",
      "Инициализируй данные на CPU или GPU.",
      "Если далее работает GPU, сделай prefetch на device.",
      "Запусти kernel.",
      "Синхронизируйся перед чтением результата на CPU.",
      "Если CPU будет читать много данных, prefetch обратно на `cudaCpuDeviceId`.",
      "Освободи managed allocation через `cudaFree`.",
    ],
    pitfalls: [
      "Думать, что Unified Memory равна бесплатной общей RAM без миграций.",
      "Чередовать CPU и GPU записи к одним pages и получать ping-pong migration.",
      "Забывать `cudaDeviceSynchronize` перед CPU чтением результата kernel.",
      "Использовать managed memory в performance-critical dense pipeline без измерений.",
      "Не проверять поддержку managed memory на device attributes.",
    ],
    checkpoints: [
      "Чем managed pointer отличается от обычного device pointer?",
      "Почему prefetch может ускорить первый kernel?",
      "Когда Unified Memory лучше явных copies?",
      "Что такое ping-pong migration?",
    ],
  },

  "errors-debugging": {
    summary: [
      "CUDA errors требуют дисциплины, потому что kernel launch асинхронен. Host может успешно поставить kernel в очередь, а сама ошибка выполнения появится только позже.",
      "Есть два разных класса проблем. Launch errors связаны с конфигурацией запуска: слишком много потоков, слишком много shared memory, неверный function pointer. Execution errors происходят во время выполнения kernel: illegal address, misaligned access, assert.",
      "`cudaGetLastError` после launch ловит ошибки запуска. `cudaDeviceSynchronize` или stream synchronization нужна, чтобы поймать ошибки выполнения до того, как программа пойдет дальше.",
      "Хороший CUDA-код использует CHECK macro для каждого runtime API вызова. В debug-режиме полезно синхронизироваться чаще, в production - не ломать pipeline лишними global sync.",
      "Для реальной отладки используй `compute-sanitizer`, маленькие test cases и проверку результатов на CPU. Большой kernel проще чинить, если сначала сделать минимальную версию с одним block и маленьким массивом.",
    ],
    terms: [
      { term: "Launch error", meaning: "Ошибка, возникающая при постановке kernel в очередь." },
      { term: "Execution error", meaning: "Ошибка, возникающая внутри выполняющегося kernel." },
      { term: "Last error", meaning: "Состояние CUDA Runtime API для текущего host thread." },
      { term: "Synchronize", meaning: "Ожидание завершения queued GPU work и получение возможных async errors." },
      { term: "compute-sanitizer", meaning: "Инструмент NVIDIA для поиска memory errors, races и других проблем CUDA-кода." },
    ],
    flow: [
      "Оборачивай каждый runtime call в `CUDA_CHECK`.",
      "После kernel launch вызывай `cudaGetLastError`.",
      "В debug-сценарии вызывай `cudaDeviceSynchronize` рядом с подозрительным kernel.",
      "Если ошибка memory access, уменьши input до минимального воспроизводимого размера.",
      "Проверь все индексы и guards до чтения/записи.",
      "Сравни результат с CPU reference.",
      "Запусти `compute-sanitizer` в реальной CUDA-среде.",
    ],
    pitfalls: [
      "Проверять только `cudaGetLastError` и не синхронизироваться для execution errors.",
      "Ставить `cudaDeviceSynchronize` после каждого kernel в production и уничтожать overlap.",
      "Игнорировать ошибку одного CUDA-вызова и продолжать с invalid state.",
      "Отлаживать сразу на огромном массиве и сложном grid.",
      "Не различать ошибку окружения, ошибку запуска и ошибку kernel logic.",
    ],
    checkpoints: [
      "Почему illegal memory access может проявиться не сразу?",
      "Чем `cudaGetLastError` отличается от `cudaPeekAtLastError`?",
      "Где в debug-коде поставить синхронизацию?",
      "Почему CPU reference важен для CUDA algorithms?",
    ],
  },

  "graphs-libraries-next": {
    summary: [
      "CUDA Graphs решают проблему overhead повторяемых запусков. Если приложение много раз выполняет одну и ту же последовательность copies, kernels и library calls, runtime может один раз записать граф и потом запускать готовый executable graph.",
      "Graph особенно полезен для маленьких kernels и latency-sensitive pipelines, где overhead каждого launch заметен. Для одного большого kernel польза может быть небольшой.",
      "Граф можно строить вручную через nodes или получить через stream capture. Stream capture удобен: ты пишешь обычную последовательность async operations, а CUDA записывает ее как graph.",
      "Библиотеки NVIDIA закрывают огромный пласт задач. cuBLAS для линейной алгебры, cuFFT для FFT, cuDNN/TensorRT для deep learning, cuSPARSE для sparse algebra. Начинать с библиотеки часто практичнее, чем писать свой kernel.",
      "Свой kernel нужен, когда операция специфична, layout данных нестандартный, нужно fuse-ить несколько этапов или библиотечный вызов создает лишние copies/перестановки.",
    ],
    terms: [
      { term: "CUDA Graph", meaning: "Граф операций CUDA с зависимостями между copies, kernels и другими nodes." },
      { term: "Stream capture", meaning: "Запись операций stream в graph вместо немедленного обычного запуска." },
      { term: "Graph instantiate", meaning: "Подготовка graph к повторяемому запуску как executable graph." },
      { term: "Library kernel", meaning: "Оптимизированный kernel внутри NVIDIA-библиотеки." },
      { term: "Fusion", meaning: "Объединение нескольких операций в один kernel, чтобы уменьшить memory traffic и launch overhead." },
    ],
    flow: [
      "Найди повторяемый pipeline.",
      "Убедись, что последовательность операций и зависимости стабильны.",
      "Начни stream capture.",
      "Поставь copies, kernels и library calls в stream.",
      "Заверши capture и получи graph.",
      "Instantiate graph в executable object.",
      "Запускай executable graph много раз, обновляя параметры, если это поддерживается.",
    ],
    pitfalls: [
      "Использовать Graph для одного-двух тяжелых запусков и не получить заметной пользы.",
      "Выполнять запрещенные операции во время stream capture.",
      "Забывать, что graph фиксирует зависимости и часть параметров.",
      "Писать свой GEMM вместо cuBLAS без серьезной причины.",
      "Не измерять overhead launches отдельно от времени самих kernels.",
    ],
    checkpoints: [
      "Когда CUDA Graph уменьшает overhead?",
      "Чем stream capture удобнее ручного graph construction?",
      "Какие задачи лучше сначала решать библиотекой?",
      "Когда custom kernel оправдан даже при наличии библиотеки?",
    ],
  },
};
