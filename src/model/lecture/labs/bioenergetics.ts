import type { Collection } from './definitions.js'
import { atpcoupling, glycolysis } from './bioenergetics-transfer.js'
import { citriccycle } from './bioenergetics-cycle.js'
import { respchain } from './bioenergetics-chain.js'
import { atprotor } from './bioenergetics-rotor.js'

export const models: Collection = {
  atpcoupling: atpcoupling,
  glycolysis: glycolysis,
  citriccycle: citriccycle,
  respchain: respchain,
  atprotor: atprotor,
}
