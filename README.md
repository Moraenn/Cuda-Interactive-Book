# CUDA Interactive Book

Интерактивный учебник по CUDA-программированию, который можно запускать на macOS без NVIDIA GPU. Приложение объясняет ключевые идеи CUDA через подробные конспекты, разбор кода, интерактивные симуляции, визуальные схемы, покадровые анимации, справочник API и каталог CUDA-констант.

## Что внутри

- 14 учебных глав: от базовой модели host/device до CUDA Graphs и библиотек.
- Подробные конспекты с вкладками: объяснение, код, алгоритм, типичные ошибки и практика.
- Встроенный CUDA sandbox: учебный код можно редактировать и запускать прямо в браузере как симуляцию.
- Интерактивные лаборатории для grid/block/thread indexing, warp divergence, памяти, bank conflicts, reductions, atomics, streams, occupancy, tiling, Unified Memory и отладки.
- Покадровые анимации, которые показывают этапы вычисления без случайных декоративных эффектов.
- Локальные изображения для каждой главы с подписями, лицензиями и ссылками на источники.
- Поиск по главам, конспектам, API, константам, коду, заданиям и визуальным материалам.
- Справочник CUDA Runtime API и каталог важных констант.
- Темная тема и светлая карамельная тема.
- Анимируемый сайдбар, который можно скрывать и открывать.

## Важное уточнение

На macOS приложение не компилирует настоящие `.cu` файлы через CUDA Toolkit. Вместо этого оно запускает учебные симуляции CUDA-поведения в браузере. Это сделано намеренно: современные macOS-машины обычно не имеют поддерживаемой NVIDIA CUDA-среды.

Симулятор помогает понять модель выполнения, индексацию, копирование памяти, race conditions, streams и другие концепты. Для запуска настоящих CUDA-программ понадобится Linux или Windows с NVIDIA GPU, драйвером и CUDA Toolkit.

## Быстрый старт

Требования:

- Node.js 18 или новее
- npm

Установка и запуск:

```bash
npm install
npm run dev
```

После запуска открой:

```text
http://127.0.0.1:5173/
```

Сборка production-версии:

```bash
npm run build
```

Локальный preview production-сборки:

```bash
npm run preview
```

## Сценарий обучения

Рекомендуемый порядок прохождения:

1. Прочитать краткое объяснение темы.
2. Разобрать блок “Визуальная опора”.
3. Пройти покадровую анимацию и связать каждый кадр с кодом.
4. Открыть “Подробный конспект” и пройти вкладки “Объяснение”, “Код”, “Алгоритм”, “Ошибки”, “Практика”.
5. Поиграть с интерактивной лабораторией.
6. Изменить код во встроенном sandbox и запустить симуляцию.
7. Сделать самостоятельное задание в конце главы.

## Покрываемые темы

- CUDA host/device model
- Kernel launch configuration
- `gridDim`, `blockDim`, `blockIdx`, `threadIdx`
- Warp и SIMT-модель
- Branch divergence
- Global, shared, local и constant memory
- `cudaMalloc`, `cudaMemcpy`, `cudaFree`
- Pinned memory и async copies
- Shared memory bank conflicts
- Reductions
- Race conditions и atomics
- Streams, events и overlap
- Occupancy, registers и shared memory pressure
- Matrix multiplication tiling
- Unified Memory и page migration
- CUDA error handling и synchronization
- CUDA Graphs и дальнейший маршрут обучения

## Справочные разделы

В приложении есть два отдельных справочника:

- API: основные CUDA Runtime calls с сигнатурами, назначением, примерами и заметками.
- Константы: направления копирования, error codes, stream/event flags, device attributes, memory advice и другие важные значения.

Оба справочника доступны через левый сайдбар и участвуют в общем поиске.

## Структура проекта

```text
src/
  App.tsx                     Основная компоновка приложения, навигация, темы
  styles.css                  Темная и светлая темы, layout, анимации
  components/
    CodeRunner.tsx            Браузерный CUDA sandbox-симулятор
    Labs.tsx                  Интерактивные лаборатории
    VisualExplainer.tsx       Покадровые визуальные объяснения
  data/
    curriculum.ts             Главы, API, константы, упражнения
    lessonNotes.ts            Подробные конспекты
    teachingScaffolds.ts      Педагогическая структура объяснений
    codeWalkthroughs.ts       Выжимки кода и пояснения
    visuals.ts                Сценарии анимаций
    lessonImages.ts           Метаданные картинок и источников
public/
  lesson-images/              Локальные изображения для глав
```

## Команды

```bash
npm run dev
```

Запускает Vite dev server на `127.0.0.1`.

```bash
npm run build
```

Проверяет TypeScript и собирает production bundle.

```bash
npm run preview
```

Запускает локальный preview production-сборки.

## Проверка качества

Перед публикацией проект проверялся командами:

```bash
npm run build
npm audit --audit-level=moderate --offline
```

Также использовались Playwright smoke-проверки для:

- переключения темы;
- открытия и закрытия сайдбара;
- поиска;
- вкладок конспекта;
- загрузки изображений во всех 14 главах.

## Источники изображений

Изображения загружены локально в `public/lesson-images`. Для каждого изображения в `src/data/lessonImages.ts` указаны автор, лицензия и ссылка на страницу источника.

Основные источники:

- Wikimedia Commons: CPU/GPU, SIMD, memory hierarchy, matrix multiplication, virtual memory, DAG и другие иллюстрации.
- Лицензии отличаются по файлам: CC BY, CC BY-SA, CC0 и Public Domain.

При переиспользовании материалов проверяй конкретную лицензию в `src/data/lessonImages.ts` и на странице источника.

## Технологии

- React
- TypeScript
- Vite
- lucide-react
- Playwright для smoke-проверок

## Ограничения

- Sandbox не является полноценным CUDA compiler/runtime.
- Реальная производительность GPU не измеряется, а моделируется.
- Примеры предназначены для обучения модели CUDA, а не для benchmark-выводов.

## Цель проекта

Сделать CUDA более понятной через практику: читатель должен не просто прочитать определения, а увидеть, как поток получает индекс, почему warp divergence стоит времени, зачем нужна shared memory, где появляются race conditions и как устроен типичный путь от CPU-кода к GPU-kernel.
