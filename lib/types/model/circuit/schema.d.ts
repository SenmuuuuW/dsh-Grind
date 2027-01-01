/** 宿主工具和题库使用同一个声明。学生端只读纯数据，不解析任意脚本或图片。 */
import { z } from 'zod';
import type { Circuit } from './plan.js';
export declare const CircuitSchema: z.ZodType<Circuit, Circuit>;
/** 学习者自己接到一半的：可能只剩一个电源。 */
export declare const OwnCircuitSchema: z.ZodObject<{
    wires: z.ZodOptional<z.ZodArray<z.ZodString>>;
    nodes: z.ZodOptional<z.ZodArray<z.ZodObject<{
        at: z.ZodString;
        name: z.ZodString;
    }, z.core.$strict>>>;
    find: z.ZodOptional<z.ZodObject<{
        id: z.ZodString;
        quantity: z.ZodEnum<{
            current: "current";
            voltage: "voltage";
            power: "power";
        }>;
    }, z.core.$strict>>;
    hide: z.ZodOptional<z.ZodString>;
    parts: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodEnum<{
            source: "source";
            resistor: "resistor";
            lamp: "lamp";
            switch: "switch";
            ammeter: "ammeter";
            voltmeter: "voltmeter";
        }>;
        a: z.ZodString;
        b: z.ZodString;
        value: z.ZodOptional<z.ZodNumber>;
        closed: z.ZodOptional<z.ZodBoolean>;
    }, z.core.$strict>>;
}, z.core.$strict>;
export declare const BoardCircuitSchema: z.ZodObject<{
    parts: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodEnum<{
            npn: "npn";
            pnp: "pnp";
            nmos: "nmos";
            pmos: "pmos";
            opamp: "opamp";
            capacitor: "capacitor";
            inductor: "inductor";
            diode: "diode";
            zener: "zener";
            led: "led";
            ac: "ac";
            current: "current";
            controlled: "controlled";
            source: "source";
            resistor: "resistor";
            lamp: "lamp";
            switch: "switch";
            ammeter: "ammeter";
            voltmeter: "voltmeter";
        }>;
        a: z.ZodString;
        b: z.ZodString;
        c: z.ZodOptional<z.ZodString>;
        value: z.ZodOptional<z.ZodNumber>;
        closed: z.ZodOptional<z.ZodBoolean>;
        note: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>>;
    wires: z.ZodOptional<z.ZodArray<z.ZodString>>;
    nodes: z.ZodOptional<z.ZodArray<z.ZodObject<{
        at: z.ZodString;
        name: z.ZodString;
    }, z.core.$strict>>>;
    ends: z.ZodOptional<z.ZodArray<z.ZodObject<{
        at: z.ZodString;
        is: z.ZodEnum<{
            ground: "ground";
            supply: "supply";
            in: "in";
            out: "out";
        }>;
        name: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>>>;
    find: z.ZodOptional<z.ZodObject<{
        id: z.ZodString;
        quantity: z.ZodEnum<{
            current: "current";
            voltage: "voltage";
            power: "power";
        }>;
    }, z.core.$strict>>;
    hide: z.ZodOptional<z.ZodString>;
}, z.core.$strict>;
//# sourceMappingURL=schema.d.ts.map