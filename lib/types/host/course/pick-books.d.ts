import type { CourseBook } from '../../model/book/types.js';
import type { Course, CourseView } from '../../model/course/types.js';
export type Choice = 'own' | 'find' | 'use' | 'skip' | 'revise';
export declare function pickBooks({ course, phase }: CourseView, choice: Choice, books?: CourseBook[], topic?: string): Partial<Course>;
//# sourceMappingURL=pick-books.d.ts.map