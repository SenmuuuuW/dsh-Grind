/**
 * DSH-Grind 自己用哪个模型。没选就跟着 DSH 的默认模型。
 *
 * - 管新开的课、在上的课和看图认字。
 * - 在上的课用哪个，记在它自己的对话里。这里或者 DSH 的默认换过了，下一次叫导师时跟着换，不然原来的模型没额度了，整门课就卡住。
 *   只跟一次：他后来在那门课的对话里又自己换了，就用他换的，直到这里或者 DSH 的默认再变。所以每门课记着上次跟到哪个。
 * - 平时回答可以另选一档，马上生效：回答时由 `lecture/effort.ts` 换上，答完换回去。
 * - 选过的后来用不了，就说用不了，不悄悄换成别的：单独选一个的人，多半就是不想中途换。
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';
import { OwnModelSchema, PickSchema } from '../model/own-model.js';
const PATIENCE_MS = 4000;
/** DSH 自己的选择框里，这两家不列「不思考」（0.4 `client-ui-model-selection`）。这里跟它一致。 */
const NO_OFF = new Set(['deepseek-account', 'deepseek-official']);
export const pickOf = ({ provider, model, reasoningEffort }) => ({ provider, model, ...(reasoningEffort === undefined ? {} : { reasoningEffort }) });
export const same = (a, b) => a.provider === b.provider && a.model === b.model && a.reasoningEffort === b.reasoningEffort;
export const switchOf = (ctx, sessionId) => ctx.get('agents')?.get(sessionId)?.model;
const listed = (provider, reasoning) => (reasoning?.efforts ?? [])
    .filter((one) => one.id !== 'off' || !NO_OFF.has(provider) || reasoning?.defaultEffort === 'off').map((one) => ({ id: one.id, name: one.name ?? one.id }));
export class ModelGoneError extends Error {
    constructor() { super('the model chosen for DSH-Grind is not available'); }
}
/** 等一会儿。没等到、出了错，就用 `instead`。 */
export const soon = (work, instead) => Promise.race([work.catch(() => instead), new Promise((resolve) => { setTimeout(() => resolve(instead), PATIENCE_MS).unref(); })]);
export class OwnModels {
    ctx;
    dir;
    #own = null;
    /** 在上的每门课，上次跟到哪个。 */
    #followed = new Map();
    #saving = Promise.resolve();
    constructor(ctx, dir = join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'diagnostic-tutor')) {
        this.ctx = ctx;
        this.dir = dir;
    }
    async open() {
        // 收起插件时，等正在写的写完
        this.ctx.effect(() => () => this.#saving);
        const kept = async (name) => JSON.parse(await readFile(join(this.dir, name), 'utf8'));
        try {
            this.#own = OwnModelSchema.parse(await kept('model.json'));
        }
        catch { /* 还没选过 */ }
        try {
            for (const [id, one] of Object.entries(z.record(z.string(), PickSchema).parse(await kept('followed.json'))))
                this.#followed.set(id, one);
        }
        catch { /* 还没有在上的课 */ }
        return this;
    }
    get own() { return this.#own; }
    #service(name) { return this.ctx.get.call(this.ctx, name); }
    /** 新开一门课用哪个。没选过就没有，跟着 DSH。 */
    async forCourse() {
        if (!this.#own)
            return undefined;
        if (!await this.#look(this.#own))
            throw new ModelGoneError();
        return pickOf(this.#own);
    }
    /** 学习者另选过、这门课还没跟上的那个。没有就不用换。那一家这会儿没接上的先不跟，原来的还能用就接着用。 */
    newer(sessionId) {
        const next = this.#own ?? this.#service('agentDefaultModel')?.currentSelection();
        const last = this.#followed.get(sessionId) ?? switchOf(this.ctx, sessionId)?.current();
        if (!next || !last || same(next, last))
            return undefined;
        return this.#service('llm')?.listProviders().some(({ id }) => id === next.provider) ? pickOf(next) : undefined;
    }
    /** 要叫导师了：他另选过的，从这一次起用。头一回叫的，记下现在用的是哪个。 */
    follow(sessionId) {
        const model = switchOf(this.ctx, sessionId);
        const current = model?.current();
        if (!model || !current)
            return;
        const next = this.newer(sessionId);
        if (!next && this.#followed.has(sessionId))
            return;
        if (next && !same(next, current))
            model.select(next);
        this.#followed.set(sessionId, next ?? pickOf(current));
        this.#keep();
    }
    /** 这门课删掉了。 */
    forget(sessionId) { if (this.#followed.delete(sessionId))
        this.#keep(); }
    /** 存不下来不耽误上课，只是重开 DSH 以后会再跟一次。 */
    #keep() { this.#saving = this.#saving.then(() => this.#write('followed.json', Object.fromEntries(this.#followed))).catch(() => undefined); }
    async #write(name, value) {
        await mkdir(this.dir, { recursive: true, mode: 0o700 });
        const file = join(this.dir, name);
        await writeFile(`${file}.part`, JSON.stringify(value), { mode: 0o600 });
        await rename(`${file}.part`, file);
    }
    /** 这门课用的就是单独选的那个模型：平时回答用哪一档。没另选、用的是别的模型，就没有。 */
    answering({ provider, model }) {
        return this.#own?.provider === provider && this.#own.model === model ? this.#own.answerEffort : undefined;
    }
    /** `null` 是改回跟着 DSH。 */
    async pick(next) {
        const found = next && await this.#look(next);
        const answers = next?.answerEffort === undefined ? undefined : await this.#look({ ...next, reasoningEffort: next.answerEffort });
        if (next && (!found || (next.answerEffort !== undefined && !answers)))
            throw new ModelGoneError();
        const own = next && found ? { ...next, ...found, ...(answers?.effortName === undefined ? {} : { answerName: answers.effortName }) } : null;
        await this.#write('model.json', own);
        this.#own = own;
    }
    async choices() {
        const llm = this.#service('llm');
        const now = this.#service('agentDefaultModel')?.currentSelection();
        const own = this.#own;
        const [groups, dsh, found] = await Promise.all([
            Promise.all((llm?.listProviders() ?? []).map(async ({ id, name }) => ({ id, name: name ?? id, models: await this.#models(llm, id) }))),
            now && llm ? soon(llm.resolveModelInfo(now.provider, now.model), {}) : undefined,
            own ? this.#look(own) : undefined,
        ]);
        return { own, gone: own !== null && !found, dsh: now ? { name: dsh?.name ?? now.model } : null, groups: groups.filter(({ models }) => models.length > 0) };
    }
    async #models(llm, provider) {
        const models = await soon(llm.listModels(provider), []);
        return Promise.all(models.map(async ({ id, name }) => {
            const { reasoning } = await soon(llm.resolveModelInfo(provider, id), {});
            return { id, name: name ?? id, efforts: listed(provider, reasoning) };
        }));
    }
    /** 这个模型有哪几档推理等级，没选时用哪一档。 */
    async effortsOf({ provider, model }) {
        const llm = this.#service('llm');
        const reasoning = llm && (await soon(llm.resolveModelInfo(provider, model), {})).reasoning;
        return { efforts: listed(provider, reasoning), usual: reasoning?.defaultEffort };
    }
    /** 现在用得了就给出名字。清单一时问不到的不算用不了，真不行时模型那边会说。 */
    async #look({ provider, model, reasoningEffort }) {
        const llm = this.#service('llm');
        if (!llm?.listProviders().some(({ id }) => id === provider))
            return undefined;
        const [list, info] = await Promise.all([soon(llm.listModels(provider), []), soon(llm.resolveModelInfo(provider, model), undefined)]);
        const listed = list.find(({ id }) => id === model);
        if (list.length > 0 && !listed)
            return undefined;
        const effort = info?.reasoning?.efforts?.find(({ id }) => id === reasoningEffort);
        if (reasoningEffort !== undefined && info && !effort)
            return undefined;
        return { name: listed?.name ?? info?.name ?? model, ...(reasoningEffort === undefined ? {} : { effortName: effort?.name ?? reasoningEffort }) };
    }
}
//# sourceMappingURL=own-model.js.map