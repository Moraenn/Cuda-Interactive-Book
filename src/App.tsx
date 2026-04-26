import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Braces,
  ChevronLeft,
  ChevronRight,
  Code2,
  Database,
  ExternalLink,
  FileSearch,
  GraduationCap,
  Hash,
  Layers,
  ListTree,
  Menu,
  Moon,
  Search,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { CodeRunner } from "./components/CodeRunner";
import { LabRenderer } from "./components/Labs";
import { VisualExplainer } from "./components/VisualExplainer";
import { codeWalkthroughs, type CodeWalkthrough } from "./data/codeWalkthroughs";
import { apiDocs, constants, lessons, sources, type ApiDoc, type CudaConstant, type Lesson } from "./data/curriculum";
import { lessonImages, type LessonImage } from "./data/lessonImages";
import { lessonNotes, type LessonNote } from "./data/lessonNotes";
import { teachingScaffolds, type TeachingScaffold } from "./data/teachingScaffolds";
import { lessonVisuals } from "./data/visuals";

type Tab = "learn" | "api" | "constants";
type Theme = "dark" | "light";

const getInitialTheme = (): Theme => {
  if (typeof window === "undefined") return "dark";
  return window.localStorage.getItem("cuda-explorer-theme") === "light" ? "light" : "dark";
};

const normalize = (value: string) => value.toLowerCase().replace(/ё/g, "е").replace(/[_-]+/g, " ");

const matches = (query: string, parts: string[]) => {
  const normalizedQuery = normalize(query.trim());
  if (!normalizedQuery) return true;
  return parts.some((part) => normalize(part).includes(normalizedQuery));
};

const groupBy = <T,>(items: T[], getKey: (item: T) => string) =>
  items.reduce<Record<string, T[]>>((acc, item) => {
    const key = getKey(item);
    acc[key] = acc[key] ?? [];
    acc[key].push(item);
    return acc;
  }, {});

export function App() {
  const [tab, setTab] = useState<Tab>("learn");
  const [query, setQuery] = useState("");
  const [activeLessonId, setActiveLessonId] = useState(lessons[0].id);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    const hash = window.location.hash.replace("#", "");
    if (lessons.some((lesson) => lesson.id === hash)) {
      setActiveLessonId(hash);
      setTab("learn");
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("cuda-explorer-theme", theme);
  }, [theme]);

  const activeLesson = lessons.find((lesson) => lesson.id === activeLessonId) ?? lessons[0];
  const activeIndex = lessons.findIndex((lesson) => lesson.id === activeLesson.id);
  const previousLesson = lessons[Math.max(0, activeIndex - 1)];
  const nextLesson = lessons[Math.min(lessons.length - 1, activeIndex + 1)];

  const filteredLessons = useMemo(
    () =>
      lessons.filter((lesson) => {
        const scaffold = teachingScaffolds[lesson.id];
        const note = lessonNotes[lesson.id];
        const walkthrough = codeWalkthroughs[lesson.id];
        const image = lessonImages[lesson.id];
        return matches(query, [
          lesson.title,
          lesson.subtitle,
          lesson.section,
          lesson.mentalModel,
          ...lesson.objectives,
          ...lesson.explanation,
          ...lesson.searchTags,
          ...lesson.relatedApis,
          ...lesson.relatedConstants,
          ...(note?.summary ?? []),
          ...(note?.flow ?? []),
          ...(note?.pitfalls ?? []),
          ...(note?.checkpoints ?? []),
          ...(scaffold ? [scaffold.bigIdea, scaffold.intuition, ...scaffold.deepDive, scaffold.workedExample.title, ...scaffold.workedExample.steps] : []),
          ...(scaffold?.practiceLadder.map((item) => `${item.level} ${item.task}`) ?? []),
          ...(walkthrough ? [walkthrough.title, walkthrough.excerpt, walkthrough.takeaway, ...walkthrough.points.map((point) => `${point.code} ${point.explanation}`)] : []),
          ...(image ? [image.title, image.caption, image.alt, image.credit, image.license, image.sourceUrl] : []),
        ]);
      }),
    [query],
  );

  const filteredApis = useMemo(
    () =>
      apiDocs.filter((doc) =>
        matches(query, [doc.name, doc.group, doc.signature, doc.purpose, ...doc.notes, doc.example, ...doc.relatedConstants]),
      ),
    [query],
  );

  const filteredConstants = useMemo(
    () =>
      constants.filter((item) =>
        matches(query, [item.name, item.group, item.value, item.meaning, item.example, item.labHint]),
      ),
    [query],
  );

  const openLesson = (lessonId: string) => {
    setActiveLessonId(lessonId);
    window.history.replaceState(null, "", `#${lessonId}`);
  };

  return (
    <div className={`app-shell ${sidebarOpen ? "" : "sidebar-collapsed"}`}>
      <aside className="sidebar-shell" aria-hidden={!sidebarOpen}>
          <div className="sidebar">
            <div className="brand">
              <div className="brand-main">
                <div className="brand-mark">
                  <Sparkles size={18} />
                </div>
                <div>
                  <strong>CUDA Explorer</strong>
                  <span>интерактивный учебник</span>
                </div>
              </div>
              <div className="brand-actions">
                <button className="sidebar-icon-button" onClick={() => setSidebarOpen(false)} aria-label="Скрыть навигацию">
                  <X size={16} />
                </button>
              </div>
            </div>

            <ThemeToggle theme={theme} onToggle={() => setTheme(theme === "dark" ? "light" : "dark")} />

            <div className="tab-switcher" aria-label="Разделы приложения">
              <button className={tab === "learn" ? "active" : ""} onClick={() => setTab("learn")}>
                <BookOpen size={16} />
                Учебник
              </button>
              <button className={tab === "api" ? "active" : ""} onClick={() => setTab("api")}>
                <Code2 size={16} />
                API
              </button>
              <button className={tab === "constants" ? "active" : ""} onClick={() => setTab("constants")}>
                <Hash size={16} />
                Константы
              </button>
            </div>

            <label className="search-box">
              <Search size={17} />
              <input
                type="search"
                placeholder="Искать: warp, cudaMemcpy, shared..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>

            <div className="quick-stats">
              <div>
                <strong>{lessons.length}</strong>
                <span>тем</span>
              </div>
              <div>
                <strong>{apiDocs.length}</strong>
                <span>методов</span>
              </div>
              <div>
                <strong>{constants.length}</strong>
                <span>констант</span>
              </div>
            </div>

            {tab === "learn" && <LessonNav lessons={filteredLessons} activeLessonId={activeLesson.id} onOpen={openLesson} />}
            {tab === "api" && <SidebarGroups title="Группы API" items={filteredApis.map((item) => item.group)} />}
            {tab === "constants" && <SidebarGroups title="Группы констант" items={filteredConstants.map((item) => item.group)} />}
          </div>
      </aside>

      <main className="main-view">
        <div className="floating-actions">
          {!sidebarOpen && (
            <>
              <button className="open-sidebar-button" onClick={() => setSidebarOpen(true)}>
                <Menu size={17} />
                Открыть навигацию
              </button>
              <ThemeToggle theme={theme} onToggle={() => setTheme(theme === "dark" ? "light" : "dark")} />
            </>
          )}
        </div>
        {tab === "learn" && (
          <LessonView
            lesson={activeLesson}
            index={activeIndex}
            total={lessons.length}
            previousLesson={previousLesson}
            nextLesson={nextLesson}
            onOpen={openLesson}
          />
        )}
        {tab === "api" && <ApiReference docs={filteredApis} />}
        {tab === "constants" && <ConstantsReference items={filteredConstants} />}
      </main>
    </div>
  );
}

function ThemeToggle({
  theme,
  onToggle,
  compact = false,
}: {
  theme: Theme;
  onToggle: () => void;
  compact?: boolean;
}) {
  const isLight = theme === "light";
  return (
    <button className={compact ? "theme-toggle compact" : "theme-toggle"} onClick={onToggle} aria-label={isLight ? "Включить темную тему" : "Включить светлую тему"}>
      {isLight ? <Moon size={16} /> : <Sun size={16} />}
      {!compact && <span>{isLight ? "Темная тема" : "Светлая тема"}</span>}
    </button>
  );
}

function LessonNav({
  lessons: visibleLessons,
  activeLessonId,
  onOpen,
}: {
  lessons: Lesson[];
  activeLessonId: string;
  onOpen: (lessonId: string) => void;
}) {
  const grouped = groupBy(visibleLessons, (lesson) => lesson.section);
  const sections = Object.keys(grouped);

  return (
    <nav className="lesson-nav">
      {sections.length === 0 && <p className="empty-state">По этому запросу тем не найдено.</p>}
      {sections.map((section) => (
        <div className="nav-section" key={section}>
          <h2>{section}</h2>
          {grouped[section].map((lesson) => (
            <button className={lesson.id === activeLessonId ? "active" : ""} onClick={() => onOpen(lesson.id)} key={lesson.id}>
              <span>{lesson.title}</span>
              <small>
                {lesson.level} · {lesson.minutes} мин
              </small>
            </button>
          ))}
        </div>
      ))}
    </nav>
  );
}

function SidebarGroups({ title, items }: { title: string; items: string[] }) {
  const counts = items.reduce<Record<string, number>>((acc, item) => {
    acc[item] = (acc[item] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="sidebar-groups">
      <h2>{title}</h2>
      {Object.entries(counts).map(([name, count]) => (
        <div className="group-row" key={name}>
          <span>{name}</span>
          <strong>{count}</strong>
        </div>
      ))}
    </div>
  );
}

function LessonView({
  lesson,
  index,
  total,
  previousLesson,
  nextLesson,
  onOpen,
}: {
  lesson: Lesson;
  index: number;
  total: number;
  previousLesson: Lesson;
  nextLesson: Lesson;
  onOpen: (lessonId: string) => void;
}) {
  const lessonImage = lessonImages[lesson.id];

  return (
    <article className="lesson-page">
      <header className="lesson-hero">
        <div className="hero-kicker">
          <span>{lesson.section}</span>
          <span>{lesson.level}</span>
          <span>{lesson.minutes} мин</span>
          <span>
            {index + 1}/{total}
          </span>
        </div>
        <h1>{lesson.title}</h1>
        <p>{lesson.subtitle}</p>
        <div className="source-strip">
          <FileSearch size={16} />
          <span>Материал ориентирован на CUDA Toolkit docs 13.2, но примеры в приложении выполняются как симуляции для macOS.</span>
        </div>
      </header>

      {lessonImage && <LessonImageBand image={lessonImage} />}

      <section className="content-band two-column">
        <div>
          <h2>
            <GraduationCap size={18} />
            Что освоить
          </h2>
          <ul className="check-list">
            {lesson.objectives.map((objective) => (
              <li key={objective}>{objective}</li>
            ))}
          </ul>
        </div>
        <div className="mental-model">
          <h2>
            <Layers size={18} />
            Модель
          </h2>
          <p>{lesson.mentalModel}</p>
        </div>
      </section>

      <section className="content-band">
        <h2>
          <BookOpen size={18} />
          Краткое объяснение
        </h2>
        <div className="reading-flow">
          {lesson.explanation.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </section>

      {lessonVisuals[lesson.id] && <VisualExplainer visual={lessonVisuals[lesson.id]} />}

      {lessonNotes[lesson.id] && (
        <DetailedNotes
          note={lessonNotes[lesson.id]}
          scaffold={teachingScaffolds[lesson.id]}
          walkthrough={codeWalkthroughs[lesson.id]}
        />
      )}

      <LabRenderer kind={lesson.lab} />

      <CodeRunner lesson={lesson} />

      <section className="content-band exercise-band">
        <div>
          <h2>
            <Braces size={18} />
            Практика: {lesson.exercise.title}
          </h2>
          <p>{lesson.exercise.prompt}</p>
        </div>
        <details>
          <summary>Подсказки и критерий проверки</summary>
          <ul>
            {lesson.exercise.hints.map((hint) => (
              <li key={hint}>{hint}</li>
            ))}
          </ul>
          <p>{lesson.exercise.check}</p>
        </details>
      </section>

      <section className="content-band related-band">
        <div>
          <h2>Связанные методы</h2>
          <TagList items={lesson.relatedApis} />
        </div>
        <div>
          <h2>Связанные константы</h2>
          <TagList items={lesson.relatedConstants} />
        </div>
      </section>

      <footer className="page-controls">
        <button disabled={index === 0} onClick={() => onOpen(previousLesson.id)}>
          <ChevronLeft size={17} />
          {index === 0 ? "Начало" : previousLesson.title}
        </button>
        <button disabled={index === total - 1} onClick={() => onOpen(nextLesson.id)}>
          {index === total - 1 ? "Финиш" : nextLesson.title}
          <ChevronRight size={17} />
        </button>
      </footer>
    </article>
  );
}

function LessonImageBand({ image }: { image: LessonImage }) {
  return (
    <section className="content-band lesson-image-band">
      <div className={`lesson-image-frame ${image.fit === "cover" ? "cover" : ""}`}>
        <img src={image.src} alt={image.alt} loading="lazy" />
      </div>
      <div className="lesson-image-copy">
        <span>Визуальная опора</span>
        <h2>{image.title}</h2>
        <p>{image.caption}</p>
        <a href={image.sourceUrl} target="_blank" rel="noreferrer">
          {image.credit} · {image.license}
          <ExternalLink size={14} />
        </a>
      </div>
    </section>
  );
}

type NoteTab = "overview" | "code" | "algorithm" | "mistakes" | "practice";

function DetailedNotes({
  note,
  scaffold,
  walkthrough,
}: {
  note: LessonNote;
  scaffold?: TeachingScaffold;
  walkthrough?: CodeWalkthrough;
}) {
  const [activeTab, setActiveTab] = useState<NoteTab>("overview");
  const tabs: Array<{ id: NoteTab; label: string }> = [
    { id: "overview", label: "Объяснение" },
    { id: "code", label: "Код" },
    { id: "algorithm", label: "Алгоритм" },
    { id: "mistakes", label: "Ошибки" },
    { id: "practice", label: "Практика" },
  ];

  return (
    <section className="content-band notes-band">
      <div className="notes-header">
        <div>
          <h2>
            <BookOpen size={18} />
            Подробный конспект
          </h2>
          <p>Материал разложен по вкладкам: сначала идея и интуиция, затем код, алгоритм, ошибки и практика.</p>
        </div>
        <div className="notes-tabs" role="tablist" aria-label="Разделы конспекта">
          {tabs.map((tabItem) => (
            <button
              className={activeTab === tabItem.id ? "active" : ""}
              key={tabItem.id}
              onClick={() => setActiveTab(tabItem.id)}
              role="tab"
              aria-selected={activeTab === tabItem.id}
            >
              {tabItem.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "overview" && (
        <div className="notes-tab-panel overview-panel">
          {scaffold && (
            <div className="teaching-lead">
              <span>Главная идея</span>
              <strong>{scaffold.bigIdea}</strong>
              <p>{scaffold.intuition}</p>
            </div>
          )}
          <h3>Развернутое объяснение</h3>
          <div className="reading-flow">
            {note.summary.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {scaffold?.deepDive.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </div>
      )}

      {activeTab === "code" && (
        <div className="notes-tab-panel">{walkthrough ? <CodeWalkthroughBlock walkthrough={walkthrough} /> : <p>Для этой темы разбор кода пока не добавлен.</p>}</div>
      )}

      {activeTab === "algorithm" && (
        <div className="notes-tab-panel notes-two-column">
          <div>
          <h3>Как это происходит по шагам</h3>
          <ol className="flow-list">
            {note.flow.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          </div>
          {scaffold && (
            <div className="worked-example">
              <h3>{scaffold.workedExample.title}</h3>
              <ol className="flow-list">
                {scaffold.workedExample.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}

      {activeTab === "mistakes" && (
        <div className="notes-tab-panel notes-two-column">
          <div>
            <h3>Словарь</h3>
            <dl className="term-list">
              {note.terms.map((item) => (
                <div key={item.term}>
                  <dt>{item.term}</dt>
                  <dd>{item.meaning}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div>
            <h3>Типичные ошибки</h3>
            <ul className="dense-list">
              {note.pitfalls.map((pitfall) => (
                <li key={pitfall}>{pitfall}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {activeTab === "practice" && (
        <div className="notes-tab-panel notes-two-column">
          <div>
            <h3>Самопроверка</h3>
            <ul className="dense-list checkpoints">
              {note.checkpoints.map((checkpoint) => (
                <li key={checkpoint}>{checkpoint}</li>
              ))}
            </ul>
          </div>
          {scaffold && (
            <div>
              <h3>Практика по уровням</h3>
              <div className="practice-ladder">
                {scaffold.practiceLadder.map((item) => (
                  <article key={item.level}>
                    <strong>{item.level}</strong>
                    <p>{item.task}</p>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function CodeWalkthroughBlock({ walkthrough }: { walkthrough: CodeWalkthrough }) {
  return (
    <div className="walkthrough-block">
      <h3>{walkthrough.title}</h3>
      <pre>
        <code>{walkthrough.excerpt}</code>
      </pre>
      <div className="walkthrough-points">
        {walkthrough.points.map((point) => (
          <article key={point.code}>
            <code>{point.code}</code>
            <p>{point.explanation}</p>
          </article>
        ))}
      </div>
      <p className="walkthrough-takeaway">{walkthrough.takeaway}</p>
    </div>
  );
}

function TagList({ items }: { items: string[] }) {
  return (
    <div className="tag-list">
      {items.map((item) => (
        <span key={item}>{item}</span>
      ))}
    </div>
  );
}

function ApiReference({ docs }: { docs: ApiDoc[] }) {
  const grouped = groupBy(docs, (doc) => doc.group);

  return (
    <section className="reference-page">
      <header className="reference-header">
        <div>
          <p className="eyebrow">CUDA Runtime API</p>
          <h1>Документация методов</h1>
          <p>Короткая справка по основным runtime calls с примерами и ловушками, которые чаще всего мешают новичкам.</p>
        </div>
        <Database size={44} />
      </header>

      {docs.length === 0 && <p className="empty-state wide">По запросу ничего не найдено.</p>}

      {Object.entries(grouped).map(([group, groupDocs]) => (
        <section className="reference-group" key={group}>
          <h2>{group}</h2>
          <div className="doc-list">
            {groupDocs.map((doc) => (
              <details className="doc-card" key={doc.name} open={docs.length < 8}>
                <summary>
                  <span>
                    <strong>{doc.name}</strong>
                    <code>{doc.signature}</code>
                  </span>
                </summary>
                <p>{doc.purpose}</p>
                <ul>
                  {doc.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
                <pre>
                  <code>{doc.example}</code>
                </pre>
                <TagList items={doc.relatedConstants} />
              </details>
            ))}
          </div>
        </section>
      ))}

      <SourcesBlock />
    </section>
  );
}

function ConstantsReference({ items }: { items: CudaConstant[] }) {
  const grouped = groupBy(items, (item) => item.group);

  return (
    <section className="reference-page">
      <header className="reference-header">
        <div>
          <p className="eyebrow">Enums, flags, attributes, errors</p>
          <h1>Каталог констант CUDA</h1>
          <p>
            Практический каталог ключевых CUDA Runtime constants: направления копирования, errors, stream/event flags,
            device attributes, memory advice и texture modes.
          </p>
        </div>
        <ListTree size={44} />
      </header>

      {items.length === 0 && <p className="empty-state wide">По запросу ничего не найдено.</p>}

      {Object.entries(grouped).map(([group, groupItems]) => (
        <section className="reference-group" key={group}>
          <h2>{group}</h2>
          <div className="constant-grid">
            {groupItems.map((item) => (
              <article className="constant-card" key={item.name}>
                <div>
                  <strong>{item.name}</strong>
                  <span>{item.value}</span>
                </div>
                <p>{item.meaning}</p>
                <dl>
                  <dt>Мини-пример</dt>
                  <dd>{item.example}</dd>
                  <dt>Интерактивный смысл</dt>
                  <dd>{item.labHint}</dd>
                </dl>
              </article>
            ))}
          </div>
        </section>
      ))}

      <SourcesBlock />
    </section>
  );
}

function SourcesBlock() {
  return (
    <section className="sources">
      <h2>Официальные источники</h2>
      <div>
        {sources.map((source) => (
          <a href={source.url} target="_blank" rel="noreferrer" key={source.url}>
            {source.label}
            <ExternalLink size={14} />
          </a>
        ))}
      </div>
    </section>
  );
}
