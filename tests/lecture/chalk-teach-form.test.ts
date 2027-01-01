import { describe, expect, it } from 'vitest'
import { assertObjectJsonSchema, parameterSchemaSpecToJsonSchema, projectToolSchema, validateJsonSchemaValue } from '@deepseek-ai/dsh-tools'
import type { ParameterSchemaSpec } from '@deepseek-ai/dsh-tools'
import { teachParameters } from '../../src/host/lecture/teach-form.js'
import { expected, toSpec } from '../../src/host/lecture/tool-spec.js'
import { unpackDraft } from '../../src/host/lecture/unpack.js'
import { TeachArgsSchema } from '../../src/model/lecture/schema.js'
import { checkSteps } from '../../src/model/lecture/check.js'

function declared() {
  const { parameters } = projectToolSchema({
    name: 'whiteboard_teach', description: '', parameters: teachParameters(),
    output: { schema: {}, render: () => [] }, execute: async () => null,
  }, true)
  assertObjectJsonSchema(parameters)
  return parameters
}

describe('whiteboard_teach as projected by DSH', () => {
  it('keeps the previous wire constraints and all actions, with one small syntax guide', () => {
    const form = declared()
    const baseline = parameterSchemaSpecToJsonSchema((expected(toSpec(TeachArgsSchema), 'card', 'see') as { properties: ParameterSchemaSpec }).properties)
    const bare = JSON.stringify(form, (key, value) => key === 'description' || key === 'examples' ? undefined : value)
    const previous=JSON.parse(bare)
    const {repair}=previous.properties
    delete previous.properties.repair
    for(const action of previous.properties.steps.items.properties.do.oneOf){
      if(!['chalk','revise'].includes(action.properties.type.const))continue
      expect(action.properties.at.oneOf[1]).toEqual({type:'string'})
      action.properties.at=action.properties.at.oneOf[0]
    }
    expect(previous).toEqual(baseline)
    expect(repair).toEqual({type:'string'})
    expect(form.required).not.toContain('repair')
    expect(JSON.stringify(form).length - bare.length).toBeLessThan(3200)
    const steps = form.properties!.steps!.items!.properties!
    expect(form.properties!.kind!.description).toContain('answer')
    expect(form.properties!.covers!.description).toContain('1-based')
    expect(steps.say!.description).toContain('400')
    expect(steps.do!.description).toContain('do.type')
    const action = (name: string) => steps.do!.oneOf!.find(a => a.properties?.type?.const === name)!.properties!
    for (const field of [action('chalk').parts, action('revise').add, action('revise').set]) {
      expect(field!.description).toContain('number[] or string[]')
      expect(field!.items!.additionalProperties).toBe(true)
    }
    expect(action('revise').target!.description).toContain('board id')
    expect(action('fill').col!.description).toContain('1-based')
    expect(action('ask').question!.description).toContain('final step')
  })

  it('advertises a runnable sequence with real part edits and a separate question', () => {
    const form = declared()
    const examples = form.properties!.steps!.examples
    if (!Array.isArray(examples)) throw new Error('Missing steps example')
    const draft = { kind: 'lesson', title: 'Connections', steps: examples[0] }
    expect(validateJsonSchemaValue(form, draft)).toEqual([])
    const { steps } = TeachArgsSchema.parse(draft)
    expect(steps.map(s => s.do?.type)).toEqual(['chalk', 'revise', 'revise', 'ask'])
    expect(checkSteps({ kind: 'lesson', steps, onBoard: new Map(), checkTex: () => null })).toEqual([])
  })

  it('allows a recoverable nested board action to reach the host but refuses arbitrary nested data there', () => {
    const part = { id: 't', kind: 'table', rows: [['x', 'y'], ['1', '2']] }
    const draft = { kind: 'lesson', title: '数表', steps: [
      { say: '看一组数。', do: { type: 'chalk', id: 'frame', domain: 'math', parts: [part] } },
    ] }
    expect(validateJsonSchemaValue(declared(), draft)).toEqual([])
    expect(TeachArgsSchema.safeParse(draft).success).toBe(false)
    expect(TeachArgsSchema.parse(unpackDraft(draft)).steps[0]!.do?.type).toBe('table')
    const bad = { ...draft, steps: [{ say: '其它。', do: { ...draft.steps[0]!.do, parts: [{ ...part, extra: {} }] } }] }
    expect(TeachArgsSchema.safeParse(unpackDraft(bad)).success).toBe(false)
  })
})

import { mendAction } from '../../src/host/lecture/mend.js'
import { resolveEdits } from '../../src/host/lecture/board-references.js'
import type { Chalk, Step } from '../../src/model/lecture/types.js'

it('edits exact visible parts, never an invented target, a reserved ID, or the first of two matches',()=>{
  const g:Chalk={type:'chalk',domain:'graph',id:'town',parts:[
    {kind:'vertex',id:'N'},{kind:'vertex',id:'S'},{kind:'edge',id:'road',from:'N',to:'S',weight:7},
  ]}
  const steps:Step[]=[{say:'路程缩短。',do:{type:'revise',target:'road',set:[{id:'road',kind:'edge',weight:5}]}}]
  const run=(boards:Chalk[],ids:string[]=[])=>resolveEdits(steps,new Map(boards.map(a=>[a.id,a])),new Set(ids))
  expect(run([g]).steps[0]?.do).toEqual({type:'revise',target:'town',set:[{id:'road',weight:5}]})
  expect(run([g,{...g,id:'other'}]).details).toEqual([])
  expect(run([g],['road']).details).toEqual([])
  expect(run([]).details).toEqual([])
  expect(steps[0]?.do).toMatchObject({target:'road',set:[{kind:'edge'}]})
  expect(g.parts[2]?.weight).toBe(7)
  expect(mendAction({type:'revise',id:'town',set:{road:{weight:3.75}}})).toEqual(
    {type:'revise',target:'town',set:[{id:'road',weight:3.75}]})
  expect(mendAction({type:'chalk',id:'g',domain:'graph',parts:[{type:'vertex',id:'000'}]}))
    .toMatchObject({parts:[{kind:'vertex',id:'000'}]})
})
