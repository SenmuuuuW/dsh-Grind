import { View as incline } from './incline.js'
import { View as catalyst } from './catalyst.js'
import { View as linear } from './linear.js'
import { View as sightline } from './sightline.js'
import { View as wave } from './wave.js'
import { View as chance } from './chance.js'
import { View as rig } from './rig.js'
import { View as phasor } from './phasor.js'
import { View as linked } from './linked.js'
import { View as algebra } from './algebra.js'
import { View as exchange } from './exchange.js'
import { View as flow } from './flow.js'
import { View as linkage } from './linkage.js'
import { View as quantum } from './quantum.js'
import { View as matter } from './matter.js'
import { View as signal } from './signal.js'
import { View as solid } from './solid.js'
import { View as graph } from './graph.js'
import { View as math } from './math.js'
import { View as circuit } from './circuit.js'
import { View as motion } from './motion.js'
import { View as kit } from './kit.js'
import type { ChalkDomain, ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import type { ComponentType } from 'react'

export const renderers:Partial<Record<ChalkDomain,ComponentType<ChalkViewProps>>> = {
  kit,
  motion,
  sightline,
  linear,
  catalyst,
  incline,
  wave,
  chance,
  rig,
  phasor,
  linked,
  algebra,
  exchange,
  flow,
  linkage,
  quantum,
  matter,
  signal,
  solid,
  graph,
  math,
  circuit,
}
