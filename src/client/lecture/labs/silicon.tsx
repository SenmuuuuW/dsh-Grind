import type {ComponentType} from 'react'
import {circuitry} from './paper.js'
import type {SceneProps} from './paper.js'
import {Doping} from './silicon-doping.js'
import {PnField} from './silicon-pnfield.js'
import {MosTube} from './silicon-mostube.js'
import {BjtLoad} from './silicon-bjtload.js'
import {LogicCmos} from './silicon-logiccmos.js'

export const views:Record<string,ComponentType<SceneProps>>={doping:Doping,pnfield:PnField,mostube:circuitry(MosTube),bjtload:circuitry(BjtLoad),logiccmos:LogicCmos}
