import { bypass } from './sysarch-bypass.js';
import { priority } from './sysarch-lock.js';
import { clock } from './sysarch-clock.js';
import { train } from './sysarch-packets.js';
import { bus } from './sysarch-iic.js';
export const models = { bypassmux: bypass, prioritylock: priority, clockpage: clock, packettrain: train, iicwrite: bus };
//# sourceMappingURL=sysarch.js.map