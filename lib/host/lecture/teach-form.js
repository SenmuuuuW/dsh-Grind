/** Give the model the shape of a step before it has to choose among all the actions. */
import { parameterSchemaSpecToJsonSchema } from '@deepseek-ai/dsh-tools';
import { MAX_STEPS, StepSchema, TeachArgsSchema } from '../../model/lecture/schema.js';
import { expected, toSpec } from './tool-spec.js';
// DSH accepts only boolean additionalProperties. Keep the open part shape so misplaced
// actions can reach unpackDraft. The actual field constraints still live in chalk-schema.
const flat = 'Flat fields only. Use number, boolean, string (≤256), number[] or string[] (≤128 items, ≤96 chars each).';
function describe(node, notes) {
    const fields = node.properties;
    if (!fields)
        return;
    for (const [name, description] of Object.entries(notes)) {
        const field = fields[name];
        if (field)
            fields[name] = { description, ...field };
    }
}
export function teachParameters() {
    // 「这一节要让学生看见什么」写成必填，每次都想一想；漏了照样收
    const spec = expected(toSpec(TeachArgsSchema), 'card', 'see');
    const form = parameterSchemaSpecToJsonSchema(spec.properties);
    form.properties.repair = { type: 'string', description: 'Only after rejection. Copy the ticket and step numbers. Replace just those steps.' };
    describe(form, {
        kind: `lesson ≤${MAX_STEPS.lesson} steps. answer ≤${MAX_STEPS.answer} for a pending reply or hand, no ask.`,
        title: 'Title ≤60 chars.',
        steps: 'One part. Draw at first use. Keep givens, show conversions. Reuse visible IDs for follow-ups. Example shows syntax only.',
        replyTo: 'Copy pending reply IDs.',
        covers: '1-based points taught (1–8).',
        missed: '1-based points missed in writing.',
        lesson: 'Lesson ID from state.',
    });
    const card = form.properties.card?.properties;
    const terms = card?.words?.items;
    if (terms)
        describe(terms, {
            en: 'Required for Chinese terms.',
            plain: 'Beginners use it before naming it. Unless already named or direct/book, keep new terms out of the title, questions and first 4 steps. Defer names, never pad.',
        });
    const goals = card?.see?.items;
    if (goals)
        describe(goals, {
            with: 'Action type or exact model key.',
            id: 'Board id of the drawing.',
        });
    const steps = form.properties.steps;
    steps.examples = [[
            { say: 'For example, take stops A and B.', do: { type: 'chalk', id: 'g', domain: 'graph', example: true,
                    parts: [{ id: 'A', kind: 'vertex' }, { id: 'B', kind: 'vertex' }] } },
            { say: 'Link both ways.', do: { type: 'revise', target: 'g', add: [{ id: 'e', kind: 'edge', from: 'A', to: 'B' }] } },
            { say: 'Now only A to B.', do: { type: 'revise', target: 'g', set: [{ id: 'e', directed: true }] } },
            { say: 'What changed?', do: { type: 'ask', question: 'Can you still go from B to A?' } },
        ]];
    const step = steps.items;
    describe(step, {
        say: `1–3 sentences, ≤${StepSchema.shape.say.maxLength} chars. Math in $…$.`,
        do: 'One optional action per step as do.type. Never nest actions such as table or ask in parts. Fresh board id [A-Za-z][A-Za-z0-9_-]{0,31}. target reuses one.',
    });
    for (const action of step.properties.do.oneOf) {
        const type = action.properties?.type?.const;
        if ((type === 'chalk' || type === 'revise') && action.properties?.at)
            action.properties.at = { oneOf: [action.properties.at, { type: 'string' }] };
        switch (type) {
            case 'chalk':
                describe(action, {
                    domain: 'Follow domain kinds and units.',
                    parts: '1–80 parts. Unique id and domain kind. ' + flat,
                    focus: 'Local part IDs.',
                    at: '0-based. Default last.',
                    example: 'Only for your explicit example.',
                });
                break;
            case 'revise':
                describe(action, {
                    target: 'Existing chalk board id, never a part id.',
                    add: 'New local parts with id and kind. ' + flat,
                    set: 'Part id + edits. Omit kind. ' + flat,
                    drop: 'List every ID to remove, including incident links.',
                    at: 'Seconds with a clock or capacitor, else 0-based step. Or start, end, visit:n (BFS/DFS), settle:n (Dijkstra). n≥1. Omit to stay.',
                });
                break;
            case 'scene':
            case 'grow': {
                const list = action.properties?.[type === 'scene' ? 'parts' : 'add'];
                if (list?.items)
                    describe(list.items, { sides: 'Polygons only, 3–12. Omit for circles.' });
                break;
            }
            case 'physics':
                describe(action, {
                    model: 'Match setup, keys and units.',
                    guess: 'Only for a model listing “guess:”. Use ask for other questions.',
                });
                break;
            case 'light':
            case 'fill':
                describe(action, { row: '1-based row.', col: '1-based column.' });
                break;
            case 'ask':
                describe(action, {
                    question: 'Lesson final step only.',
                    point: '1-based point.',
                    replies: 'One reply per option in order, then a skip reply. Close both ask and step.',
                });
        }
    }
    return { ...form };
}
//# sourceMappingURL=teach-form.js.map