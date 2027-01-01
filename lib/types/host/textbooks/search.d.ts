import type { Context } from '@deepseek-ai/cordis';
import type { Title } from '../../model/book/textbook.js';
import type { Course } from '../../model/course/types.js';
import { verify } from './verify.js';
type Result = {
    sources: {
        url: string;
    }[];
};
export type Search = (sessionId: string, query: string, signal: AbortSignal) => Promise<Result | undefined>;
/** 和当前导师同一预设、同一个搜索服务。不能在导师回合里搜，DSH 会把原问题放进 ori_question。 */
export declare function hostSearch(ctx: Context): Search;
/** 查询不拼接原话、文件名或任意模型输出。所有可发送的词都来自固定词表。 */
export declare function searchFor(course: Course): {
    topic: string;
    subject: "math" | "earth" | "physics" | "chem" | "bio" | "cs" | "stats";
    query: string;
} | undefined;
export type Outcome = {
    status: 'done' | 'unavailable' | 'empty' | 'failed';
    books: Title[];
};
export declare function findOnline(course: Course, search: Search | undefined, signal: AbortSignal, check?: typeof verify): Promise<Outcome>;
export {};
//# sourceMappingURL=search.d.ts.map