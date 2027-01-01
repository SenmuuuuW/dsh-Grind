/** JSON only. Object values are deliberately shallow, even inside a diagram. */
import { z } from 'zod';
import { domains, idPattern, fieldPattern } from './chalk/names.js';
const key = z.string().regex(idPattern);
const id = z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,31}$/);
const value = z.union([
    z.number(), z.string().max(256), z.boolean(), z.array(z.number()).max(128), z.array(z.string().max(96)).max(128),
    // 一头是数、一头是算式的范围，比如 [0,"2*T"]，只有拼图认
    z.array(z.union([z.number(), z.string().max(96)])).max(128),
]);
const safe = (row) => Object.keys(row).length <= 32 && Object.keys(row).every(k => fieldPattern.test(k));
const part = z.object({ id: key, kind: key }).catchall(value).refine(safe, 'Use short named fields on each part');
const change = z.object({ id: key }).catchall(value).refine(safe, 'Use short named properties');
const settings = {
    track: z.union([key, z.boolean()]).optional(),
    title: z.string().trim().min(1).max(96).optional(),
    // `m.root1`：素材里的一件
    focus: z.array(z.string().max(65).refine(name => name.split('.').length <= 2 && name.split('.').every(one => idPattern.test(one)), 'Use part ids')).max(80).optional(),
    at: z.number().min(0).max(10000).optional(),
    vars: z.array(z.strictObject({
        name: key, min: z.number(), max: z.number(), step: z.number().positive(), value: z.number(),
        label: z.string().trim().max(48).optional(), unit: z.string().trim().max(20).optional(),
    })).max(16).optional(),
};
export const ChalkSchema = z.strictObject({
    type: z.literal('chalk'), id, domain: z.enum(domains), parts: z.array(part).min(1).max(80), ...settings,
    guess: z.string().trim().min(1).max(90).optional(), example: z.boolean().optional(),
});
export const ReviseSchema = z.strictObject({
    type: z.literal('revise'), target: id, add: z.array(part).max(80).optional(), set: z.array(change).max(80).optional(),
    drop: z.array(key).max(80).optional(), compare: z.boolean().optional(), ...settings,
});
//# sourceMappingURL=chalk-schema.js.map