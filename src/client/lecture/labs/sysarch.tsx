import type {ComponentType} from 'react'
import type {SceneProps} from './paper.js'
import {Bypass} from './sysarch-bypass.js'
import {Lock} from './sysarch-lock.js'
import {PageClock} from './sysarch-clock.js'
import {Packets} from './sysarch-packets.js'
import {Iic} from './sysarch-iic.js'

export const views:Record<string,ComponentType<SceneProps>>={bypassmux:Bypass,prioritylock:Lock,clockpage:PageClock,packettrain:Packets,iicwrite:Iic}
