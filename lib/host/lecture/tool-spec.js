import { z } from 'zod';
/** zod 定义转成宿主认识的参数格式。长度之类的细节宿主格式不带，执行时再用 zod 查一遍。 */
export function toSpec(schema) {
    const project = (node) => {
        const union = (node.oneOf ?? node.anyOf);
        if (union)
            return { oneOf: union.map(project) };
        if (node.type === 'object') {
            const required = new Set((node.required ?? []));
            const properties = {};
            for (const [key, child] of Object.entries((node.properties ?? {}))) {
                properties[key] = { ...project(child), ...(required.has(key) ? { required: true } : {}) };
            }
            return { type: 'object', additionalProperties: node.additionalProperties === true || typeof node.additionalProperties === 'object', properties };
        }
        if (node.type === 'array')
            return { type: 'array', items: project(node.items) };
        return {
            type: node.type ?? typeof node.const,
            ...(node.enum === undefined ? {} : { enum: node.enum }),
            ...(node.const === undefined ? {} : { const: node.const }),
        };
    };
    return project(z.toJSONSchema(schema));
}
/** 这一栏在格式里写成必填，让模型每次都想一想再填。只是写给它看：真的漏了照样收，不为这个退回。 */
export function expected(spec, ...[key, ...rest]) {
    const { properties } = spec;
    const [next, ...more] = rest;
    const inner = next === undefined ? { ...properties[key], required: true } : expected(properties[key], next, ...more);
    return { ...spec, properties: { ...properties, [key]: inner } };
}
/** 有的模型会把嵌套的对象写成 JSON 字符串，先还原再检查。 */
export function unwrap(value) {
    if (typeof value === 'string' && /^\s*[[{]/.test(value)) {
        try {
            return JSON.parse(value);
        }
        catch {
            return value;
        }
    }
    return value;
}
//# sourceMappingURL=tool-spec.js.map