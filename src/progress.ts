import { milestoneGroups, modules } from './course.ts';

export type Progress = { completed: string[]; quiz: Record<string, number[]>; milestones: string[]; notes: Record<string, string>; pace: number };
export const progressKey = 'spring-path-progress-v1';
export const emptyProgress = (): Progress => ({ completed: [], quiz: {}, milestones: [], notes: {}, pace: 8 });
const paces = [4, 6, 8, 10];
export function parseProgress(value: string | null): Progress {
  if (!value) return emptyProgress();
  try {
    const p = JSON.parse(value);
    if (!p || typeof p !== 'object' || Array.isArray(p)) return emptyProgress();
    const strings = (x: unknown) => Array.isArray(x) ? [...new Set(x.filter((v): v is string => typeof v === 'string'))] : [];
    const quiz: Record<string, number[]> = {};
    const notes: Record<string, string> = {};
    if (p.quiz && typeof p.quiz === 'object') for (const [key, item] of Object.entries(p.quiz)) {
      if (key !== '__proto__' && key !== 'constructor' && key !== 'prototype' && Array.isArray(item) && moduleQuizzes.has(key) && item.length === moduleQuizzes.get(key)!.length && item.every((v, i) => Number.isInteger(v) && v >= 0 && v < moduleQuizzes.get(key)![i].options.length)) quiz[key] = item;
    }
    if (p.notes && typeof p.notes === 'object') for (const [key, item] of Object.entries(p.notes)) {
      if (typeof item === 'string' && key !== '__proto__') notes[key] = item.slice(0, 10000);
    }
    return { completed: strings(p.completed), milestones: strings(p.milestones), quiz, notes, pace: paces.includes(p.pace) ? p.pace : 8 };
  } catch { return emptyProgress(); }
}

const lessonIds = new Set(modules.flatMap(m => m.lessons.map((_, i) => `${m.id}-${i}`)));
const milestoneIds = new Set(milestoneGroups.flatMap((g, gi) => g.items.map((_, i) => `${gi}-${i}`)));
const moduleQuizzes = new Map(modules.map(m => [m.id, m.quiz]));
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const isIdList = (value: unknown, ids: Set<string>): value is string[] =>
  Array.isArray(value) && new Set(value).size === value.length && value.every(id => typeof id === 'string' && ids.has(id));

export function parseProgressBackup(value: string): Progress | null {
  try {
    const backup: unknown = JSON.parse(value);
    if (!isRecord(backup) || backup.version !== 1) return null;
    const { completed, milestones, quiz, notes, pace } = backup;
    if (!isIdList(completed, lessonIds) || !isIdList(milestones, milestoneIds) ||
      !isRecord(quiz) || !isRecord(notes) || typeof pace !== 'number' || !paces.includes(pace)) return null;
    const checkedQuiz: Progress['quiz'] = {};
    for (const [id, answers] of Object.entries(quiz)) {
      const questions = moduleQuizzes.get(id);
      if (!questions || !Array.isArray(answers) || answers.length !== questions.length ||
        !answers.every((answer, i) => Number.isInteger(answer) && answer >= 0 && answer < questions[i].options.length)) return null;
      checkedQuiz[id] = answers;
    }
    const checkedNotes: Progress['notes'] = {};
    for (const [id, note] of Object.entries(notes)) {
      if ((id !== 'capstone' && !lessonIds.has(id)) || typeof note !== 'string' || note.length > 10000) return null;
      checkedNotes[id] = note;
    }
    return { completed, milestones, quiz: checkedQuiz, notes: checkedNotes, pace };
  } catch { return null; }
}

export type ProgressUpdate = Progress | ((current: Progress) => Progress);

export function updateStoredProgress(storage: Pick<Storage, 'getItem' | 'setItem'>, update: ProgressUpdate, unsaved: Progress | null) {
  const progress = typeof update === 'function' ? update(unsaved ?? parseProgress(storage.getItem(progressKey))) : update;
  try {
    storage.setItem(progressKey, JSON.stringify(progress));
    return { progress, saved: true };
  } catch { return { progress, saved: false }; }
}

// Preserve the original strict import API while sharing v2 validation.
export function parseBackup(value: string): Progress {
  const progress = parseProgressBackup(value);
  if (!progress) throw new Error('Invalid Spring Path backup');
  return progress;
}
