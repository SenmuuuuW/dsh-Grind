import { engine as linear, conflict as linearConflict } from './linear.js';
import { engine as incline, conflict as inclineConflict } from './incline.js';
import { engine as catalyst, conflict as catalystConflict } from './catalyst.js';
import { engine as sightline, conflict as sightlineConflict } from './sightline.js';
import { engine as wave, conflict as waveConflict } from './wave.js';
import { engine as chance, conflict as chanceConflict } from './chance.js';
import { engine as rig, conflict as rigConflict } from './rig.js';
import { engine as phasor, conflict as phasorConflict } from './phasor.js';
import { engine as linked } from './linked.js';
import { engine as algebra, conflict as algebraConflict } from './algebra.js';
import { engine as exchange, conflict as exchangeConflict } from './exchange.js';
import { engine as flow, conflict as flowConflict } from './flow.js';
import { engine as linkage, conflict as linkageConflict } from './linkage.js';
import { engine as quantum, conflict as quantumConflict } from './quantum.js';
import { engine as matter, conflict as matterConflict } from './matter.js';
import { engine as signal, conflict as signalConflict } from './signal.js';
import { engine as solid, conflict as solidConflict } from './solid.js';
import { engine as graph, conflict as graphConflict } from './graph.js';
import { engine as math, conflict as mathConflict } from './math.js';
import { engine as circuit, conflict as circuitConflict } from './circuit.js';
import { engine as motion } from './motion.js';
import { engine as kit } from './kit.js';
export const engines = [
    kit,
    motion,
    { ...linear, conflict: linearConflict },
    { ...sightline, conflict: sightlineConflict },
    { ...catalyst, conflict: catalystConflict },
    { ...incline, conflict: inclineConflict },
    { ...wave, conflict: waveConflict },
    { ...chance, conflict: chanceConflict },
    { ...rig, conflict: rigConflict },
    { ...phasor, conflict: phasorConflict },
    linked,
    { ...algebra, conflict: algebraConflict },
    { ...exchange, conflict: exchangeConflict },
    { ...flow, conflict: flowConflict },
    { ...linkage, conflict: linkageConflict },
    { ...quantum, conflict: quantumConflict },
    { ...matter, conflict: matterConflict },
    { ...signal, conflict: signalConflict },
    { ...solid, conflict: solidConflict },
    { ...graph, conflict: graphConflict },
    { ...math, conflict: mathConflict },
    { ...circuit, conflict: circuitConflict },
];
export const engineOf = (domain) => engines.find(engine => engine.domain === domain);
//# sourceMappingURL=registry.js.map