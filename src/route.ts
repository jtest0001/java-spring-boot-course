import { modules, type Module } from './course.ts';
export type LessonRoute = { module: Module; index: number; tab: string };
export const pages = ['overview', 'path', 'compare', 'lifecycle', 'capstone', 'resources'];
export function readRoute(hash: string): { page: string; lesson: LessonRoute | null } {
  const [page, id, number, tab = 'lesson'] = hash.replace(/^#/, '').split('/');
  const module = modules.find(m => m.id === id);
  const index = Number(number) - 1;
  return {
    page: pages.includes(page) ? page : 'overview',
    lesson: page === 'path' && module && Number.isInteger(index) && index >= 0 && index < module.lessons.length && ['lesson', 'lab', 'quiz'].includes(tab)
      ? { module, index, tab } : null
  };
}
export const lessonHash = (lesson: LessonRoute) => `#path/${lesson.module.id}/${lesson.index + 1}/${lesson.tab}`;
