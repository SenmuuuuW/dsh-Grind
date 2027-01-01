/** Classroom examples of an undirected acquaintance graph.
 * A spoken negative records a non-edge. It never cancels separate affirmative
 * clauses and never goes through the compact "AB" edge-list reader. */
import type { Link } from './graph-read.js';
export type Contacts = {
    names: string[];
    links: Link[];
    absent: Link[];
    query: string;
    error?: string;
};
export declare const sharedFriend: (s: string) => boolean;
export declare function contacts(text: string, prior?: string[]): Contacts | undefined;
//# sourceMappingURL=graph-people.d.ts.map