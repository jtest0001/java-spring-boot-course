import test from 'node:test';
import assert from 'node:assert/strict';
import { modules, phases, milestoneGroups } from '../src/course.ts';
import { comparisons, lifecycle } from '../src/labs.ts';
import { emptyProgress, parseProgress } from '../src/progress.ts';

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
