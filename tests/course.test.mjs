test('side-by-side examples show matching request contracts and database actions', () => {
  const byName = new Map(comparisons.map(c => [c.name, c]));
  const routing = byName.get('Routing');
  assert.match(routing.express, /get\('\/api\/tasks\/:id'.*\n.*req\.params\.id/);
  assert.match(routing.spring, /@RequestMapping\("\/api\/tasks"\)[\s\S]*@PathVariable\("id"\) String id/);

  const validation = byName.get('Validation & errors');
  assert.match(validation.express, /status\(201\)\.location\('\/api\/tasks\//);
  assert.match(validation.spring, /URI\.create\("\/api\/tasks\/"[\s\S]*ResponseEntity\.created\(location\)/);
  assert.match(validation.express, /status\(400\)\.type\('application\/problem\+json'\)[\s\S]*errors: error\.issues/);
  assert.match(validation.spring, /ProblemDetail\.forStatus\(HttpStatus\.BAD_REQUEST\)[\s\S]*setProperty\("errors"/);

  const database = byName.get('Database access');
  assert.match(database.express, /\$transaction\(async tx[\s\S]*tx\.task\.update/);
  assert.match(database.spring, /@Transactional\s+public void complete[\s\S]*task\.complete\(\)/);

  const authentication = byName.get('Authentication');
  assert.match(authentication.express, /updateOwned\(\s*res\.locals\.subject[\s\S]*status\(204\)/);
  assert.match(authentication.spring, /@AuthenticationPrincipal Jwt jwt[\s\S]*updateOwned\(jwt\.getSubject\(\)[\s\S]*noContent\(\)/);
  assert.match(authentication.takeaway, /do not disable CSRF for a cookie-authenticated app/);

  const configuration = byName.get('Configuration');
  assert.match(configuration.express, /process\.env\.PORT \?\? 8080/);
  assert.match(configuration.spring, /\$\{PORT:8080\}/);
  assert.match(configuration.takeaway, /jdbc:postgresql:\/\//);
});

import { readRoute, lessonHash } from '../src/route.ts';

test('partial, unknown and out-of-range saved quizzes cannot become submitted grades', () => {
  for (const quiz of [{ java: [1] }, { java: [] }, { java: [1, -1] }, { java: [1, 3] }, { unknown: [1, 2] }]) {
    assert.deepEqual(parseProgress(JSON.stringify({ quiz })).quiz, {});
  }
  assert.deepEqual(parseProgress(JSON.stringify({ quiz: { java: [1, 2] } })).quiz, { java: [1, 2] });
});

test('every lesson and tab has a shareable route; invalid links are not dialogs', () => {
  for (const module of modules) for (let index = 0; index < module.lessons.length; index++) {
    for (const tab of ['lesson', 'lab', 'quiz']) {
      const lesson = { module, index, tab };
      assert.deepEqual(readRoute(lessonHash(lesson)), { page: 'path', lesson });
    }
  }
  for (const hash of ['#path/missing/1/quiz', '#path/java/0/lesson', '#path/java/5/lesson', '#path/java/1/invalid']) {
    assert.equal(readRoute(hash).lesson, null);
  }
  assert.equal(readRoute('#resources').page, 'resources');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { modules, phases, milestoneGroups } from '../src/course.ts';
import { advanceLifecycle, comparisons, getLifecycleStage, initialPlayback, lifecycle, lifecycleScenarios } from '../src/labs.ts';
import { emptyProgress, parseProgress, parseProgressBackup, progressKey, updateStoredProgress } from '../src/progress.ts';

test('the curriculum has unique modules, complete lessons and valid answer keys', () => {
  assert.equal(modules.length, 12);
  assert.equal(new Set(modules.map(m => m.id)).size, modules.length);
  assert.equal(modules.reduce((n, m) => n + m.hours, 0), 64);
  for (const m of modules) {
    assert.ok(phases.includes(m.phase));
    assert.equal(m.lessons.length, 4);
    assert.equal(m.quiz.length, 2);
    assert.ok(m.lab.length >= 4);
    assert.ok(m.done.length >= 2);
    assert.ok(m.code.length > 100);
    assert.equal(new URL(m.resource[1]).protocol, 'https:');
    for (const lesson of m.lessons) for (const value of Object.values(lesson)) assert.ok(value.length > 8);
    for (const q of m.quiz) {
      assert.equal(q.options.length, 3);
      assert.ok(q.answer >= 0 && q.answer < q.options.length);
      assert.ok(q.why.length > 30);
    }
  }
});
test('interactive labs cover the promised tools and capstone outcomes', () => {
  assert.equal(comparisons.length, 6);
  assert.equal(lifecycle.length, 7);
  assert.equal(milestoneGroups.flatMap(g => g.items).length, 20);
  assert.ok(milestoneGroups.flatMap(g => g.items).some(i => i.includes('user A')));
  for (const c of comparisons) assert.ok(c.express && c.spring && c.key.length === 3);
});
test('autoplay pauses at each scenario’s last stage and only restarts on Play', () => {
  for (const [scenario, { endStep }] of Object.entries(lifecycleScenarios)) {
    let state = advanceLifecycle(initialPlayback, { type: 'select', scenario });
    state = advanceLifecycle(state, { type: 'toggle' });
    for (let step = 1; step <= endStep; step++) {
      state = advanceLifecycle(state, { type: 'tick' });
      assert.deepEqual(state, { scenario, step, playing: step < endStep });
    }
    assert.equal(advanceLifecycle(state, { type: 'tick' }), state);
    assert.deepEqual(advanceLifecycle(state, { type: 'toggle' }), { scenario, step: 0, playing: true });
  }
});
test('pausing, navigating away, or changing scenarios stops autoplay', () => {
  const playing = { scenario: 'read', step: 3, playing: true };
  for (const type of ['toggle', 'stop']) {
    const stopped = advanceLifecycle(playing, { type });
    assert.deepEqual(stopped, { ...playing, playing: false });
    assert.equal(advanceLifecycle(stopped, { type: 'tick' }), stopped);
  }
  assert.deepEqual(advanceLifecycle(playing, { type: 'select', scenario: 'unauthenticated' }), {
    scenario: 'unauthenticated', step: 0, playing: false,
  });
});
test('the GET walkthroughs explain reads and missing credentials', () => {
  assert.match(getLifecycleStage('read', 3).detail, /no request body/);
  assert.doesNotMatch(getLifecycleStage('read', 3).spring, /@Valid|MethodArgumentNotValidException/);
  assert.match(getLifecycleStage('read', 5).express, /SELECT/);
  assert.match(getLifecycleStage('read', 5).spring, /SELECT/);
  assert.doesNotMatch(getLifecycleStage('read', 5).spring, /flush|commits/);
  assert.match(getLifecycleStage('unauthenticated', 0).express, /no credentials/);
  assert.match(getLifecycleStage('unauthenticated', 1).spring, /rejects/);
});
test('progress safely recovers from corrupt or missing browser data', () => {
  for (const value of [null, '{oops', 'null', '[]', '"text"']) assert.deepEqual(parseProgress(value), emptyProgress());
  const p = parseProgress(JSON.stringify({ completed: ['java-0', 'java-0', 7], milestones: ['0-0'], quiz: { java: [1, 2], bad: [-1, 12] }, notes: { java: 'Useful note', bad: 1 }, pace: 7 }));
  assert.deepEqual(p.completed, ['java-0']);
  assert.deepEqual(p.quiz, { java: [1, 2] });
  assert.deepEqual(p.notes, { java: 'Useful note' });
  assert.equal(p.pace, 8);
});
test('exported progress round-trips without losing notes or quiz answers', () => {
  const p = { completed: ['java-0', 'tooling-1'], milestones: ['0-0'], quiz: { java: [1, 2] }, notes: { capstone: 'OIDC with ownership checks' }, pace: 6 };
  assert.deepEqual(parseProgress(JSON.stringify({ version: 1, ...p })), p);
  const malicious = parseProgress('{"quiz":{"__proto__":[0]},"notes":{"__proto__":"unsafe"}}');
  assert.deepEqual(Object.keys(malicious.quiz), []);
  assert.deepEqual(Object.keys(malicious.notes), []);
});
test('backup imports validate all stored fields before returning a replacement', () => {
  const saved = { completed: ['java-0'], milestones: ['0-0', '3-4'], quiz: { java: [1, 2] }, notes: { capstone: 'First migration worked' }, pace: 6 };
  const backup = { version: 1, ...saved };
  assert.deepEqual(parseProgressBackup(JSON.stringify(backup)), saved);
  assert.equal(parseProgressBackup('{broken'), null);
  for (const invalid of [
    { version: 2 },
    { completed: ['java-99'] },
    { milestones: ['0-0', 1] },
    { milestones: ['9-9'] },
    { quiz: true },
    { quiz: { java: [0, 3] } },
    { quiz: { java: [0] } },
    { notes: [] },
    { notes: { capstone: 123 } },
    { notes: { capstone: 'a'.repeat(10001) } },
    { pace: 7 },
  ]) {
    assert.equal(parseProgressBackup(JSON.stringify({ ...backup, ...invalid })), null);
  }
});
test('a tab edits the latest stored progress even before receiving a storage event', () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  updateStoredProgress(storage, p => ({ ...p, milestones: ['0-0'] }), null);
  const second = updateStoredProgress(storage, p => ({ ...p, milestones: [...p.milestones, '0-1'] }), null);
  const third = updateStoredProgress(storage, p => ({ ...p, notes: { ...p.notes, capstone: 'A note' } }), null);
  assert.equal(second.saved, true);
  assert.deepEqual(second.progress.milestones, ['0-0', '0-1']);
  assert.deepEqual(third.progress.milestones, second.progress.milestones);
  assert.deepEqual(parseProgress(data.get(progressKey)), { ...emptyProgress(), milestones: ['0-0', '0-1'], notes: { capstone: 'A note' } });
});

import { parseBackup } from '../src/progress.ts';

test('backup import accepts complete exports, including an empty progress snapshot', () => {
  const progress = { completed: ['java-0'], quiz: { java: [1, 2] }, milestones: ['0-0'], notes: { 'java-0': 'Useful note' }, pace: 6 };
  for (const p of [progress, emptyProgress()]) assert.deepEqual(parseBackup(JSON.stringify({ version: 1, ...p })), p);
});

test('backup import restores exported capstone project notes', () => {
  const p = { ...emptyProgress(), notes: { capstone: 'Project decisions' } };
  assert.deepEqual(parseBackup(JSON.stringify({ version: 1, ...p })), p);
});

test('backup import rejects malformed or partial progress instead of repairing it', () => {
  const backup = { version: 1, ...emptyProgress() };
  for (const patch of [
    { version: 2 }, { completed: [7] }, { completed: ['java-9'] }, { completed: ['java-0', 'java-0'] },
    { milestones: ['9-9'] }, { quiz: [] }, { quiz: { java: [0, 3] } }, { quiz: { java: [1] } }, { quiz: { unknown: [1, 2] } },
    { notes: undefined }, { notes: [] }, { notes: { 'java-0': 7 } }, { notes: { 'java-0': 'x'.repeat(10001) } }, { notes: { unknown: 'Note' } },
    { pace: 7 }, { pace: '8' }
  ]) assert.throws(() => parseBackup(JSON.stringify({ ...backup, ...patch })));
  for (const value of ['{oops', 'null', '[]', '{"version":1,"completed":[],"quiz":{},"milestones":[]}']) assert.throws(() => parseBackup(value));
});
