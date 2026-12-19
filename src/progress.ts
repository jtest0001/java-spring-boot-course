export type Progress = { completed: string[]; quiz: Record<string, number[]>; milestones: string[]; notes: Record<string, string>; pace: number };
export const emptyProgress = (): Progress => ({ completed: [], quiz: {}, milestones: [], notes: {}, pace: 8 });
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
