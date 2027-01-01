/** 力学的素材。所有的力箭头共用一把尺，长短可以直接比。 */
import { num, p } from './kit-parts.js';
import { material } from './kit-types.js';
const G = num(9.8, 1, 30, ['重力加速度 g', 'g'], { step: 0.1, unit: 'm/s²', opt: true });
export const FORCE = [
    material({
        name: 'free-body', title: ['受力图', 'Free-body diagram'], course: 'mechanics',
        cue: /受力分析|受力图|合力|共点力|受力平衡|力的合成|力的分解|free-body|resultant|net force|equilibrium of forces/i,
        shows: 'one body with every force on it, to a common scale. The last step adds the resultant',
        inputs: { body: { value: '物体', en: 'block', opt: true, is: 'what the body is' }, names: { value: ['G', 'N', 'F'], most: 6, is: 'one name for each force' }, sizes: { value: [20, 20, 8], most: 6, is: 'sizes in N' }, angles: { value: [-90, 90, 0], most: 6, is: 'degrees: 0 right, 90 up, -90 down' } }, end: 1,
        check: ({ names, sizes, angles }) => (names.length !== sizes.length || sizes.length !== angles.length ? 'names, sizes and angles need the same number of entries' : undefined),
        parts: ({ body, names, sizes, angles }, z) => {
            const x = sizes.reduce((sum, v, i) => sum + v * Math.cos(angles[i] * Math.PI / 180), 0), y = sizes.reduce((sum, v, i) => sum + v * Math.sin(angles[i] * Math.PI / 180), 0), all = Math.hypot(x, y), zero = all < 1e-6 * Math.max(1, ...sizes);
            return [
                p('space', 'sheet', { x: [-1.6, 1.6], y: [-1.2, 1.2] }),
                p('box', 'body', { x: 0, y: 0, w: 1.2, h: 0.8, text: body, tone: 'ink', fill: true }),
                ...names.map((name, i) => { const way = angles[i] * Math.PI / 180, reach = Math.min(Math.abs(Math.cos(way)) > 1e-6 ? 0.6 / Math.abs(Math.cos(way)) : 9, Math.abs(Math.sin(way)) > 1e-6 ? 0.4 / Math.abs(Math.sin(way)) : 9); return p('force', 'f' + String(i), { x: reach * Math.cos(way), y: reach * Math.sin(way), size: sizes[i], angle: angles[i], text: name + ' = {' + String(sizes[i]) + '} N', tone: i === 0 ? 'blue' : i === 1 ? 'violet' : 'green' }); }),
                ...(zero ? [p('text', 'none', { x: 0, y: -1.05, text: z('合力为 0', 'they cancel: resultant 0'), tone: 'hot', show: 1, secret: true })] : [p('force', 'net', { x: 0.62 * x / all - 0.24 * y / all, y: 0.42 * y / all + 0.24 * x / all, size: all, angle: Math.atan2(y, x) * 180 / Math.PI, text: z('合力 ', 'net ') + '{' + String(Number(all.toPrecision(5))) + '} N', tone: 'hot', dash: true, show: 1, secret: true })]),
                p('read', 'net', { is: zero ? 0 : all, text: z('合力', 'resultant'), unit: 'N', show: 1, ask: true }),
            ];
        },
    }),
    material({
        name: 'lift-scale', title: ['超重和失重', 'Apparent weight in a lift'], course: 'mechanics',
        cue: /超重|失重|电梯|体重秤|台秤|apparent weight|weightless|elevator|\blift\b.{0,20}scale/i,
        shows: 'somebody on a scale in a lift: gravity stays the same, the push of the scale changes with the acceleration, and the scale shows that push',
        inputs: { m: num(60, 1, 200, ['质量 m', 'mass m'], { step: 1, unit: 'kg' }), g: G, a: num(2, -10, 10, ['加速度 a（向上为正）', 'acceleration a (up +)'], { step: 0.5, unit: 'm/s²' }) },
        check: ({ a, g }) => (a < -g - 1e-9 ? 'below −g the person leaves the scale, so there is no reading' : undefined),
        parts: ({ a }, z) => [
            p('space', 'sheet', { x: [-2.4, 3.1], y: [-1.6, 2.2] }),
            p('box', 'cabin', { x: 0, y: 0.3, w: 4.2, h: 3.5, square: true, tone: 'ink' }), p('box', 'scale', { x: 0, y: -1.22, w: 1.7, h: 0.3, tone: 'green', fill: true }),
            p('thing', 'who', { what: 'person', x: 0, y: -0.18, size: 2.6 }),
            p('force', 'G', { x: 1.15, y: 1.35, size: 'm*g', angle: -90, text: 'G = {m*g} N' }), p('force', 'N', { x: -1.15, y: -0.85, size: 'm*(g+a)', angle: 90, text: 'N = {m*(g+a)} N', tone: 'hot' }),
            ...(a === 0 ? [p('text', 'steady', { x: 2.8, y: 0.4, text: 'a = 0', tone: 'green' })] : [p('arrow', 'motion', { x: 2.9, y: a > 0 ? -0.5 : 1.1, x2: 2.9, y2: a > 0 ? 1.1 : -0.5, text: 'a = {abs(a)}', tone: 'green' })]),
            p('read', 'N', { is: 'm*(g+a)', text: z('秤的示数', 'the scale shows'), unit: 'N', ask: true }), p('read', 'G', { is: 'm*g', text: z('重力', 'gravity'), unit: 'N' }),
        ],
    }),
    material({
        name: 'river-boat', title: ['小船过河', 'Crossing a river'], course: 'mechanics',
        cue: /小船(?:过|渡)河|渡河|过河.{0,8}(?:速度|最短)|运动的合成与分解|水流速度|river crossing|boat.{0,24}(?:river|current)|current.{0,24}boat/i,
        shows: 'the boat heads one way, the water carries it sideways, and the sum of the two velocities is the way it really goes. Turn the heading to cross fastest or straight across',
        inputs: { boat: num(4, 0.5, 20, ['船速', 'boat speed'], { step: 0.5, unit: 'm/s' }), flow: num(3, 0, 20, ['水速', 'current'], { step: 0.5, unit: 'm/s' }), width: num(100, 10, 1000, ['河宽', 'width'], { step: 10, unit: 'm' }), angle: num(90, 10, 170, ['船头方向（90 正对岸）', 'heading (90 = straight across)'], { step: 1, unit: '°' }) },
        parts: ({ boat, flow, width, angle }, z) => {
            const U = 3, vx = flow + boat * Math.cos(angle * Math.PI / 180), vy = boat * Math.sin(angle * Math.PI / 180), k = 0.62 * U / Math.max(boat, flow, Math.hypot(vx, vy)), drift = vx / vy * U;
            const right = Math.min(4 * U, Math.max(1.3 * U, drift + 0.8)), left = Math.max(-3 * U, Math.min(-0.8 * U, drift - 0.8)), K = String(k), land = '3*(flow+boat*cosd(angle))/(boat*sind(angle))';
            /** 船身：头朝着开的方向。 */
            const hull = [[0.42, 0], [0.2, 0.15], [-0.32, 0.15], [-0.32, -0.15], [0.2, -0.15]].map(([u, v]) => { const c = Math.cos(angle * Math.PI / 180), s = Math.sin(angle * Math.PI / 180); return (u * c - v * s).toFixed(3) + ',' + (u * s + v * c).toFixed(3); });
            return [
                p('space', 'river', { x: [left, right], y: [-0.35, U + 0.35] }),
                p('area', 'water', { y: U, from: left, to: right }), p('line', 'near', { x: left, y: 0, x2: right, y2: 0, tone: 'ink', thick: true }), p('line', 'far', { x: left, y: U, x2: right, y2: U, tone: 'ink', thick: true }),
                p('line', 'path', { x: 0, y: 0, x2: land, y2: U, dash: true, tone: 'hot' }),
                p('poly', 'hull', { points: hull, fill: true, tone: 'green' }),
                p('arrow', 'boat', { x: 0, y: 0, x2: K + '*boat*cosd(angle)', y2: K + '*boat*sind(angle)', text: z('船 ', 'boat ') + '{boat}', tone: 'green', thick: true }),
                ...(flow > 0 ? [p('arrow', 'flow', { x: 0, y: 0, x2: K + '*flow', y2: 0, text: z('水 ', 'water ') + '{flow}', tone: 'violet', thick: true })] : []),
                p('arrow', 'sum', { x: 0, y: 0, x2: K + '*(flow+boat*cosd(angle))', y2: K + '*boat*sind(angle)', text: z('合 ', 'sum ') + '{hypot(flow+boat*cosd(angle),boat*sind(angle))}', tone: 'hot', thick: true, secret: true }),
                p('dot', 'land', { x: land, y: U, tone: 'hot' }),
                p('read', 'time', { is: 'width/(boat*sind(angle))', text: z('过河时间', 'time to cross'), unit: 's', ask: true }), p('read', 'drift', { is: 'width*(flow+boat*cosd(angle))/(boat*sind(angle))', text: z('漂到下游', 'carried downstream'), unit: 'm' }),
            ];
        },
    }),
    material({
        name: 'projectile', title: ['抛体运动', 'Projectile motion'], course: 'mechanics',
        cue: /平抛|斜抛|抛体|抛物运动|水平[^。，]{0,8}(?:扔|抛|丢|飞)出|projectile|thrown (?:horizontally|at an angle)/i,
        shows: 'the path of a thrown body with its velocity split into a level part that never changes and an upright part that gravity changes. Drag the body along the path',
        inputs: { v: num(10, 1, 100, ['初速度', 'launch speed'], { step: 1, unit: 'm/s' }), angle: num(0, -60, 85, ['抛出角度（0 是平抛）', 'launch angle (0 = level)'], { step: 5, unit: '°' }), h: num(5, 0, 200, ['抛出高度', 'launch height'], { step: 1, unit: 'm' }), g: G, t: num(0.5, 0, 30, ['看第几秒', 'time shown'], { step: 0.05, unit: 's', opt: true }) },
        check: ({ h, angle }) => (h === 0 && angle <= 0 ? 'from height 0 the angle has to be above 0' : undefined),
        parts: ({ v, angle, h, g }, z) => {
            const vy = v * Math.sin(angle * Math.PI / 180), T = (vy + Math.sqrt(vy * vy + 2 * g * h)) / g, X = v * Math.cos(angle * Math.PI / 180) * T, top = h + Math.max(0, vy) ** 2 / (2 * g), S = Math.max(X, top), k = 0.24 * S / Math.max(v, Math.abs(vy - g * T));
            return [
                p('let', 's', { is: 'min(t,' + String(T) + ')' }), p('let', 'vx', { is: 'v*cosd(angle)' }), p('let', 'vy', { is: 'v*sind(angle)-g*s' }), p('let', 'px', { is: 'vx*s' }), p('let', 'py', { is: 'h+v*sind(angle)*s-g*s^2/2' }),
                p('axes', 'field', { x: [0, S * 1.2], y: [0, Math.max(top * 1.15, S * 0.5)], equal: true, xLabel: 'x / m', yLabel: 'y / m' }),
                p('curve', 'path', { x: 'v*cosd(angle)*t', y: 'h+v*sind(angle)*t-g*t^2/2', t: [0, T], thick: true }),
                p('arrow', 'level', { x: 'px', y: 'py', x2: 'px+vx*' + String(k), y2: 'py', text: 'v_x = {vx}', tone: 'green' }), p('arrow', 'upright', { x: 'px', y: 'py', x2: 'px', y2: 'py+vy*' + String(k), text: 'v_y = {vy}', tone: 'violet' }),
                p('dot', 'body', { x: 'v*cosd(angle)*s', y: 'h+v*sind(angle)*s-g*s^2/2', tone: 'hot', move: ['t'] }),
                p('read', 'T', { is: T, text: z('落地用时', 'time to land'), unit: 's', ask: true }), p('read', 'X', { is: X, text: z('水平飞多远', 'level distance'), unit: 'm' }),
            ];
        },
    }),
    material({
        name: 'speed-time', title: ['速度—时间图', 'Speed–time graph'], course: 'mechanics',
        cue: /匀变速|匀加速|匀减速|v\s*[-—–]\s*t\s*图|速度.{0,3}时间图|自由落体|uniform(?:ly)? accelerat|velocity.time graph|speed.time graph|constant acceleration/i,
        shows: 'speed against time as a straight line: its slope is the acceleration and the area under it is the distance',
        inputs: { v0: num(2, -40, 40, ['初速度', 'starting speed'], { step: 1, unit: 'm/s' }), a: num(1.5, -10, 10, ['加速度', 'acceleration'], { step: 0.5, unit: 'm/s²' }), t: num(4, 0.5, 60, ['时间', 'time'], { step: 0.5, unit: 's' }) },
        parts: ({ v0, a, t }, z) => {
            const end = v0 + a * t, low = Math.min(0, v0, end), high = Math.max(0, v0, end), pad = (high - low || 1) * 0.18;
            return [
                p('axes', 'plane', { x: [0, t * 1.2], y: [low < 0 ? low - pad : 0, high + pad], xLabel: 't / s', yLabel: 'v / (m/s)' }),
                p('area', 'way', { y: 'v0+a*x', from: 0, to: 't', tone: 'hot' }), p('curve', 'speed', { y: 'v0+a*x', from: 0, to: 't', thick: true }),
                p('dot', 'first', { x: 0, y: 'v0', text: 'v_0 = {v0}', hollow: true, tone: 'ink', move: ['v0'] }), p('dot', 'last', { x: 't', y: 'v0+a*t', text: 'v = {v0+a*t}', tone: 'ink', hollow: true, move: ['t'] }),
                p('read', 's', { is: 'v0*t+a*t^2/2', text: z('位移（面积）', 'displacement (area)'), unit: 'm', ask: true }), p('read', 'v', { is: 'v0+a*t', text: z('末速度', 'final speed'), unit: 'm/s' }),
            ];
        },
    }),
    material({
        name: 'lever', title: ['杠杆和力臂', 'Lever'], course: 'mechanics',
        cue: /杠杆|力臂|力矩|支点|lever|moment arm|torque|fulcrum/i,
        shows: 'a lever on its pivot: force times arm is the same on both sides. Move the right load and see what force it takes',
        inputs: { f1: num(30, 1, 500, ['左边的力', 'left force'], { step: 1, unit: 'N' }), l1: num(2, 0.5, 10, ['左力臂', 'left arm'], { step: 0.5, unit: 'm' }), l2: num(3, 0.5, 10, ['右力臂', 'right arm'], { step: 0.5, unit: 'm' }) },
        parts: ({ l1, l2 }, z) => {
            const s = Math.max(l1, l2);
            return [
                p('space', 'sheet', { x: [-s * 1.1, s * 1.1], y: [-s * 0.42, s * 0.34] }),
                p('poly', 'pivot', { points: ['0,0', String(-s * 0.09) + ',' + String(-s * 0.17), String(s * 0.09) + ',' + String(-s * 0.17)], fill: true, tone: 'ink' }), p('line', 'bar', { x: '-l1', y: 0, x2: 'l2', y2: 0, tone: 'ink', thick: true }),
                p('dim', 'arm1', { x: '-l1', y: s * 0.13, x2: 0, y2: s * 0.13, text: '{l1} m', tone: 'muted' }), p('dim', 'arm2', { x: 0, y: s * 0.13, x2: 'l2', y2: s * 0.13, text: '{l2} m', tone: 'muted' }),
                p('force', 'F1', { x: '-l1', y: 0, size: 'f1', angle: -90, text: 'F_1 = {f1} N' }), p('force', 'F2', { x: 'l2', y: 0, size: 'f1*l1/l2', angle: -90, text: 'F_2 = {f1*l1/l2} N', tone: 'hot', secret: true }),
                p('dot', 'end', { x: 'l2', y: 0, hollow: true, tone: 'hot', move: ['l2'] }),
                p('read', 'F2', { is: 'f1*l1/l2', text: 'F_2', unit: 'N', ask: true }), p('read', 'M', { is: 'f1*l1', text: z('每边的力 × 力臂', 'force × arm on each side'), unit: 'N·m' }),
            ];
        },
    }),
    material({
        name: 'circle-motion', title: ['匀速圆周运动', 'Uniform circular motion'], course: 'mechanics',
        cue: /圆周运动|向心力|向心加速度|circular motion|centripetal/i,
        shows: 'a body going round: its velocity along the tangent and the inward force that keeps turning it',
        inputs: { m: num(1, 0.1, 100, ['质量', 'mass'], { step: 0.1, unit: 'kg' }), v: num(4, 0.5, 50, ['速率', 'speed'], { step: 0.5, unit: 'm/s' }), r: num(2, 0.5, 50, ['半径', 'radius'], { step: 0.5, unit: 'm' }) },
        parts: (_, z) => [
            p('space', 'sheet', { x: ['-r*1.5', 'r*1.7'], y: ['-r*1.15', 'r*1.5'] }),
            p('circle', 'track', { x: 0, y: 0, r: 'r', dash: true }), p('dot', 'centre', { x: 0, y: 0, tone: 'ink', text: 'O', side: 'below' }),
            p('line', 'radius', { x: 0, y: 0, x2: '-r*0.6', y2: '-r*0.8', text: 'r = {r} m', tone: 'muted' }),
            p('arrow', 'v', { x: 'r*0.8', y: 'r*0.6', x2: 'r*0.38', y2: 'r*1.16', text: 'v = {v} m/s', tone: 'green', thick: true }), p('arrow', 'F', { x: 'r*0.8', y: 'r*0.6', x2: 'r*0.28', y2: 'r*0.21', text: 'F', tone: 'hot', thick: true }),
            p('dot', 'body', { x: 'r*0.8', y: 'r*0.6', tone: 'ink' }),
            p('read', 'F', { is: 'm*v^2/r', text: z('向心力 F', 'centripetal force F'), unit: 'N', ask: true }), p('read', 'a', { is: 'v^2/r', text: z('向心加速度', 'centripetal acceleration'), unit: 'm/s²' }), p('read', 'T', { is: '2*pi*r/v', text: z('转一圈', 'one turn'), unit: 's' }),
        ],
    }),
];
//# sourceMappingURL=kit-force.js.map