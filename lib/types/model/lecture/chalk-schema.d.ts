/** JSON only. Object values are deliberately shallow, even inside a diagram. */
import { z } from 'zod';
export declare const ChalkSchema: z.ZodObject<{
    guess: z.ZodOptional<z.ZodString>;
    example: z.ZodOptional<z.ZodBoolean>;
    track: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodBoolean]>>;
    title: z.ZodOptional<z.ZodString>;
    focus: z.ZodOptional<z.ZodArray<z.ZodString>>;
    at: z.ZodOptional<z.ZodNumber>;
    vars: z.ZodOptional<z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        min: z.ZodNumber;
        max: z.ZodNumber;
        step: z.ZodNumber;
        value: z.ZodNumber;
        label: z.ZodOptional<z.ZodString>;
        unit: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>>>;
    type: z.ZodLiteral<"chalk">;
    id: z.ZodString;
    domain: z.ZodEnum<{
        graph: "graph";
        math: "math";
        circuit: "circuit";
        motion: "motion";
        signal: "signal";
        matter: "matter";
        solid: "solid";
        flow: "flow";
        quantum: "quantum";
        linkage: "linkage";
        algebra: "algebra";
        phasor: "phasor";
        exchange: "exchange";
        chance: "chance";
        wave: "wave";
        rig: "rig";
        incline: "incline";
        catalyst: "catalyst";
        sightline: "sightline";
        linear: "linear";
        linked: "linked";
        kit: "kit";
    }>;
    parts: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodString;
    }, z.core.$catchall<z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean, z.ZodArray<z.ZodNumber>, z.ZodArray<z.ZodString>, z.ZodArray<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>]>>>>;
}, z.core.$strict>;
export declare const ReviseSchema: z.ZodObject<{
    track: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodBoolean]>>;
    title: z.ZodOptional<z.ZodString>;
    focus: z.ZodOptional<z.ZodArray<z.ZodString>>;
    at: z.ZodOptional<z.ZodNumber>;
    vars: z.ZodOptional<z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        min: z.ZodNumber;
        max: z.ZodNumber;
        step: z.ZodNumber;
        value: z.ZodNumber;
        label: z.ZodOptional<z.ZodString>;
        unit: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>>>;
    type: z.ZodLiteral<"revise">;
    target: z.ZodString;
    add: z.ZodOptional<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodString;
    }, z.core.$catchall<z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean, z.ZodArray<z.ZodNumber>, z.ZodArray<z.ZodString>, z.ZodArray<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>]>>>>>;
    set: z.ZodOptional<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
    }, z.core.$catchall<z.ZodUnion<readonly [z.ZodNumber, z.ZodString, z.ZodBoolean, z.ZodArray<z.ZodNumber>, z.ZodArray<z.ZodString>, z.ZodArray<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>]>>>>>;
    drop: z.ZodOptional<z.ZodArray<z.ZodString>>;
    compare: z.ZodOptional<z.ZodBoolean>;
}, z.core.$strict>;
//# sourceMappingURL=chalk-schema.d.ts.map