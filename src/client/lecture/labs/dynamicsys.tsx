import type {ComponentType} from 'react'
import type {SceneProps} from './paper.js'
import {PidClamp} from './dynamicsys-pid.js'
import {FoldSum} from './dynamicsys-fold.js'
import {PulseConv} from './dynamicsys-pulse.js'
import {IQDecision} from './dynamicsys-iq.js'

export const views:Record<string,ComponentType<SceneProps>>={pidclamp:PidClamp,foldsum:FoldSum,pulseconv:PulseConv,iqdecision:IQDecision}
