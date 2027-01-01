import type {Collection} from './definitions.js'
import {pidclamp} from './dynamicsys-pid.js'
import {foldsum} from './dynamicsys-fold.js'
import {pulseconv} from './dynamicsys-pulse.js'
import {iqdecision} from './dynamicsys-iq.js'

export const models:Collection={pidclamp,foldsum,pulseconv,iqdecision}
