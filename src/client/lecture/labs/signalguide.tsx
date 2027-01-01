import type {ComponentType} from 'react'
import type {SceneProps} from './paper.js'
import {SignalGuide} from './signalguide-guide.js'
import {HalfRect} from './signalguide-half.js'
import {InvAmp} from './signalguide-inv.js'

export const views={halfrect:HalfRect,invamp:InvAmp,signalguide:SignalGuide} satisfies Record<string,ComponentType<SceneProps>>
