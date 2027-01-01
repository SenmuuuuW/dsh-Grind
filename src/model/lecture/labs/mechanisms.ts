import type {Collection} from './definitions.js'
import {slidercrank} from './mechanisms-crank.js'
import {jointtruss} from './mechanisms-truss.js'
import {shafttwist} from './mechanisms-shaft.js'
import {pitothead} from './mechanisms-pitot.js'

export const models={slidercrank,jointtruss,shafttwist,pitothead} satisfies Collection
