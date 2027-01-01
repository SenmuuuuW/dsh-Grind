import type {ComponentType} from 'react'
import {circuitry} from './paper.js'
import type {SceneProps} from './paper.js'
import {NetFold} from './benchwork-netfold.js'
import {NodeWalk} from './benchwork-nodewalk.js'
import {SourcePort} from './benchwork-sourceport.js'
import {CeScope} from './benchwork-cescope.js'
import {RectCap} from './benchwork-rectcap.js'
import {Kmap} from './benchwork-kmap.js'
import {GateHazard} from './benchwork-gatehazard.js'
import {ShiftChain} from './benchwork-shiftchain.js'
import {RippleCount} from './benchwork-ripplecount.js'

export const views:Record<string,ComponentType<SceneProps>>={netfold:NetFold,nodewalk:NodeWalk,sourceport:SourcePort,cescope:circuitry(CeScope),rectcap:RectCap,kmap:Kmap,gatehazard:GateHazard,shiftchain:ShiftChain,ripplecount:RippleCount}
