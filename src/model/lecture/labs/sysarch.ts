import type {Collection} from './definitions.js'
import {bypass} from './sysarch-bypass.js'
import {priority} from './sysarch-lock.js'
import {clock} from './sysarch-clock.js'
import {train} from './sysarch-packets.js'
import {bus} from './sysarch-iic.js'

export const models:Collection={bypassmux:bypass,prioritylock:priority,clockpage:clock,packettrain:train,iicwrite:bus}
