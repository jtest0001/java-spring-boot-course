import { milestoneGroups, modules } from './course.ts';

export type Progress = { completed: string[]; quiz: Record<string, number[]>; milestones: string[]; notes: Record<string, string>; pace: number };
export const emptyProgress = (): Progress => ({ completed: [], quiz: {}, milestones: [], notes: {}, pace: 8 });

const lessonIds = new Set(modules.flatMap(m => m.lessons.map((_, i) => `${m.id}-${i}`)));
const milestoneIds = new Set(milestoneGroups.flatMap((g, gi) => g.items.map((_, i) => `${gi}-${i}`)));
const quizSizes = new Map(modules.map(m => [m.id, m.quiz.length]));
const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const isIdList = (value: unknown, ids: Set<string>): value is string[] =>
  Array.isArray(value) && value.every(id => typeof id === 'string' && ids.has(id)) && new Set(value).size === value.length;
const isQuiz = (value: unknown): value is Progress['quiz'] =>
  isRecord(value) && Object.entries(value).every(([id, answers]) =>
    Array.isArray(answers) && answers.length === quizSizes.get(id) && answers.every(a => Number.isInteger(a) && a >= 0 && a <= 2));
const isNotes = (value: unknown): value is Progress['notes'] =>
  isRecord(value) && Object.entries(value).every(([id, note]) => (id === 'capstone' || lessonIds.has(id)) && typeof note === 'string' && note.length <= 10000);

export function parseBackup(text: string): Progress {
  const raw: unknown = JSON.parse(text);
  if (!isRecord(raw) || raw.version !== 1) throw new Error('Invalid backup version');
  const { completed, quiz, milestones, notes, pace } = raw;
  if (!isIdList(completed, lessonIds) || !isQuiz(quiz) || !isIdList(milestones, milestoneIds) ||
      !isNotes(notes) || typeof pace !== 'number' || ![4, 6, 8, 10].includes(pace)) throw new Error('Invalid backup progress');
  return { completed, quiz, milestones, notes, pace };
}

export function parseProgress(value: string | null): Progress {
  if (!value) return emptyProgress();
  try {
    const p = JSON.parse(value);
    if (!p || typeof p !== 'object' || Array.isArray(p)) return emptyProgress();
    const strings = (x: unknown) => Array.isArray(x) ? [...new Set(x.filter((v): v is string => typeof v === 'string'))] : [];
    const quiz: Record<string, number[]> = {};
    const notes: Record<string, string> = {};
    if (p.quiz && typeof p.quiz === 'object') for (const [key, item] of Object.entries(p.quiz)) {
      if (key !== '__proto__' && key !== 'constructor' && key !== 'prototype' && Array.isArray(item) && item.every(v => Number.isInteger(v) && v >= 0 && v <= 2)) quiz[key] = item;
    }
    if (p.notes && typeof p.notes === 'object') for (const [key, item] of Object.entries(p.notes)) {
      if (typeof item === 'string' && key !== '__proto__') notes[key] = item.slice(0, 10000);
    }
    return { completed: strings(p.completed), milestones: strings(p.milestones), quiz, notes, pace: [4, 6, 8, 10].includes(p.pace) ? p.pace : 8 };
  } catch { return emptyProgress(); }
}
