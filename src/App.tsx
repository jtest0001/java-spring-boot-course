import { useEffect, useReducer, useRef, useState } from 'react';
import { Button, Card, CodeBlock, Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogBody, DialogClose, Input, ProgressBar, Textarea } from '@devin/ds-kit';
import { ArrowRight, ArrowUpRight, BookOpen, Check, CheckCheck, ChevronDown, ChevronLeft, ChevronRight, Circle, Clock3, Code2, Database, Download, ExternalLink, Flag, FlaskConical, GitBranch, GraduationCap, LayoutDashboard, Leaf, Lightbulb, Map, Menu, Play, RotateCcw, Route, Search, ShieldCheck, Sparkles, Terminal, Upload, X } from 'lucide-react';
import { modules, phases, milestoneGroups, lessonSamples, type Module } from './course';
import { advanceLifecycle, comparisons, getLifecycleStage, initialPlayback, lifecycle, lifecycleScenarios, type LifecycleScenario } from './labs';
import { emptyProgress, parseProgress, parseProgressBackup, progressKey, updateStoredProgress, type Progress, type ProgressUpdate } from './progress';

import { readRoute, lessonHash, type LessonRoute } from './route';

const storageWarning = 'Browser storage is unavailable or full. Progress may not survive refresh; export a backup from Resources.';
const totalLessons = modules.reduce((n, m) => n + m.lessons.length, 0);
const totalHours = modules.reduce((n, m) => n + m.hours, 0);
const navigation = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'path', label: 'Learning path', icon: Map },
  { id: 'compare', label: 'Express → Spring', icon: Code2 },
  { id: 'lifecycle', label: 'Request lifecycle', icon: Route },
  { id: 'capstone', label: 'Your capstone', icon: Flag },
  { id: 'resources', label: 'Resources & setup', icon: BookOpen }
];
const lessonId = (m: Module, i: number) => `${m.id}-${i}`;
const moduleIcons = [Code2, Terminal, GitBranch, Route, ShieldCheck, Database, GitBranch, ShieldCheck, Code2, FlaskConical, ArrowUpRight, Flag];

function readStored() { try { return parseProgress(localStorage.getItem(progressKey)); } catch { return emptyProgress(); } }
function Code({ code, label }: { code: string; label: string }) {
  return <div className="code-panel"><div className="code-label"><span className="code-dot" />{label}</div><CodeBlock code={code} /></div>;
}
function Tag({ children }: { children: React.ReactNode }) { return <span className="tag">{children}</span>; }

export default function App() {
  const [page, setPage] = useState(() => readRoute(location.hash).page);
  const [progress, setProgressState] = useState<Progress>(readStored);
  const unsavedProgress = useRef<Progress | null>(null);
  const [storageError, setStorageError] = useState('');
  const [menu, setMenu] = useState(false);
  const [query, setQuery] = useState('');
  const [phase, setPhase] = useState('All modules');
  const [filter, setFilter] = useState('all');
  const [expanded, setExpanded] = useState('java');
  const [lesson, setLessonState] = useState<LessonRoute | null>(() => readRoute(location.hash).lesson);
  const [compare, setCompare] = useState(0);
  const [{ step, scenario, playing }, dispatchPlayback] = useReducer(advanceLifecycle, initialPlayback);
  const [backupMessage, setBackupMessage] = useState('');
  const importRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const lessonTriggerRef = useRef<HTMLElement | SVGElement | null>(null);
  const lessonTriggerKey = useRef<string | undefined>(undefined);
  const restoreLessonFocus = useRef(false);
  const lessonTopRef = useRef<HTMLDivElement>(null);
  const flowHeadingRef = useRef<HTMLHeadingElement>(null);
  const returnHash = useRef('#path');
  const returnScrollY = useRef(0);
  const [mobile, setMobile] = useState(() => matchMedia('(max-width: 760px)').matches);
  const completed = modules.flatMap(m => m.lessons.map((_, i) => lessonId(m, i))).filter(id => progress.completed.includes(id)).length;
  const percent = Math.round(completed / totalLessons * 100);
  const quizzesPassed = modules.filter(m => progress.quiz[m.id]?.length === m.quiz.length && m.quiz.every((q, i) => progress.quiz[m.id][i] === q.answer)).length;
  const nextModule = modules.find(m => m.lessons.some((_, i) => !progress.completed.includes(lessonId(m, i)))) || modules[0];
  const nextIndex = Math.max(0, nextModule.lessons.findIndex((_, i) => !progress.completed.includes(lessonId(nextModule, i))));
  const milestones = milestoneGroups.flatMap((g, gi) => g.items.map((_, i) => `${gi}-${i}`));
  const milestonesDone = milestones.filter(id => progress.milestones.includes(id)).length;
  const currentScenario = lifecycleScenarios[scenario];
  const { endStep } = currentScenario;
  const stage = getLifecycleStage(scenario, step);
  const result = step === endStep ? currentScenario.result : '';

  useEffect(() => {
    function syncProgress(event?: StorageEvent) {
      if (unsavedProgress.current || (event && event.key !== progressKey && event.key !== null)) return;
      try {
        if (event && event.storageArea !== localStorage) return;
        setProgressState(parseProgress(localStorage.getItem(progressKey)));
        setStorageError('');
      } catch { setStorageError(storageWarning); }
    }
    const onStorage = (event: StorageEvent) => syncProgress(event);
    addEventListener('storage', onStorage);
    syncProgress();
    return () => removeEventListener('storage', onStorage);
  }, []);
  useEffect(() => {
    const change = (event: HashChangeEvent) => {
      dispatchPlayback({ type: 'stop' });
      // Use this event's transition; location.hash may already belong to a later Back event.
      const route = readRoute(new URL(event.newURL).hash);
      const previous = readRoute(new URL(event.oldURL).hash);
      const returning = !!previous.lesson && !route.lesson && route.page === readRoute(returnHash.current).page;
      if (returning) restoreLessonFocus.current = true;
      setPage(route.page); setLessonState(route.lesson);
      if (!route.lesson && !returning) window.scrollTo({ top: 0 });
    };
    addEventListener('hashchange', change); return () => removeEventListener('hashchange', change);
  }, []);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => dispatchPlayback({ type: 'tick' }), 1800);
    return () => clearInterval(timer);
  }, [playing]);
  useEffect(() => {
    const media = matchMedia('(max-width: 760px)');
    const change = () => { setMobile(media.matches); if (!media.matches) setMenu(false); };
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  useEffect(() => {
    if (!menu || !mobile) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sidebarRef.current?.querySelector<HTMLButtonElement>('[aria-current="page"]')?.focus();
    const keydown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); closeMenu(); }
      if (e.key !== 'Tab') return;
      const items = Array.from(sidebarRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') || []);
      const first = items[0], last = items.at(-1);
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
      if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    };
    addEventListener('keydown', keydown);
    return () => { document.body.style.overflow = previous; removeEventListener('keydown', keydown); };
  }, [menu, mobile]);
  useEffect(() => {
    if (!lesson) return;
    const frame = requestAnimationFrame(() => {
      lessonTopRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
    return () => cancelAnimationFrame(frame);
  }, [lesson?.module.id, lesson?.index, lesson?.tab]);
  useEffect(() => {
    if (lesson || !restoreLessonFocus.current) return;
    const frame = requestAnimationFrame(() => {
      const trigger = lessonTriggerRef.current;
      const replacement = lessonTriggerKey.current
        ? document.querySelector<HTMLElement>('[data-lesson-trigger="' + CSS.escape(lessonTriggerKey.current) + '"]') : null;
      window.scrollTo({ top: returnScrollY.current, behavior: 'instant' });
      (trigger?.isConnected ? trigger : replacement || contentRef.current)?.focus({ preventScroll: true });
      restoreLessonFocus.current = false;
    });
    return () => cancelAnimationFrame(frame);
  }, [page, lesson]);
  function focusStage() {
    requestAnimationFrame(() => {
      flowHeadingRef.current?.focus({ preventScroll: true });
      if (mobile) flowHeadingRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }
  function closeMenu() {
    setMenu(false);
    // The trigger is inert until React commits the closed drawer.
    requestAnimationFrame(() => menuButtonRef.current?.focus({ preventScroll: true }));
  }
  function go(id: string) {
    dispatchPlayback({ type: 'stop' }); location.hash = id; setPage(id); setLessonState(null);
    if (menu) closeMenu(); else contentRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }
  function setLesson(next: LessonRoute) {
    setLessonState(next); setPage('path'); location.hash = lessonHash(next);
  }
  function closeLesson() {
    location.hash = returnHash.current;
  }
  function setProgress(update: ProgressUpdate) {
    let next: Progress;
    let saved: boolean;
    try {
      ({ progress: next, saved } = updateStoredProgress(localStorage, update, unsavedProgress.current));
    } catch {
      next = typeof update === 'function' ? update(unsavedProgress.current ?? progress) : update;
      saved = false;
    }
    unsavedProgress.current = saved ? null : next;
    setProgressState(next);
    setStorageError(saved ? '' : storageWarning);
  }
  function toggle(kind: 'completed' | 'milestones', id: string) { setProgress(p => ({ ...p, [kind]: p[kind].includes(id) ? p[kind].filter(x => x !== id) : [...p[kind], id] })); }
  function open(m: Module, index = 0, tab = 'lesson', trigger?: HTMLElement | SVGElement) {
    if (!lesson) {
      lessonTriggerRef.current = trigger || contentRef.current;
      lessonTriggerKey.current = lessonTriggerRef.current?.dataset.lessonTrigger;
      returnHash.current = location.hash || '#overview';
      returnScrollY.current = window.scrollY;
    }
    setLesson({ module: m, index, tab });
  }
  function exportProgress() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, ...progress }, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'spring-path-progress.json'; a.click(); URL.revokeObjectURL(url);
    setBackupMessage('Progress backup downloaded. Keep it somewhere safe.');
  }
  async function importProgress(file?: File) {
    if (!file) return;
    try {
      if (file.size > 1000000) throw new Error();
      const restored = parseProgressBackup(await file.text());
      if (!restored) throw new Error();
      if (window.confirm('Replace current progress with this backup?')) { setProgress(restored); setBackupMessage('Your progress has been restored.'); }
    } catch { setBackupMessage('That file is not a valid Spring Path backup. Your progress was not changed.'); }
    if (importRef.current) importRef.current.value = '';
  }
  const title = navigation.find(n => n.id === page)?.label;

  return <div className="app-shell">
    <a className="skip-link" href="#main-content" onClick={e => { e.preventDefault(); contentRef.current?.focus(); }}>Skip to content</a>
    {menu && <button className="nav-overlay" onClick={closeMenu} tabIndex={-1} aria-label="Close navigation" />}
    <aside id="course-navigation" ref={sidebarRef} inert={mobile && !menu} role={mobile && menu ? 'dialog' : undefined} aria-modal={mobile && menu ? true : undefined} className={`sidebar ${menu ? 'is-open' : ''}`} aria-label="Course navigation">
      <a href="#overview" className="brand" onClick={e => { e.preventDefault(); go('overview'); }}><span className="brand-mark"><Leaf size={22} /></span><span>spring<span className="brand-light">path</span><small>YOUR FULLSTACK CHAPTER</small></span></a>
      <div className="course-label">THE LEARNING SPACE</div>
      <nav>{navigation.map(n => <button key={n.id} onClick={() => go(n.id)} className={`nav-item ${page === n.id ? 'active' : ''}`} aria-current={page === n.id ? 'page' : undefined}><n.icon size={18} /><span>{n.label}</span>{n.id === 'path' && <span className="nav-count">12</span>}</button>)}</nav>
      <div className="sidebar-progress"><div className="row between"><strong>Your journey</strong><span>{percent}%</span></div><ProgressBar value={percent} aria-label="Overall lesson progress" /><small>{completed} of {totalLessons} lessons complete</small><p>Small steps. Solid foundations.</p></div>
      <div className="sidebar-bottom"><span className="avatar">JE</span><div><strong>Built for your background</strong><small>React + Express → Spring Boot</small></div></div>
    </aside>
    <div className="main-shell" inert={mobile && menu}>
      <header className="topbar"><div className="row"><button ref={menuButtonRef} className="mobile-menu icon-button" aria-expanded={menu} aria-controls="course-navigation" aria-label="Open navigation" onClick={() => setMenu(true)}><Menu size={22} /></button><span className="breadcrumb">Your course <ChevronRight size={14} /> <strong>{title}</strong></span></div><span className="save-state"><span className={`status-dot ${storageError ? 'warning' : ''}`} />{storageError ? 'Storage unavailable' : 'Progress saved on this browser'}</span></header>
      <main id="main-content" ref={contentRef} tabIndex={-1}>
        {storageError && <div role="alert" className="notice">{storageError}</div>}
        {page === 'overview' && <>
          <div className="page-kicker"><span className="eyebrow">A NEW STACK. A FAMILIAR STARTING POINT.</span><span className="quiet">Java 21 · Spring Boot 3.5 · PostgreSQL</span></div>
          <section className="hero">
            <div className="hero-copy"><div className="hero-label"><span /> YOUR PERSONAL LEARNING PATH</div><h1>From React to<br /><em>Spring Boot.</em></h1><p>You already know how the web works. Now learn the Java ecosystem, connect the dots, and build confidently across the stack.</p><div className="hero-actions"><Button data-lesson-trigger="start-learning" variant="primary" size="lg" onClick={e => completed === totalLessons ? go('capstone') : open(nextModule, nextIndex, 'lesson', e.currentTarget)}>{completed === totalLessons ? '48/48 lessons complete · View capstone' : completed ? 'Continue learning' : 'Start your journey'}<ArrowRight size={17} /></Button><button className="text-link" onClick={() => go('path')}>Explore the curriculum <ChevronRight size={16} /></button></div><div className="hero-meta"><span><Clock3 size={15} /> {totalHours} hours, at your pace</span><span><BookOpen size={15} /> {totalLessons} guided lessons</span></div></div>
            <div className="hero-visual" aria-hidden="true"><div className="orbit-label">SAME WEB. NEW SUPERPOWERS.</div><div className="stack-card react-card"><div className="mini-icon"><Code2 size={21} /></div><div><strong>React + Express</strong><small>Your starting point</small></div><Check size={18} /></div><div className="connector"><span /> <ArrowRight size={17} /></div><div className="stack-card spring-card"><div className="mini-icon"><Leaf size={24} /></div><div><strong>Java + Spring Boot</strong><small>Your next chapter</small></div><Sparkles size={18} /></div><div className="tiny-terminal"><div><span /><span /><span /><small>your-next-chapter.java</small></div><code><span>@RestController</span><br />class HelloNewStack {'{'}<br />&nbsp; <span>@GetMapping</span>("/possibilities")<br />&nbsp; String hello() {'{'}<br />&nbsp; &nbsp; return <b>"Let’s build."</b>;<br />&nbsp; {'}'}<br />{'}'}</code></div></div>
          </section>
          <section className="stats-grid" aria-label="Course summary"><Card className="stat"><span className="stat-icon"><Map size={20} /></span><div><strong>12 <small>focused modules</small></strong><p>From Java syntax to deployment</p></div></Card><Card className="stat"><span className="stat-icon"><GraduationCap size={21} /></span><div><strong>{quizzesPassed}/12 <small>knowledge checks</small></strong><p>Test understanding, not memory</p></div></Card><Card className="stat"><span className="stat-icon"><Flag size={20} /></span><div><strong>1 <small>real fullstack project</small></strong><p>React + Spring Boot + PostgreSQL</p></div></Card></section>
          <div className="dashboard-grid"><section><div className="section-heading"><div><span className="eyebrow">THE BIG PICTURE</span><h2>A path that builds on what you know</h2></div></div><div className="phase-roadmap">{phases.map((p, i) => <button key={p} onClick={() => { setPhase(p); go('path'); }} className="phase-row"><span className="phase-number">0{i + 1}</span><div><strong>{p}</strong><p>{['Java syntax, tooling and the Spring mental model', 'REST APIs, PostgreSQL and reliable data access', 'Security, your React client and meaningful tests', 'Operate, deploy and bring it all together'][i]}</p></div><ChevronRight size={18} /></button>)}</div><div className="continue-card"><span className="small-icon"><Play size={19} /></span><div><small>{completed === totalLessons ? 'REVISIT THE FOUNDATIONS' : 'UP NEXT FOR YOU'}</small><h3>{nextModule.lessons[nextIndex].title}</h3><p>Module {String(modules.indexOf(nextModule) + 1).padStart(2, '0')} · {nextModule.title}</p></div><Button data-lesson-trigger="up-next-lesson" variant="secondary" onClick={e => open(nextModule, nextIndex, 'lesson', e.currentTarget)}>Open lesson <ArrowRight size={15} /></Button></div></section><aside className="dashboard-aside"><div className="pace-card"><div className="row"><Clock3 size={18} /><h3>Make it your pace</h3></div><p>Consistent practice beats a weekend marathon.</p><label htmlFor="pace">Weekly learning time</label><select id="pace" value={progress.pace} onChange={e => setProgress(p => ({ ...p, pace: Number(e.target.value) }))}>{[4, 6, 8, 10].map(n => <option key={n} value={n}>{n} hours / week</option>)}</select><div className="pace-result"><strong>~{Math.ceil(totalHours / progress.pace)} weeks</strong><small>A flexible estimate, not a deadline</small></div></div><div className="bridge-card"><Lightbulb size={21} /><h3>You’re not starting from zero.</h3><p>Every module connects a new Spring concept to something you already know from React or Express.</p><button className="text-link" onClick={() => go('compare')}>See the translations <ArrowRight size={15} /></button></div></aside></div>
        </>}
        {page === 'path' && <>
          <PageHeading eyebrow="YOUR CURRICULUM" title="One solid foundation at a time." description="Read the concept, translate it to what you know, build something, then check your understanding. Nothing is locked—explore freely." />
          <div className="path-summary"><span><BookOpen size={17} /> {completed}/{totalLessons} lessons</span><span><Clock3 size={17} /> {totalHours} hours including labs</span><span><GraduationCap size={18} /> {quizzesPassed}/12 checks passed</span><ProgressBar value={percent} aria-label="Lessons complete" /></div>
          <div className="filter-bar"><div className="search-field"><Search size={17} /><Input id="module-search" name="moduleSearch" aria-label="Search modules and lessons" placeholder="Search a concept, lesson or module…" value={query} onValueChange={setQuery} /></div><select id="phase-filter" name="phase" aria-label="Filter by phase" value={phase} onChange={e => setPhase(e.target.value)}>{['All modules', ...phases].map(p => <option key={p}>{p}</option>)}</select><select id="completion-filter" name="completion" aria-label="Filter by completion" value={filter} onChange={e => setFilter(e.target.value)}><option value="all">Any progress</option><option value="todo">Still to learn</option><option value="done">Completed modules</option></select></div>
          <div className="module-list">{modules.filter(m => (phase === 'All modules' || m.phase === phase) && (filter === 'all' || (filter === 'done' ? m.lessons.every((_, i) => progress.completed.includes(lessonId(m, i))) : m.lessons.some((_, i) => !progress.completed.includes(lessonId(m, i))))) && `${m.title} ${m.subtitle} ${m.lessons.map(l => `${l.title} ${l.concept}`).join(' ')}`.toLowerCase().includes(query.toLowerCase())).map(m => {
            const idx = modules.indexOf(m); const Icon = moduleIcons[idx]; const done = m.lessons.filter((_, i) => progress.completed.includes(lessonId(m, i))).length; const isOpen = expanded === m.id || !!query;
            return <section key={m.id} className={`module-card ${isOpen ? 'expanded' : ''}`}><button className="module-header" onClick={() => setExpanded(expanded === m.id ? '' : m.id)} aria-expanded={isOpen}><span className="module-index">{String(idx + 1).padStart(2, '0')}</span><span className="module-icon"><Icon size={22} /></span><span className="module-title"><span className="module-phase">{m.phase} <span>· suggested week {m.week}</span></span><strong>{m.title}</strong><small>{m.subtitle}</small></span><span className="module-metrics"><span>{m.hours}h · 4 lessons</span><small>{done === 4 ? <><CheckCheck size={15} /> Complete</> : `${done}/4 complete`}</small></span><ChevronDown size={19} className={isOpen ? 'rotate' : ''} /></button>{isOpen && <div className="module-details">{m.lessons.map((l, i) => <div className="lesson-row" key={l.title}><button className={`completion-toggle ${progress.completed.includes(lessonId(m, i)) ? 'checked' : ''}`} onClick={() => toggle('completed', lessonId(m, i))} aria-label={`${progress.completed.includes(lessonId(m, i)) ? 'Mark incomplete' : 'Mark complete'}: ${l.title}`} aria-pressed={progress.completed.includes(lessonId(m, i))}>{progress.completed.includes(lessonId(m, i)) ? <Check size={14} /> : <Circle size={17} />}</button><button className="lesson-link" onClick={e => open(m, i, 'lesson', e.currentTarget)}><span><small>{idx + 1}.{i + 1}</small> {l.title}</span><ArrowUpRight size={16} /></button></div>)}<div className="module-actions"><button onClick={e => open(m, 0, 'lab', e.currentTarget)}><Terminal size={16} /> Hands-on lab</button><button onClick={e => open(m, 0, 'quiz', e.currentTarget)}><GraduationCap size={17} /> Knowledge check{progress.quiz[m.id] && (m.quiz.every((q, i) => progress.quiz[m.id][i] === q.answer) ? <span className="quiz-badge"><Check size={14} /> Passed</span> : <span className="quiz-badge">Attempted · retry</span>)}</button><a href={m.resource[1]} target="_blank" rel="noreferrer">Official guide <ExternalLink size={14} /></a></div></div>}</section>;
          })}</div>
          {!modules.some(m => (phase === 'All modules' || m.phase === phase) && (filter === 'all' || (filter === 'done' ? m.lessons.every((_, i) => progress.completed.includes(lessonId(m, i))) : m.lessons.some((_, i) => !progress.completed.includes(lessonId(m, i))))) && `${m.title} ${m.subtitle} ${m.lessons.map(l => `${l.title} ${l.concept}`).join(' ')}`.toLowerCase().includes(query.toLowerCase())) && <div className="empty-state"><Search size={30} /><h3>No modules match this view.</h3><p>Try a different concept or clear your filters.</p><Button variant="secondary" onClick={() => { setQuery(''); setPhase('All modules'); setFilter('all'); }}>Clear filters</Button></div>}
        </>}
        {page === 'compare' && <>
          <PageHeading eyebrow="BUILD A MENTAL BRIDGE" title="You know more than you think." description="Translate familiar Express 5 patterns into Spring Boot 3.5 and Java 21. These focused comparisons are not complete runnable applications." />
          <div className="tab-list" aria-label="Comparison topic">{comparisons.map((c, i) => <button key={c.name} className={compare === i ? 'selected' : ''} onClick={() => setCompare(i)} aria-pressed={compare === i}>{c.name}</button>)}</div>
          <div className="comparison-grid"><div><h2><span className="language-mark">ex</span> Express + TypeScript</h2><Code code={comparisons[compare].express} label="The familiar pattern" /></div><div><h2><span className="language-mark spring"><Leaf size={18} /></span> Java + Spring Boot</h2><Code code={comparisons[compare].spring} label="The Spring equivalent" /></div></div>
          <div className="translation-note"><Lightbulb size={23} /><div><h3>The mental shift</h3><p>{comparisons[compare].takeaway}</p></div></div><div className="translation-keys">{comparisons[compare].key.map((k, i) => <div key={k}><span>0{i + 1}</span>{k}</div>)}</div>
          <p className="quiet fineprint">Examples omit some imports and surrounding code. Express 5 forwards rejected async handlers to error middleware automatically; with Express 4, catch them and call next(error). Complete the module labs locally to run Java and connect PostgreSQL.</p>
        </>}
        {page === 'lifecycle' && <>
          <PageHeading eyebrow="FOLLOW THE REQUEST" title="Same request. Different machinery." description="Step through both stacks side by side. See where routing, security, validation and database work happen—and where failures stop the flow." />
          <div className="lifecycle-controls"><label>Scenario<select id="lifecycle-scenario" name="scenario" value={scenario} onChange={e => dispatchPlayback({ type: 'select', scenario: e.target.value as LifecycleScenario })}>{Object.entries(lifecycleScenarios).map(([id, option]) => <option key={id} value={id}>{option.label}</option>)}</select></label><Button variant="secondary" onClick={() => dispatchPlayback({ type: 'reset' })}><RotateCcw size={15} /> Reset</Button><Button variant="primary" onClick={() => dispatchPlayback({ type: 'toggle' })}><Play size={15} />{playing ? 'Pause' : 'Play flow'}</Button></div>
          <div className="request-envelope"><code>{currentScenario.request}</code><span>{currentScenario.payload}</span><Tag>{result || `Stage ${step + 1} of ${endStep + 1}`}</Tag></div>
          <div className="flow-stages" aria-label="Request stages">{lifecycle.map((s, i) => <button disabled={i > endStep} key={s.name} onClick={() => { dispatchPlayback({ type: 'jump', step: i }); focusStage(); }} className={`${i === step ? 'current' : ''} ${i < step ? 'visited' : ''}`} aria-current={i === step ? 'step' : undefined}><span>{i < step ? <Check size={15} /> : i + 1}</span><small>{s.name}</small></button>)}</div>
          <p className="sr-only" role="status" aria-atomic="true">Stage {step + 1} of {endStep + 1}: {stage.name}.{result && ` ${result}.`}</p>
          <div className="flow-details"><span className="eyebrow">STAGE {step + 1}</span><h2 ref={flowHeadingRef} tabIndex={-1}>{stage.name}</h2><div className="flow-columns"><article><span className="eyebrow">EXPRESS</span><p>{stage.express}</p></article><article><span className="eyebrow">SPRING BOOT</span><p>{stage.spring}</p></article></div><div className="flow-callout"><Lightbulb size={18} /><p>{stage.detail}</p></div>{result && 'stop' in currentScenario && <div className="notice">{currentScenario.stop}</div>}</div>
          <div className="row between step-nav"><Button variant="secondary" disabled={step === 0} onClick={() => { dispatchPlayback({ type: 'move', offset: -1 }); focusStage(); }}><ChevronLeft size={16} /> Previous</Button><span className="quiet">Educational simulation · no live backend request is sent</span><Button variant="primary" disabled={step >= endStep} onClick={() => { dispatchPlayback({ type: 'move', offset: 1 }); focusStage(); }}>Next stage <ArrowRight size={16} /></Button></div>
        </>}
        {page === 'capstone' && <>
          <PageHeading eyebrow="LEARN BY SHIPPING" title="Build your fullstack Taskboard." description="A deliberately familiar product so you can focus on the new stack. Track demonstrable outcomes—not just files you created." />
          <section className="capstone-intro"><div><Tag>YOUR GRADUATION PROJECT</Tag><h2>One product. The whole stack.</h2><p>Multi-user projects and tasks, reliable persistence, a React client and an API you can explain from browser to database.</p><div className="stack-tags"><span>React + TypeScript</span><span>Spring Boot</span><span>PostgreSQL</span></div></div><div className="capstone-count"><strong>{milestonesDone}<span>/{milestones.length}</span></strong><p>milestones demonstrated</p><ProgressBar value={milestonesDone / milestones.length * 100} aria-label="Capstone milestones complete" /></div></section>
          <div className="capstone-grid">{milestoneGroups.map((g, gi) => <Card className="milestone-card" key={g.name}><div className="row between"><h2>{g.name}</h2><small>{g.items.filter((_, i) => progress.milestones.includes(`${gi}-${i}`)).length}/{g.items.length}</small></div>{g.items.map((item, i) => <label className="milestone" key={item}><input type="checkbox" checked={progress.milestones.includes(`${gi}-${i}`)} onChange={() => toggle('milestones', `${gi}-${i}`)} /><span>{item}</span></label>)}</Card>)}</div>
          <Card className="notes-card"><h3>Your project notes</h3><p>Decisions, blockers, repository URL, things to revisit. Saved only in this browser.</p><Textarea aria-label="Capstone project notes" placeholder={"My auth approach is…\nThe hardest part so far…"} maxLength={10000} value={progress.notes.capstone || ''} onChange={e => setProgress(p => ({ ...p, notes: { ...p.notes, capstone: e.target.value } }))} /></Card>
          <div className="translation-note"><Flag size={22} /><div><h3>Your finish line</h3><p>Demonstrate a successful CRUD flow, a rejected cross-user request and a database rollback. Then explain the implementation without reading a tutorial.</p></div></div>
        </>}
        {page === 'resources' && <>
          <PageHeading eyebrow="KEEP THESE CLOSE" title="Your toolkit for the journey." description="Official references, a consistent local setup and a place to manage your learning data. Prefer the versioned docs over copied snippets from old tutorials." />
          <div className="setup-grid"><Card className="setup-card"><Terminal size={24} /><h2>Start with this baseline</h2><ol><li>Install <strong>JDK 21</strong> and IntelliJ IDEA Community or VS Code with Java support.</li><li>Generate a <strong>Maven</strong> project at <a href="https://start.spring.io/" target="_blank" rel="noreferrer">Spring Initializr <ExternalLink size={12} /></a>. Select the latest patched <strong>Spring Boot 3.5.x</strong>.</li><li>Start with Spring Web and Validation. Add Data JPA, PostgreSQL Driver, Flyway and Security as you reach those modules.</li><li>Use PostgreSQL 16+ locally, with Docker for Testcontainers. Run React with an active Node.js LTS version.</li></ol><p className="fineprint">This course uses Spring MVC (servlet stack), Jakarta imports and Maven. Boot 4 or WebFlux examples may differ. Java snippets are focused teaching examples, not a supplied backend.</p></Card><div className="setup-note"><Lightbulb size={24} /><h2>How to use this course</h2><p>Spend roughly one third reading, one half building and the rest testing and explaining.</p><ul><li>Already know a Java topic? Take its check and move on.</li><li>Commit each working vertical slice to your own project.</li><li>Keep a short “why” note when an annotation feels magical.</li><li>Rebuild one endpoint from memory before the next module.</li></ul><p>The week labels assume about eight hours per week. Change your pace on Overview; the curriculum stays the same.</p></div></div>
          <h2 className="resource-heading">Go straight to the source</h2><div className="resource-grid">{modules.map((m, i) => <a className="resource-link" key={m.id} href={m.resource[1]} target="_blank" rel="noreferrer"><span className="resource-number">{String(i + 1).padStart(2, '0')}</span><div><strong>{m.resource[0]}</strong><small>{m.title}</small></div><ArrowUpRight size={18} /></a>)}</div>
          <Card className="data-card"><div><h2>Your progress belongs to you.</h2><p>Lessons, quiz answers, notes and milestones are stored in this browser, not an account. Export before clearing site data or switching devices. Imports replace current progress.</p></div><div className="data-actions"><Button variant="secondary" onClick={exportProgress}><Download size={16} /> Export backup</Button><Button variant="secondary" onClick={() => importRef.current?.click()}><Upload size={16} /> Import backup</Button><button className="reset-link" onClick={() => { if (window.confirm('Reset all lessons, quiz answers, notes and capstone milestones? Export a backup first if needed.')) { setProgress(emptyProgress()); setBackupMessage('All course progress has been reset.'); } }}>Reset progress</button><input ref={importRef} id="progress-import" name="progressBackup" type="file" accept="application/json,.json" hidden onChange={e => void importProgress(e.target.files?.[0])} /></div>{backupMessage && <p className="backup-message" role="status">{backupMessage}</p>}</Card>
        </>}
        <footer><span><Leaf size={14} /> Spring Path <span className="footer-divider">/</span> Built around what you already know.</span><a href="https://app.devin.ai/sessions/54bf2f20859a43df897ffde2ed6fcef1" target="_blank" rel="noreferrer">Request changes <ArrowUpRight size={13} /></a></footer>
      </main>
    </div>
    <Dialog open={!!lesson} onOpenChange={v => { if (!v) closeLesson(); }}><DialogContent size="3xl" className="lesson-dialog"><DialogClose aria-label="Close lesson" />{lesson && <><DialogHeader className="lesson-dialog-header"><div className="eyebrow">MODULE {String(modules.indexOf(lesson.module) + 1).padStart(2, '0')} · {lesson.module.phase.toUpperCase()}</div><DialogTitle>{lesson.module.title}</DialogTitle><DialogDescription className="lesson-description">{lesson.module.subtitle}</DialogDescription></DialogHeader><DialogBody><div ref={lessonTopRef} className="lesson-content-top" /><div className="tab-list lesson-tabs">{[['lesson', 'Lessons'], ['lab', 'Hands-on lab'], ['quiz', 'Knowledge check']].map(([id, label]) => <button key={id} className={lesson.tab === id ? 'selected' : ''} onClick={() => setLesson({ ...lesson, tab: id })} aria-pressed={lesson.tab === id}>{label}</button>)}</div>{lesson.tab === 'lesson' && <><div className="lesson-pills" aria-label="Choose lesson">{lesson.module.lessons.map((l, i) => <button className={lesson.index === i ? 'selected' : ''} key={l.title} aria-label={`Lesson ${i + 1}: ${l.title}`} aria-pressed={lesson.index === i} onClick={() => setLesson({ ...lesson, index: i })}>{progress.completed.includes(lessonId(lesson.module, i)) ? <Check size={14} /> : i + 1}</button>)}</div><h2>{lesson.module.lessons[lesson.index].title}</h2><p className="lesson-concept">{lesson.module.lessons[lesson.index].concept}</p><div className="bridge-block"><span className="eyebrow">THE EXPRESS / REACT BRIDGE</span><p>{lesson.module.lessons[lesson.index].bridge}</p></div><h3>Try it yourself</h3><p>{lesson.module.lessons[lesson.index].exercise}</p><h3>You’re ready to move on when…</h3><p>{lesson.module.lessons[lesson.index].verify}</p><Code code={lessonSamples[lessonId(lesson.module, lesson.index)] || lesson.module.code} label={`${lesson.module.language} · module reference · imports omitted`} /><label className="note-label">Your notes for this lesson<Textarea maxLength={10000} placeholder="What clicked? What do you want to revisit?" value={progress.notes[lessonId(lesson.module, lesson.index)] || ''} onChange={e => setProgress(p => ({ ...p, notes: { ...p.notes, [lessonId(lesson.module, lesson.index)]: e.target.value } }))} /></label><div className="lesson-bottom"><Button variant={progress.completed.includes(lessonId(lesson.module, lesson.index)) ? 'secondary' : 'primary'} onClick={() => toggle('completed', lessonId(lesson.module, lesson.index))}><Check size={16} />{progress.completed.includes(lessonId(lesson.module, lesson.index)) ? 'Completed · mark incomplete' : 'Mark lesson complete'}</Button><Button variant="secondary" disabled={lesson.index === 0} onClick={() => setLesson({ ...lesson, index: lesson.index - 1 })}><ChevronLeft size={16} /> Previous lesson</Button><Button variant="secondary" onClick={() => lesson.index < 3 ? setLesson({ ...lesson, index: lesson.index + 1 }) : setLesson({ ...lesson, tab: 'lab' })}>{lesson.index < 3 ? 'Next lesson' : 'Start the lab'}<ArrowRight size={16} /></Button></div></>}{lesson.tab === 'lab' && <><Tag>BUILD LOCALLY · {lesson.module.hours}H MODULE ESTIMATE</Tag><h2>Put it into practice.</h2><p>Use your local Taskboard project. This learning app does not run Java or connect to your database.</p><ol className="lab-steps">{lesson.module.lab.map((s, i) => <li key={s}><span>{i + 1}</span>{s}</li>)}</ol><h3>Definition of done</h3><ul className="done-list">{lesson.module.done.map(d => <li key={d}><Check size={17} />{d}</li>)}</ul><a className="external-guide" href={lesson.module.resource[1]} target="_blank" rel="noreferrer">Read the official guide <ExternalLink size={16} /></a><div className="lesson-bottom"><Button variant="primary" onClick={() => setLesson({ ...lesson, tab: 'quiz' })}>Check my understanding <ArrowRight size={16} /></Button></div></>}<div hidden={lesson.tab !== 'quiz'}><QuizPanel key={lesson.module.id} active={lesson.tab === 'quiz'} module={lesson.module} onNext={() => {
      const next = modules[modules.indexOf(lesson.module) + 1];
      if (next) open(next); else go('capstone');
    }} nextLabel={modules.indexOf(lesson.module) === modules.length - 1 ? 'Explore capstone' : 'Next module'} saved={progress.quiz[lesson.module.id]} onSave={answers => setProgress(p => ({ ...p, quiz: { ...p.quiz, [lesson.module.id]: answers } }))} /></div></DialogBody></>}</DialogContent></Dialog>
  </div>;
}

function PageHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) { return <div className="page-heading"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>; }
function QuizPanel({ module, saved, onSave, active, onNext, nextLabel }: {
  module: Module; saved?: number[]; onSave: (answers: number[]) => void;
  active: boolean; onNext: () => void; nextLabel: string;
}) {
  const validSaved = saved?.length === module.quiz.length && saved.every((a, i) => Number.isInteger(a) && a >= 0 && a < module.quiz[i].options.length);
  const [answers, setAnswers] = useState<number[]>(validSaved ? saved : Array(module.quiz.length).fill(-1));
  const [submitted, setSubmitted] = useState(!!validSaved);
  const resultRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const score = module.quiz.filter((q, i) => answers[i] === q.answer).length;
  useEffect(() => {
    if (!active) return;
    const frame = requestAnimationFrame(() => {
      const target = submitted ? resultRef.current : headingRef.current;
      target?.focus({ preventScroll: true }); target?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
    return () => cancelAnimationFrame(frame);
  }, [submitted, active]);
  return <div className="quiz-panel">
    <h2 ref={headingRef} tabIndex={-1}>A quick understanding check.</h2>
    <p>No timer, no pressure. Draft answers stay while switching lesson tabs. Closing the lesson discards unsubmitted drafts.</p>
    {submitted && <div ref={resultRef} tabIndex={-1} className={`quiz-result ${score === module.quiz.length ? 'passed' : ''}`} role="status" aria-live="polite" aria-atomic="true">
      <GraduationCap size={22} /><div><strong>{score}/{module.quiz.length} correct · {score === module.quiz.length ? 'Nicely connected.' : 'A good place to revisit.'}</strong>
      <p>{score === module.quiz.length ? 'You’ve passed this module’s knowledge check.' : 'Read the explanations, revisit the concepts, and try again.'}</p></div>
    </div>}
    {module.quiz.map((q, i) => <fieldset key={q.question} className="quiz-question"><legend>{i + 1}. {q.question}</legend>
      {q.options.map((o, j) => <label key={o} className={`quiz-option ${submitted && j === q.answer ? 'correct' : ''} ${submitted && answers[i] === j && j !== q.answer ? 'incorrect' : ''}`}>
        <input type="radio" name={`question-${module.id}-${i}`} checked={answers[i] === j} disabled={submitted} onChange={() => setAnswers(a => a.map((v, index) => index === i ? j : v))} />
        <span>{o}</span>{submitted && j === q.answer && <Check size={16} />}</label>)}
      {submitted && <p className="quiz-explanation">{q.why}</p>}
    </fieldset>)}
    <div className="lesson-bottom">
      {submitted ? <Button variant="secondary" onClick={() => { setSubmitted(false); setAnswers(Array(module.quiz.length).fill(-1)); }}><RotateCcw size={15} /> Try again</Button>
        : <Button variant="primary" disabled={answers.some(a => a < 0)} onClick={() => { setSubmitted(true); onSave(answers); }}>Check answers <ArrowRight size={16} /></Button>}
      {submitted && score === module.quiz.length && <Button variant="primary" onClick={onNext}>{nextLabel}<ArrowRight size={16} /></Button>}
      <span className="quiet">{submitted ? 'Result saved to this browser' : 'Choose one answer for each question'}</span>
    </div>
  </div>;
}
