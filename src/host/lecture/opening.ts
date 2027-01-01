/** A direct question at the start of a *new standalone lesson* can look like
 * an interruption to the tutor. Only the host can disambiguate this case.
 * Never reinterpret anything attached to an existing session or an answer
 * carrying a learner reference. Check again inside the serialized write. */
import type { TeachArgs } from '../../model/lecture/schema.js'
import type { LectureView } from '../../model/lecture/types.js'

export function untouchedBoard({lecture:l,segments}:LectureView):boolean {
  return !segments.length&&!l.background&&!l.cursor&&!l.hands?.length&&!l.handCount&&!l.raised&&!l.asked&&
    !l.question&&!l.point&&!l.mends&&!l.early&&!l.retells?.length&&!l.past?.length&&!l.from&&!l.want&&!l.heardTo
}

const question=/[?？]|怎么|为什么|怎样|能不能|如何|求解|哪[个条里种]|多少|请解释|\b(?:why|how|where|which|what|find|solve|explain)\b/i
const figures=new Set(['chalk','physics','circuit','schematic','molecule','plane','ray','diagram','timeline','bars','plot','scene'])
export function openingAnswer(view:LectureView,args:TeachArgs):boolean {
  if(args.kind!=='answer'||args.replyTo||args.correction||args.more||args.missed||args.replan||args.covers||
    args.lesson||args.last||!untouchedBoard(view)||!question.test(view.lecture.topic))return false
  if(args.steps.length<2||!args.steps.some(s=>s.do&&figures.has(s.do.type)))return false
  return !args.steps.some(({say,do:a})=>a?.type==='exam'||a?.type==='clip'||a?.type==='page'||
    /你刚才(?:圈|选|答|写|说)|你圈(?:住|的)|你的(?:选项|作答)|your (?:answer|choice|selection)|you (?:picked|circled|wrote)/i.test(say))
}

/** Formulas belong to the final notes (or a board action). Moving them into a
 * preparatory vocabulary list must not prevent a valid classroom drawing. */
export function cardWords(raw:unknown):unknown {
  if(!Array.isArray(raw))return raw
  return raw.map(entry=>{
    if(!entry||typeof entry!=='object'||Array.isArray(entry))return entry
    const {tex,...rest}=entry
    // A supplied compact gloss ("reader: …") can serve as the plain name.
    // Do not generate a definition for a word, or copy a technical formula.
    if(!('plain' in rest)&&typeof rest.word==='string'&&typeof rest.def==='string'){
      const gloss=rest.def.split(/[:：,，。;；(（]/)[0]?.trim()
      if(gloss&&gloss!==rest.word&&gloss.length<=44&&!/[$\\^={}]/.test(gloss))return {...rest,plain:gloss}
    }
    return typeof tex==='string'?rest:entry
  })
}
