import type {ComponentType} from 'react'
import type {SceneProps} from './paper.js'
import {SliderCrank} from './mechanisms-crank.js'
import {JointTruss} from './mechanisms-truss.js'
import {ShaftTwist} from './mechanisms-shaft.js'
import {PitotHead} from './mechanisms-pitot.js'

export const views={slidercrank:SliderCrank,jointtruss:JointTruss,shafttwist:ShaftTwist,pitothead:PitotHead} satisfies Record<string,ComponentType<SceneProps>>
