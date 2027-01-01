import type { Course, Quiz } from '../../model/course/types.js';
import type { Work } from '../../model/course/work.js';
export declare const COURSE_DOMAIN = "dtcourse";
export declare const courseTables: {
    name: string;
    version: number;
    layout: "per-record";
    invalidRecords: "backup-and-skip";
    tables: {
        courses: import("@deepseek-ai/dsh-storage-domain").DomainTableSpec<string, Course>;
        quizzes: import("@deepseek-ai/dsh-storage-domain").DomainTableSpec<string, Quiz>;
        works: import("@deepseek-ai/dsh-storage-domain").DomainTableSpec<string, Work>;
    };
};
//# sourceMappingURL=tables.d.ts.map