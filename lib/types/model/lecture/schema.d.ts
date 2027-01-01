import { z } from 'zod';
import type { Circled, Lecture, Segment, ToldLine } from './types.js';
export declare const SAFE_KEY: RegExp;
export declare const LAB_INPUTS = 12;
export declare const ActionSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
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
}, z.core.$strict>, z.ZodObject<{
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
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"write">;
    id: z.ZodString;
    text: z.ZodString;
    style: z.ZodOptional<z.ZodEnum<{
        key: "key";
        example: "example";
        careful: "careful";
    }>>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"derive">;
    id: z.ZodString;
    lines: z.ZodArray<z.ZodObject<{
        tex: z.ZodString;
        why: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"mark">;
    target: z.ZodString;
    snippet: z.ZodString;
    style: z.ZodEnum<{
        circle: "circle";
        highlight: "highlight";
        underline: "underline";
    }>;
    note: z.ZodOptional<z.ZodString>;
    area: z.ZodOptional<z.ZodObject<{
        x: z.ZodNumber;
        y: z.ZodNumber;
        w: z.ZodNumber;
        h: z.ZodNumber;
    }, z.core.$strict>>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"cross">;
    target: z.ZodString;
    snippet: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"diagram">;
    id: z.ZodString;
    nodes: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        label: z.ZodString;
        row: z.ZodNumber;
        col: z.ZodNumber;
        value: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>>;
    edges: z.ZodArray<z.ZodObject<{
        from: z.ZodString;
        to: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"send">;
    target: z.ZodString;
    from: z.ZodString;
    to: z.ZodString;
    label: z.ZodString;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"set">;
    target: z.ZodString;
    node: z.ZodString;
    value: z.ZodString;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"plot">;
    id: z.ZodString;
    fn: z.ZodString;
    xMin: z.ZodNumber;
    xMax: z.ZodNumber;
    label: z.ZodOptional<z.ZodString>;
    xLabel: z.ZodOptional<z.ZodString>;
    yLabel: z.ZodOptional<z.ZodString>;
    guess: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"point">;
    target: z.ZodString;
    x: z.ZodNumber;
    y: z.ZodOptional<z.ZodNumber>;
    name: z.ZodOptional<z.ZodString>;
    label: z.ZodOptional<z.ZodString>;
    tangent: z.ZodOptional<z.ZodBoolean>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"curve">;
    target: z.ZodString;
    fn: z.ZodString;
    label: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"area">;
    target: z.ZodString;
    from: z.ZodNumber;
    to: z.ZodNumber;
    under: z.ZodOptional<z.ZodString>;
    label: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"plane">;
    id: z.ZodString;
    vectors: z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        x: z.ZodOptional<z.ZodNumber>;
        y: z.ZodOptional<z.ZodNumber>;
        combo: z.ZodOptional<z.ZodArray<z.ZodObject<{
            of: z.ZodString;
            by: z.ZodNumber;
        }, z.core.$strict>>>;
        from: z.ZodOptional<z.ZodString>;
        as: z.ZodOptional<z.ZodEnum<{
            point: "point";
            arrow: "arrow";
        }>>;
        label: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>>;
    square: z.ZodOptional<z.ZodBoolean>;
    label: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    name: z.ZodString;
    x: z.ZodOptional<z.ZodNumber>;
    y: z.ZodOptional<z.ZodNumber>;
    combo: z.ZodOptional<z.ZodArray<z.ZodObject<{
        of: z.ZodString;
        by: z.ZodNumber;
    }, z.core.$strict>>>;
    from: z.ZodOptional<z.ZodString>;
    as: z.ZodOptional<z.ZodEnum<{
        point: "point";
        arrow: "arrow";
    }>>;
    label: z.ZodOptional<z.ZodString>;
    type: z.ZodLiteral<"vector">;
    target: z.ZodString;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"transform">;
    target: z.ZodString;
    matrix: z.ZodArray<z.ZodNumber>;
    label: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"table">;
    id: z.ZodString;
    rows: z.ZodArray<z.ZodArray<z.ZodString>>;
    style: z.ZodOptional<z.ZodEnum<{
        table: "table";
        matrix: "matrix";
        augmented: "augmented";
    }>>;
    label: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"light">;
    target: z.ZodString;
    row: z.ZodOptional<z.ZodNumber>;
    col: z.ZodOptional<z.ZodNumber>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"fill">;
    target: z.ZodString;
    row: z.ZodNumber;
    col: z.ZodOptional<z.ZodNumber>;
    values: z.ZodArray<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"bars">;
    id: z.ZodString;
    items: z.ZodArray<z.ZodObject<{
        label: z.ZodString;
        value: z.ZodNumber;
    }, z.core.$strict>>;
    unit: z.ZodOptional<z.ZodString>;
    label: z.ZodOptional<z.ZodString>;
    guess: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"timeline">;
    id: z.ZodString;
    events: z.ZodArray<z.ZodObject<{
        when: z.ZodString;
        what: z.ZodString;
    }, z.core.$strict>>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"term">;
    id: z.ZodString;
    word: z.ZodString;
    en: z.ZodOptional<z.ZodString>;
    def: z.ZodString;
    tex: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"brace">;
    id: z.ZodString;
    title: z.ZodString;
    items: z.ZodArray<z.ZodObject<{
        label: z.ZodString;
        note: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"versus">;
    id: z.ZodString;
    left: z.ZodObject<{
        title: z.ZodString;
        points: z.ZodArray<z.ZodString>;
    }, z.core.$strict>;
    right: z.ZodObject<{
        title: z.ZodString;
        points: z.ZodArray<z.ZodString>;
    }, z.core.$strict>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"picture">;
    id: z.ZodString;
    pick: z.ZodString;
    label: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"page">;
    id: z.ZodString;
    book: z.ZodString;
    page: z.ZodNumber;
    focus: z.ZodOptional<z.ZodString>;
    label: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"exam">;
    id: z.ZodString;
    q: z.ZodString;
    book: z.ZodOptional<z.ZodString>;
    label: z.ZodOptional<z.ZodString>;
    cuts: z.ZodOptional<z.ZodArray<z.ZodObject<{
        page: z.ZodNumber;
        x: z.ZodNumber;
        y: z.ZodNumber;
        w: z.ZodNumber;
        h: z.ZodNumber;
        low: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"clip">;
    id: z.ZodString;
    book: z.ZodOptional<z.ZodString>;
    part: z.ZodOptional<z.ZodString>;
    page: z.ZodOptional<z.ZodNumber>;
    from: z.ZodOptional<z.ZodString>;
    to: z.ZodOptional<z.ZodString>;
    label: z.ZodOptional<z.ZodString>;
    cuts: z.ZodOptional<z.ZodArray<z.ZodObject<{
        page: z.ZodNumber;
        x: z.ZodNumber;
        y: z.ZodNumber;
        w: z.ZodNumber;
        h: z.ZodNumber;
        low: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"molecule">;
    id: z.ZodString;
    formula: z.ZodEnum<{
        H2O: "H2O";
        CO2: "CO2";
        SO2: "SO2";
        NO2: "NO2";
        H2S: "H2S";
        O3: "O3";
    }>;
    show: z.ZodOptional<z.ZodArray<z.ZodEnum<{
        pairs: "pairs";
        angle: "angle";
        charge: "charge";
    }>>>;
    label: z.ZodOptional<z.ZodString>;
    guess: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"schematic">;
    id: z.ZodString;
    circuit: z.ZodObject<{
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
    label: z.ZodOptional<z.ZodString>;
    trace: z.ZodOptional<z.ZodString>;
    guess: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"rewire">;
    target: z.ZodString;
    trace: z.ZodOptional<z.ZodString>;
    circuit: z.ZodOptional<z.ZodObject<{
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
    }, z.core.$strict>>;
    change: z.ZodOptional<z.ZodObject<{
        id: z.ZodString;
        value: z.ZodOptional<z.ZodNumber>;
        closed: z.ZodOptional<z.ZodBoolean>;
    }, z.core.$strict>>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"circuit">;
    id: z.ZodString;
    wiring: z.ZodEnum<{
        series: "series";
        parallel: "parallel";
    }>;
    volts: z.ZodNumber;
    ohms: z.ZodArray<z.ZodNumber>;
    out: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
    label: z.ZodOptional<z.ZodString>;
    guess: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    focus: z.ZodOptional<z.ZodString>;
    params: z.ZodOptional<z.ZodArray<z.ZodObject<{
        key: z.ZodString;
        value: z.ZodNumber;
    }, z.core.$strict>>>;
    at: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
    type: z.ZodLiteral<"physics">;
    id: z.ZodString;
    model: z.ZodString;
    guess: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    focus: z.ZodOptional<z.ZodString>;
    params: z.ZodOptional<z.ZodArray<z.ZodObject<{
        key: z.ZodString;
        value: z.ZodNumber;
    }, z.core.$strict>>>;
    at: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
    type: z.ZodLiteral<"tune">;
    target: z.ZodString;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"ray">;
    id: z.ZodString;
    from: z.ZodEnum<{
        ice: "ice";
        water: "water";
        air: "air";
        glass: "glass";
        diamond: "diamond";
    }>;
    to: z.ZodEnum<{
        ice: "ice";
        water: "water";
        air: "air";
        glass: "glass";
        diamond: "diamond";
    }>;
    angle: z.ZodNumber;
    label: z.ZodOptional<z.ZodString>;
    guess: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"adjust">;
    target: z.ZodString;
    show: z.ZodOptional<z.ZodArray<z.ZodEnum<{
        pairs: "pairs";
        angle: "angle";
        charge: "charge";
    }>>>;
    wiring: z.ZodOptional<z.ZodEnum<{
        series: "series";
        parallel: "parallel";
    }>>;
    volts: z.ZodOptional<z.ZodNumber>;
    out: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
    angle: z.ZodOptional<z.ZodNumber>;
    from: z.ZodOptional<z.ZodEnum<{
        ice: "ice";
        water: "water";
        air: "air";
        glass: "glass";
        diamond: "diamond";
    }>>;
    to: z.ZodOptional<z.ZodEnum<{
        ice: "ice";
        water: "water";
        air: "air";
        glass: "glass";
        diamond: "diamond";
    }>>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"scene">;
    id: z.ZodString;
    parts: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        is: z.ZodEnum<{
            pipe: "pipe";
            solid: "solid";
            text: "text";
            line: "line";
            box: "box";
            dot: "dot";
            shape: "shape";
            block: "block";
            word: "word";
            thing: "thing";
            ware: "ware";
        }>;
        x: z.ZodOptional<z.ZodNumber>;
        y: z.ZodOptional<z.ZodNumber>;
        text: z.ZodOptional<z.ZodString>;
        note: z.ZodOptional<z.ZodString>;
        look: z.ZodOptional<z.ZodEnum<{
            gone: "gone";
            plain: "plain";
            bright: "bright";
            faint: "faint";
            ghost: "ghost";
        }>>;
        tone: z.ZodOptional<z.ZodEnum<{
            right: "right";
            wrong: "wrong";
            mine: "mine";
        }>>;
        thing: z.ZodOptional<z.ZodEnum<{
            ground: "ground";
            lamp: "lamp";
            file: "file";
            drop: "drop";
            ice: "ice";
            coins: "coins";
            tree: "tree";
            bulb: "bulb";
            cpu: "cpu";
            earth: "earth";
            ram: "ram";
            person: "person";
            server: "server";
            sun: "sun";
            moon: "moon";
            people: "people";
            astronaut: "astronaut";
            torch: "torch";
            laptop: "laptop";
            phone: "phone";
            shop: "shop";
            factory: "factory";
            bank: "bank";
            cloud: "cloud";
        }>>;
        hands: z.ZodOptional<z.ZodNumber>;
        turn: z.ZodOptional<z.ZodNumber>;
        on: z.ZodOptional<z.ZodString>;
        hand: z.ZodOptional<z.ZodNumber>;
        r: z.ZodOptional<z.ZodNumber>;
        ry: z.ZodOptional<z.ZodNumber>;
        sides: z.ZodOptional<z.ZodNumber>;
        from: z.ZodOptional<z.ZodString>;
        to: z.ZodOptional<z.ZodString>;
        x2: z.ZodOptional<z.ZodNumber>;
        y2: z.ZodOptional<z.ZodNumber>;
        arrow: z.ZodOptional<z.ZodBoolean>;
        thick: z.ZodOptional<z.ZodBoolean>;
        around: z.ZodOptional<z.ZodNumber>;
        about: z.ZodOptional<z.ZodString>;
        by: z.ZodOptional<z.ZodString>;
        side: z.ZodOptional<z.ZodEnum<{
            left: "left";
            right: "right";
            above: "above";
            below: "below";
        }>>;
        solid: z.ZodOptional<z.ZodEnum<{
            cuboid: "cuboid";
            prism: "prism";
            pyramid: "pyramid";
        }>>;
        size: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
        names: z.ZodOptional<z.ZodArray<z.ZodString>>;
        letters: z.ZodOptional<z.ZodBoolean>;
        at: z.ZodOptional<z.ZodNumber>;
        ware: z.ZodOptional<z.ZodEnum<{
            trough: "trough";
            rod: "rod";
            cylinder: "cylinder";
            person: "person";
            boat: "boat";
            flask: "flask";
            "distilling-flask": "distilling-flask";
            "conical-flask": "conical-flask";
            beaker: "beaker";
            "test-tube": "test-tube";
            bottle: "bottle";
            condenser: "condenser";
            adapter: "adapter";
            thermometer: "thermometer";
            burner: "burner";
            burette: "burette";
            funnel: "funnel";
            "separating-funnel": "separating-funnel";
            bike: "bike";
            cyclist: "cyclist";
            car: "car";
            cart: "cart";
        }>>;
        fill: z.ZodOptional<z.ZodNumber>;
        liquid: z.ZodOptional<z.ZodEnum<{
            blue: "blue";
            red: "red";
            green: "green";
            white: "white";
            clear: "clear";
            yellow: "yellow";
            orange: "orange";
            pink: "pink";
            purple: "purple";
            brown: "brown";
        }>>;
    }, z.core.$strict>>;
    label: z.ZodOptional<z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"grow">;
    target: z.ZodString;
    add: z.ZodOptional<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        is: z.ZodEnum<{
            pipe: "pipe";
            solid: "solid";
            text: "text";
            line: "line";
            box: "box";
            dot: "dot";
            shape: "shape";
            block: "block";
            word: "word";
            thing: "thing";
            ware: "ware";
        }>;
        x: z.ZodOptional<z.ZodNumber>;
        y: z.ZodOptional<z.ZodNumber>;
        text: z.ZodOptional<z.ZodString>;
        note: z.ZodOptional<z.ZodString>;
        look: z.ZodOptional<z.ZodEnum<{
            gone: "gone";
            plain: "plain";
            bright: "bright";
            faint: "faint";
            ghost: "ghost";
        }>>;
        tone: z.ZodOptional<z.ZodEnum<{
            right: "right";
            wrong: "wrong";
            mine: "mine";
        }>>;
        thing: z.ZodOptional<z.ZodEnum<{
            ground: "ground";
            lamp: "lamp";
            file: "file";
            drop: "drop";
            ice: "ice";
            coins: "coins";
            tree: "tree";
            bulb: "bulb";
            cpu: "cpu";
            earth: "earth";
            ram: "ram";
            person: "person";
            server: "server";
            sun: "sun";
            moon: "moon";
            people: "people";
            astronaut: "astronaut";
            torch: "torch";
            laptop: "laptop";
            phone: "phone";
            shop: "shop";
            factory: "factory";
            bank: "bank";
            cloud: "cloud";
        }>>;
        hands: z.ZodOptional<z.ZodNumber>;
        turn: z.ZodOptional<z.ZodNumber>;
        on: z.ZodOptional<z.ZodString>;
        hand: z.ZodOptional<z.ZodNumber>;
        r: z.ZodOptional<z.ZodNumber>;
        ry: z.ZodOptional<z.ZodNumber>;
        sides: z.ZodOptional<z.ZodNumber>;
        from: z.ZodOptional<z.ZodString>;
        to: z.ZodOptional<z.ZodString>;
        x2: z.ZodOptional<z.ZodNumber>;
        y2: z.ZodOptional<z.ZodNumber>;
        arrow: z.ZodOptional<z.ZodBoolean>;
        thick: z.ZodOptional<z.ZodBoolean>;
        around: z.ZodOptional<z.ZodNumber>;
        about: z.ZodOptional<z.ZodString>;
        by: z.ZodOptional<z.ZodString>;
        side: z.ZodOptional<z.ZodEnum<{
            left: "left";
            right: "right";
            above: "above";
            below: "below";
        }>>;
        solid: z.ZodOptional<z.ZodEnum<{
            cuboid: "cuboid";
            prism: "prism";
            pyramid: "pyramid";
        }>>;
        size: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
        names: z.ZodOptional<z.ZodArray<z.ZodString>>;
        letters: z.ZodOptional<z.ZodBoolean>;
        at: z.ZodOptional<z.ZodNumber>;
        ware: z.ZodOptional<z.ZodEnum<{
            trough: "trough";
            rod: "rod";
            cylinder: "cylinder";
            person: "person";
            boat: "boat";
            flask: "flask";
            "distilling-flask": "distilling-flask";
            "conical-flask": "conical-flask";
            beaker: "beaker";
            "test-tube": "test-tube";
            bottle: "bottle";
            condenser: "condenser";
            adapter: "adapter";
            thermometer: "thermometer";
            burner: "burner";
            burette: "burette";
            funnel: "funnel";
            "separating-funnel": "separating-funnel";
            bike: "bike";
            cyclist: "cyclist";
            car: "car";
            cart: "cart";
        }>>;
        fill: z.ZodOptional<z.ZodNumber>;
        liquid: z.ZodOptional<z.ZodEnum<{
            blue: "blue";
            red: "red";
            green: "green";
            white: "white";
            clear: "clear";
            yellow: "yellow";
            orange: "orange";
            pink: "pink";
            purple: "purple";
            brown: "brown";
        }>>;
    }, z.core.$strict>>>;
    change: z.ZodOptional<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        x: z.ZodOptional<z.ZodNumber>;
        y: z.ZodOptional<z.ZodNumber>;
        text: z.ZodOptional<z.ZodString>;
        note: z.ZodOptional<z.ZodString>;
        look: z.ZodOptional<z.ZodEnum<{
            gone: "gone";
            plain: "plain";
            bright: "bright";
            faint: "faint";
            ghost: "ghost";
        }>>;
        tone: z.ZodOptional<z.ZodEnum<{
            right: "right";
            wrong: "wrong";
            mine: "mine";
        }>>;
        r: z.ZodOptional<z.ZodNumber>;
        ry: z.ZodOptional<z.ZodNumber>;
        on: z.ZodOptional<z.ZodString>;
        fill: z.ZodOptional<z.ZodNumber>;
        liquid: z.ZodOptional<z.ZodEnum<{
            blue: "blue";
            red: "red";
            green: "green";
            white: "white";
            clear: "clear";
            yellow: "yellow";
            orange: "orange";
            pink: "pink";
            purple: "purple";
            brown: "brown";
        }>>;
    }, z.core.$strict>>>;
    spread: z.ZodOptional<z.ZodNumber>;
    clear: z.ZodOptional<z.ZodBoolean>;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"show">;
    target: z.ZodString;
}, z.core.$strict>, z.ZodObject<{
    type: z.ZodLiteral<"ask">;
    question: z.ZodString;
    options: z.ZodOptional<z.ZodArray<z.ZodString>>;
    replies: z.ZodOptional<z.ZodArray<z.ZodString>>;
    answer: z.ZodOptional<z.ZodString>;
    point: z.ZodOptional<z.ZodNumber>;
    of: z.ZodOptional<z.ZodString>;
}, z.core.$strict>], "type">;
export declare const StepSchema: z.ZodObject<{
    say: z.ZodString;
    do: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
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
    }, z.core.$strict>, z.ZodObject<{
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
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"write">;
        id: z.ZodString;
        text: z.ZodString;
        style: z.ZodOptional<z.ZodEnum<{
            key: "key";
            example: "example";
            careful: "careful";
        }>>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"derive">;
        id: z.ZodString;
        lines: z.ZodArray<z.ZodObject<{
            tex: z.ZodString;
            why: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"mark">;
        target: z.ZodString;
        snippet: z.ZodString;
        style: z.ZodEnum<{
            circle: "circle";
            highlight: "highlight";
            underline: "underline";
        }>;
        note: z.ZodOptional<z.ZodString>;
        area: z.ZodOptional<z.ZodObject<{
            x: z.ZodNumber;
            y: z.ZodNumber;
            w: z.ZodNumber;
            h: z.ZodNumber;
        }, z.core.$strict>>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"cross">;
        target: z.ZodString;
        snippet: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"diagram">;
        id: z.ZodString;
        nodes: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            label: z.ZodString;
            row: z.ZodNumber;
            col: z.ZodNumber;
            value: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>>;
        edges: z.ZodArray<z.ZodObject<{
            from: z.ZodString;
            to: z.ZodString;
            label: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"send">;
        target: z.ZodString;
        from: z.ZodString;
        to: z.ZodString;
        label: z.ZodString;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"set">;
        target: z.ZodString;
        node: z.ZodString;
        value: z.ZodString;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"plot">;
        id: z.ZodString;
        fn: z.ZodString;
        xMin: z.ZodNumber;
        xMax: z.ZodNumber;
        label: z.ZodOptional<z.ZodString>;
        xLabel: z.ZodOptional<z.ZodString>;
        yLabel: z.ZodOptional<z.ZodString>;
        guess: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"point">;
        target: z.ZodString;
        x: z.ZodNumber;
        y: z.ZodOptional<z.ZodNumber>;
        name: z.ZodOptional<z.ZodString>;
        label: z.ZodOptional<z.ZodString>;
        tangent: z.ZodOptional<z.ZodBoolean>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"curve">;
        target: z.ZodString;
        fn: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"area">;
        target: z.ZodString;
        from: z.ZodNumber;
        to: z.ZodNumber;
        under: z.ZodOptional<z.ZodString>;
        label: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"plane">;
        id: z.ZodString;
        vectors: z.ZodArray<z.ZodObject<{
            name: z.ZodString;
            x: z.ZodOptional<z.ZodNumber>;
            y: z.ZodOptional<z.ZodNumber>;
            combo: z.ZodOptional<z.ZodArray<z.ZodObject<{
                of: z.ZodString;
                by: z.ZodNumber;
            }, z.core.$strict>>>;
            from: z.ZodOptional<z.ZodString>;
            as: z.ZodOptional<z.ZodEnum<{
                point: "point";
                arrow: "arrow";
            }>>;
            label: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>>;
        square: z.ZodOptional<z.ZodBoolean>;
        label: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        name: z.ZodString;
        x: z.ZodOptional<z.ZodNumber>;
        y: z.ZodOptional<z.ZodNumber>;
        combo: z.ZodOptional<z.ZodArray<z.ZodObject<{
            of: z.ZodString;
            by: z.ZodNumber;
        }, z.core.$strict>>>;
        from: z.ZodOptional<z.ZodString>;
        as: z.ZodOptional<z.ZodEnum<{
            point: "point";
            arrow: "arrow";
        }>>;
        label: z.ZodOptional<z.ZodString>;
        type: z.ZodLiteral<"vector">;
        target: z.ZodString;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"transform">;
        target: z.ZodString;
        matrix: z.ZodArray<z.ZodNumber>;
        label: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"table">;
        id: z.ZodString;
        rows: z.ZodArray<z.ZodArray<z.ZodString>>;
        style: z.ZodOptional<z.ZodEnum<{
            table: "table";
            matrix: "matrix";
            augmented: "augmented";
        }>>;
        label: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"light">;
        target: z.ZodString;
        row: z.ZodOptional<z.ZodNumber>;
        col: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"fill">;
        target: z.ZodString;
        row: z.ZodNumber;
        col: z.ZodOptional<z.ZodNumber>;
        values: z.ZodArray<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"bars">;
        id: z.ZodString;
        items: z.ZodArray<z.ZodObject<{
            label: z.ZodString;
            value: z.ZodNumber;
        }, z.core.$strict>>;
        unit: z.ZodOptional<z.ZodString>;
        label: z.ZodOptional<z.ZodString>;
        guess: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"timeline">;
        id: z.ZodString;
        events: z.ZodArray<z.ZodObject<{
            when: z.ZodString;
            what: z.ZodString;
        }, z.core.$strict>>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"term">;
        id: z.ZodString;
        word: z.ZodString;
        en: z.ZodOptional<z.ZodString>;
        def: z.ZodString;
        tex: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"brace">;
        id: z.ZodString;
        title: z.ZodString;
        items: z.ZodArray<z.ZodObject<{
            label: z.ZodString;
            note: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"versus">;
        id: z.ZodString;
        left: z.ZodObject<{
            title: z.ZodString;
            points: z.ZodArray<z.ZodString>;
        }, z.core.$strict>;
        right: z.ZodObject<{
            title: z.ZodString;
            points: z.ZodArray<z.ZodString>;
        }, z.core.$strict>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"picture">;
        id: z.ZodString;
        pick: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"page">;
        id: z.ZodString;
        book: z.ZodString;
        page: z.ZodNumber;
        focus: z.ZodOptional<z.ZodString>;
        label: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"exam">;
        id: z.ZodString;
        q: z.ZodString;
        book: z.ZodOptional<z.ZodString>;
        label: z.ZodOptional<z.ZodString>;
        cuts: z.ZodOptional<z.ZodArray<z.ZodObject<{
            page: z.ZodNumber;
            x: z.ZodNumber;
            y: z.ZodNumber;
            w: z.ZodNumber;
            h: z.ZodNumber;
            low: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>>>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"clip">;
        id: z.ZodString;
        book: z.ZodOptional<z.ZodString>;
        part: z.ZodOptional<z.ZodString>;
        page: z.ZodOptional<z.ZodNumber>;
        from: z.ZodOptional<z.ZodString>;
        to: z.ZodOptional<z.ZodString>;
        label: z.ZodOptional<z.ZodString>;
        cuts: z.ZodOptional<z.ZodArray<z.ZodObject<{
            page: z.ZodNumber;
            x: z.ZodNumber;
            y: z.ZodNumber;
            w: z.ZodNumber;
            h: z.ZodNumber;
            low: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>>>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"molecule">;
        id: z.ZodString;
        formula: z.ZodEnum<{
            H2O: "H2O";
            CO2: "CO2";
            SO2: "SO2";
            NO2: "NO2";
            H2S: "H2S";
            O3: "O3";
        }>;
        show: z.ZodOptional<z.ZodArray<z.ZodEnum<{
            pairs: "pairs";
            angle: "angle";
            charge: "charge";
        }>>>;
        label: z.ZodOptional<z.ZodString>;
        guess: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"schematic">;
        id: z.ZodString;
        circuit: z.ZodObject<{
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
        label: z.ZodOptional<z.ZodString>;
        trace: z.ZodOptional<z.ZodString>;
        guess: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"rewire">;
        target: z.ZodString;
        trace: z.ZodOptional<z.ZodString>;
        circuit: z.ZodOptional<z.ZodObject<{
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
        }, z.core.$strict>>;
        change: z.ZodOptional<z.ZodObject<{
            id: z.ZodString;
            value: z.ZodOptional<z.ZodNumber>;
            closed: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strict>>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"circuit">;
        id: z.ZodString;
        wiring: z.ZodEnum<{
            series: "series";
            parallel: "parallel";
        }>;
        volts: z.ZodNumber;
        ohms: z.ZodArray<z.ZodNumber>;
        out: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
        label: z.ZodOptional<z.ZodString>;
        guess: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        focus: z.ZodOptional<z.ZodString>;
        params: z.ZodOptional<z.ZodArray<z.ZodObject<{
            key: z.ZodString;
            value: z.ZodNumber;
        }, z.core.$strict>>>;
        at: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
        type: z.ZodLiteral<"physics">;
        id: z.ZodString;
        model: z.ZodString;
        guess: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        focus: z.ZodOptional<z.ZodString>;
        params: z.ZodOptional<z.ZodArray<z.ZodObject<{
            key: z.ZodString;
            value: z.ZodNumber;
        }, z.core.$strict>>>;
        at: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
        type: z.ZodLiteral<"tune">;
        target: z.ZodString;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"ray">;
        id: z.ZodString;
        from: z.ZodEnum<{
            ice: "ice";
            water: "water";
            air: "air";
            glass: "glass";
            diamond: "diamond";
        }>;
        to: z.ZodEnum<{
            ice: "ice";
            water: "water";
            air: "air";
            glass: "glass";
            diamond: "diamond";
        }>;
        angle: z.ZodNumber;
        label: z.ZodOptional<z.ZodString>;
        guess: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"adjust">;
        target: z.ZodString;
        show: z.ZodOptional<z.ZodArray<z.ZodEnum<{
            pairs: "pairs";
            angle: "angle";
            charge: "charge";
        }>>>;
        wiring: z.ZodOptional<z.ZodEnum<{
            series: "series";
            parallel: "parallel";
        }>>;
        volts: z.ZodOptional<z.ZodNumber>;
        out: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
        angle: z.ZodOptional<z.ZodNumber>;
        from: z.ZodOptional<z.ZodEnum<{
            ice: "ice";
            water: "water";
            air: "air";
            glass: "glass";
            diamond: "diamond";
        }>>;
        to: z.ZodOptional<z.ZodEnum<{
            ice: "ice";
            water: "water";
            air: "air";
            glass: "glass";
            diamond: "diamond";
        }>>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"scene">;
        id: z.ZodString;
        parts: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            is: z.ZodEnum<{
                pipe: "pipe";
                solid: "solid";
                text: "text";
                line: "line";
                box: "box";
                dot: "dot";
                shape: "shape";
                block: "block";
                word: "word";
                thing: "thing";
                ware: "ware";
            }>;
            x: z.ZodOptional<z.ZodNumber>;
            y: z.ZodOptional<z.ZodNumber>;
            text: z.ZodOptional<z.ZodString>;
            note: z.ZodOptional<z.ZodString>;
            look: z.ZodOptional<z.ZodEnum<{
                gone: "gone";
                plain: "plain";
                bright: "bright";
                faint: "faint";
                ghost: "ghost";
            }>>;
            tone: z.ZodOptional<z.ZodEnum<{
                right: "right";
                wrong: "wrong";
                mine: "mine";
            }>>;
            thing: z.ZodOptional<z.ZodEnum<{
                ground: "ground";
                lamp: "lamp";
                file: "file";
                drop: "drop";
                ice: "ice";
                coins: "coins";
                tree: "tree";
                bulb: "bulb";
                cpu: "cpu";
                earth: "earth";
                ram: "ram";
                person: "person";
                server: "server";
                sun: "sun";
                moon: "moon";
                people: "people";
                astronaut: "astronaut";
                torch: "torch";
                laptop: "laptop";
                phone: "phone";
                shop: "shop";
                factory: "factory";
                bank: "bank";
                cloud: "cloud";
            }>>;
            hands: z.ZodOptional<z.ZodNumber>;
            turn: z.ZodOptional<z.ZodNumber>;
            on: z.ZodOptional<z.ZodString>;
            hand: z.ZodOptional<z.ZodNumber>;
            r: z.ZodOptional<z.ZodNumber>;
            ry: z.ZodOptional<z.ZodNumber>;
            sides: z.ZodOptional<z.ZodNumber>;
            from: z.ZodOptional<z.ZodString>;
            to: z.ZodOptional<z.ZodString>;
            x2: z.ZodOptional<z.ZodNumber>;
            y2: z.ZodOptional<z.ZodNumber>;
            arrow: z.ZodOptional<z.ZodBoolean>;
            thick: z.ZodOptional<z.ZodBoolean>;
            around: z.ZodOptional<z.ZodNumber>;
            about: z.ZodOptional<z.ZodString>;
            by: z.ZodOptional<z.ZodString>;
            side: z.ZodOptional<z.ZodEnum<{
                left: "left";
                right: "right";
                above: "above";
                below: "below";
            }>>;
            solid: z.ZodOptional<z.ZodEnum<{
                cuboid: "cuboid";
                prism: "prism";
                pyramid: "pyramid";
            }>>;
            size: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
            names: z.ZodOptional<z.ZodArray<z.ZodString>>;
            letters: z.ZodOptional<z.ZodBoolean>;
            at: z.ZodOptional<z.ZodNumber>;
            ware: z.ZodOptional<z.ZodEnum<{
                trough: "trough";
                rod: "rod";
                cylinder: "cylinder";
                person: "person";
                boat: "boat";
                flask: "flask";
                "distilling-flask": "distilling-flask";
                "conical-flask": "conical-flask";
                beaker: "beaker";
                "test-tube": "test-tube";
                bottle: "bottle";
                condenser: "condenser";
                adapter: "adapter";
                thermometer: "thermometer";
                burner: "burner";
                burette: "burette";
                funnel: "funnel";
                "separating-funnel": "separating-funnel";
                bike: "bike";
                cyclist: "cyclist";
                car: "car";
                cart: "cart";
            }>>;
            fill: z.ZodOptional<z.ZodNumber>;
            liquid: z.ZodOptional<z.ZodEnum<{
                blue: "blue";
                red: "red";
                green: "green";
                white: "white";
                clear: "clear";
                yellow: "yellow";
                orange: "orange";
                pink: "pink";
                purple: "purple";
                brown: "brown";
            }>>;
        }, z.core.$strict>>;
        label: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"grow">;
        target: z.ZodString;
        add: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            is: z.ZodEnum<{
                pipe: "pipe";
                solid: "solid";
                text: "text";
                line: "line";
                box: "box";
                dot: "dot";
                shape: "shape";
                block: "block";
                word: "word";
                thing: "thing";
                ware: "ware";
            }>;
            x: z.ZodOptional<z.ZodNumber>;
            y: z.ZodOptional<z.ZodNumber>;
            text: z.ZodOptional<z.ZodString>;
            note: z.ZodOptional<z.ZodString>;
            look: z.ZodOptional<z.ZodEnum<{
                gone: "gone";
                plain: "plain";
                bright: "bright";
                faint: "faint";
                ghost: "ghost";
            }>>;
            tone: z.ZodOptional<z.ZodEnum<{
                right: "right";
                wrong: "wrong";
                mine: "mine";
            }>>;
            thing: z.ZodOptional<z.ZodEnum<{
                ground: "ground";
                lamp: "lamp";
                file: "file";
                drop: "drop";
                ice: "ice";
                coins: "coins";
                tree: "tree";
                bulb: "bulb";
                cpu: "cpu";
                earth: "earth";
                ram: "ram";
                person: "person";
                server: "server";
                sun: "sun";
                moon: "moon";
                people: "people";
                astronaut: "astronaut";
                torch: "torch";
                laptop: "laptop";
                phone: "phone";
                shop: "shop";
                factory: "factory";
                bank: "bank";
                cloud: "cloud";
            }>>;
            hands: z.ZodOptional<z.ZodNumber>;
            turn: z.ZodOptional<z.ZodNumber>;
            on: z.ZodOptional<z.ZodString>;
            hand: z.ZodOptional<z.ZodNumber>;
            r: z.ZodOptional<z.ZodNumber>;
            ry: z.ZodOptional<z.ZodNumber>;
            sides: z.ZodOptional<z.ZodNumber>;
            from: z.ZodOptional<z.ZodString>;
            to: z.ZodOptional<z.ZodString>;
            x2: z.ZodOptional<z.ZodNumber>;
            y2: z.ZodOptional<z.ZodNumber>;
            arrow: z.ZodOptional<z.ZodBoolean>;
            thick: z.ZodOptional<z.ZodBoolean>;
            around: z.ZodOptional<z.ZodNumber>;
            about: z.ZodOptional<z.ZodString>;
            by: z.ZodOptional<z.ZodString>;
            side: z.ZodOptional<z.ZodEnum<{
                left: "left";
                right: "right";
                above: "above";
                below: "below";
            }>>;
            solid: z.ZodOptional<z.ZodEnum<{
                cuboid: "cuboid";
                prism: "prism";
                pyramid: "pyramid";
            }>>;
            size: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
            names: z.ZodOptional<z.ZodArray<z.ZodString>>;
            letters: z.ZodOptional<z.ZodBoolean>;
            at: z.ZodOptional<z.ZodNumber>;
            ware: z.ZodOptional<z.ZodEnum<{
                trough: "trough";
                rod: "rod";
                cylinder: "cylinder";
                person: "person";
                boat: "boat";
                flask: "flask";
                "distilling-flask": "distilling-flask";
                "conical-flask": "conical-flask";
                beaker: "beaker";
                "test-tube": "test-tube";
                bottle: "bottle";
                condenser: "condenser";
                adapter: "adapter";
                thermometer: "thermometer";
                burner: "burner";
                burette: "burette";
                funnel: "funnel";
                "separating-funnel": "separating-funnel";
                bike: "bike";
                cyclist: "cyclist";
                car: "car";
                cart: "cart";
            }>>;
            fill: z.ZodOptional<z.ZodNumber>;
            liquid: z.ZodOptional<z.ZodEnum<{
                blue: "blue";
                red: "red";
                green: "green";
                white: "white";
                clear: "clear";
                yellow: "yellow";
                orange: "orange";
                pink: "pink";
                purple: "purple";
                brown: "brown";
            }>>;
        }, z.core.$strict>>>;
        change: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            x: z.ZodOptional<z.ZodNumber>;
            y: z.ZodOptional<z.ZodNumber>;
            text: z.ZodOptional<z.ZodString>;
            note: z.ZodOptional<z.ZodString>;
            look: z.ZodOptional<z.ZodEnum<{
                gone: "gone";
                plain: "plain";
                bright: "bright";
                faint: "faint";
                ghost: "ghost";
            }>>;
            tone: z.ZodOptional<z.ZodEnum<{
                right: "right";
                wrong: "wrong";
                mine: "mine";
            }>>;
            r: z.ZodOptional<z.ZodNumber>;
            ry: z.ZodOptional<z.ZodNumber>;
            on: z.ZodOptional<z.ZodString>;
            fill: z.ZodOptional<z.ZodNumber>;
            liquid: z.ZodOptional<z.ZodEnum<{
                blue: "blue";
                red: "red";
                green: "green";
                white: "white";
                clear: "clear";
                yellow: "yellow";
                orange: "orange";
                pink: "pink";
                purple: "purple";
                brown: "brown";
            }>>;
        }, z.core.$strict>>>;
        spread: z.ZodOptional<z.ZodNumber>;
        clear: z.ZodOptional<z.ZodBoolean>;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"show">;
        target: z.ZodString;
    }, z.core.$strict>, z.ZodObject<{
        type: z.ZodLiteral<"ask">;
        question: z.ZodString;
        options: z.ZodOptional<z.ZodArray<z.ZodString>>;
        replies: z.ZodOptional<z.ZodArray<z.ZodString>>;
        answer: z.ZodOptional<z.ZodString>;
        point: z.ZodOptional<z.ZodNumber>;
        of: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>], "type">>;
}, z.core.$strict>;
export declare const MAX_STEPS: {
    readonly lesson: 9;
    readonly answer: 5;
};
/** 备课卡。放在 `steps` 前面：先想清楚，再写这一段。 */
export declare const CardSchema: z.ZodObject<{
    kind: z.ZodOptional<z.ZodEnum<{
        solve: "solve";
        past: "past";
        keep: "keep";
        make: "make";
        idea: "idea";
    }>>;
    want: z.ZodString;
    stuck: z.ZodString;
    because: z.ZodString;
    breaks: z.ZodOptional<z.ZodString>;
    words: z.ZodArray<z.ZodObject<{
        word: z.ZodString;
        en: z.ZodOptional<z.ZodString>;
        plain: z.ZodString;
        def: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>>;
    see: z.ZodOptional<z.ZodArray<z.ZodObject<{
        what: z.ZodString;
        with: z.ZodString;
        id: z.ZodOptional<z.ZodString>;
        at: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
    }, z.core.$strict>>>;
    try: z.ZodString;
    next: z.ZodOptional<z.ZodString>;
}, z.core.$strict>;
/** 课后笔记。 */
export declare const SheetSchema: z.ZodObject<{
    words: z.ZodArray<z.ZodObject<{
        word: z.ZodString;
        en: z.ZodOptional<z.ZodString>;
        def: z.ZodString;
        tex: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>>;
    learned: z.ZodArray<z.ZodString>;
    careful: z.ZodOptional<z.ZodArray<z.ZodString>>;
}, z.core.$strict>;
export declare const TeachArgsSchema: z.ZodObject<{
    kind: z.ZodEnum<{
        answer: "answer";
        lesson: "lesson";
    }>;
    title: z.ZodString;
    card: z.ZodOptional<z.ZodObject<{
        kind: z.ZodOptional<z.ZodEnum<{
            solve: "solve";
            past: "past";
            keep: "keep";
            make: "make";
            idea: "idea";
        }>>;
        want: z.ZodString;
        stuck: z.ZodString;
        because: z.ZodString;
        breaks: z.ZodOptional<z.ZodString>;
        words: z.ZodArray<z.ZodObject<{
            word: z.ZodString;
            en: z.ZodOptional<z.ZodString>;
            plain: z.ZodString;
            def: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>>;
        see: z.ZodOptional<z.ZodArray<z.ZodObject<{
            what: z.ZodString;
            with: z.ZodString;
            id: z.ZodOptional<z.ZodString>;
            at: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
        }, z.core.$strict>>>;
        try: z.ZodString;
        next: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>>;
    steps: z.ZodArray<z.ZodObject<{
        say: z.ZodString;
        do: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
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
        }, z.core.$strict>, z.ZodObject<{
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
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"write">;
            id: z.ZodString;
            text: z.ZodString;
            style: z.ZodOptional<z.ZodEnum<{
                key: "key";
                example: "example";
                careful: "careful";
            }>>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"derive">;
            id: z.ZodString;
            lines: z.ZodArray<z.ZodObject<{
                tex: z.ZodString;
                why: z.ZodOptional<z.ZodString>;
            }, z.core.$strict>>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"mark">;
            target: z.ZodString;
            snippet: z.ZodString;
            style: z.ZodEnum<{
                circle: "circle";
                highlight: "highlight";
                underline: "underline";
            }>;
            note: z.ZodOptional<z.ZodString>;
            area: z.ZodOptional<z.ZodObject<{
                x: z.ZodNumber;
                y: z.ZodNumber;
                w: z.ZodNumber;
                h: z.ZodNumber;
            }, z.core.$strict>>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"cross">;
            target: z.ZodString;
            snippet: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"diagram">;
            id: z.ZodString;
            nodes: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                label: z.ZodString;
                row: z.ZodNumber;
                col: z.ZodNumber;
                value: z.ZodOptional<z.ZodString>;
            }, z.core.$strict>>;
            edges: z.ZodArray<z.ZodObject<{
                from: z.ZodString;
                to: z.ZodString;
                label: z.ZodOptional<z.ZodString>;
            }, z.core.$strict>>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"send">;
            target: z.ZodString;
            from: z.ZodString;
            to: z.ZodString;
            label: z.ZodString;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"set">;
            target: z.ZodString;
            node: z.ZodString;
            value: z.ZodString;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"plot">;
            id: z.ZodString;
            fn: z.ZodString;
            xMin: z.ZodNumber;
            xMax: z.ZodNumber;
            label: z.ZodOptional<z.ZodString>;
            xLabel: z.ZodOptional<z.ZodString>;
            yLabel: z.ZodOptional<z.ZodString>;
            guess: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"point">;
            target: z.ZodString;
            x: z.ZodNumber;
            y: z.ZodOptional<z.ZodNumber>;
            name: z.ZodOptional<z.ZodString>;
            label: z.ZodOptional<z.ZodString>;
            tangent: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"curve">;
            target: z.ZodString;
            fn: z.ZodString;
            label: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"area">;
            target: z.ZodString;
            from: z.ZodNumber;
            to: z.ZodNumber;
            under: z.ZodOptional<z.ZodString>;
            label: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"plane">;
            id: z.ZodString;
            vectors: z.ZodArray<z.ZodObject<{
                name: z.ZodString;
                x: z.ZodOptional<z.ZodNumber>;
                y: z.ZodOptional<z.ZodNumber>;
                combo: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    of: z.ZodString;
                    by: z.ZodNumber;
                }, z.core.$strict>>>;
                from: z.ZodOptional<z.ZodString>;
                as: z.ZodOptional<z.ZodEnum<{
                    point: "point";
                    arrow: "arrow";
                }>>;
                label: z.ZodOptional<z.ZodString>;
            }, z.core.$strict>>;
            square: z.ZodOptional<z.ZodBoolean>;
            label: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>, z.ZodObject<{
            name: z.ZodString;
            x: z.ZodOptional<z.ZodNumber>;
            y: z.ZodOptional<z.ZodNumber>;
            combo: z.ZodOptional<z.ZodArray<z.ZodObject<{
                of: z.ZodString;
                by: z.ZodNumber;
            }, z.core.$strict>>>;
            from: z.ZodOptional<z.ZodString>;
            as: z.ZodOptional<z.ZodEnum<{
                point: "point";
                arrow: "arrow";
            }>>;
            label: z.ZodOptional<z.ZodString>;
            type: z.ZodLiteral<"vector">;
            target: z.ZodString;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"transform">;
            target: z.ZodString;
            matrix: z.ZodArray<z.ZodNumber>;
            label: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"table">;
            id: z.ZodString;
            rows: z.ZodArray<z.ZodArray<z.ZodString>>;
            style: z.ZodOptional<z.ZodEnum<{
                table: "table";
                matrix: "matrix";
                augmented: "augmented";
            }>>;
            label: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"light">;
            target: z.ZodString;
            row: z.ZodOptional<z.ZodNumber>;
            col: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"fill">;
            target: z.ZodString;
            row: z.ZodNumber;
            col: z.ZodOptional<z.ZodNumber>;
            values: z.ZodArray<z.ZodString>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"bars">;
            id: z.ZodString;
            items: z.ZodArray<z.ZodObject<{
                label: z.ZodString;
                value: z.ZodNumber;
            }, z.core.$strict>>;
            unit: z.ZodOptional<z.ZodString>;
            label: z.ZodOptional<z.ZodString>;
            guess: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"timeline">;
            id: z.ZodString;
            events: z.ZodArray<z.ZodObject<{
                when: z.ZodString;
                what: z.ZodString;
            }, z.core.$strict>>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"term">;
            id: z.ZodString;
            word: z.ZodString;
            en: z.ZodOptional<z.ZodString>;
            def: z.ZodString;
            tex: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"brace">;
            id: z.ZodString;
            title: z.ZodString;
            items: z.ZodArray<z.ZodObject<{
                label: z.ZodString;
                note: z.ZodOptional<z.ZodString>;
            }, z.core.$strict>>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"versus">;
            id: z.ZodString;
            left: z.ZodObject<{
                title: z.ZodString;
                points: z.ZodArray<z.ZodString>;
            }, z.core.$strict>;
            right: z.ZodObject<{
                title: z.ZodString;
                points: z.ZodArray<z.ZodString>;
            }, z.core.$strict>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"picture">;
            id: z.ZodString;
            pick: z.ZodString;
            label: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"page">;
            id: z.ZodString;
            book: z.ZodString;
            page: z.ZodNumber;
            focus: z.ZodOptional<z.ZodString>;
            label: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"exam">;
            id: z.ZodString;
            q: z.ZodString;
            book: z.ZodOptional<z.ZodString>;
            label: z.ZodOptional<z.ZodString>;
            cuts: z.ZodOptional<z.ZodArray<z.ZodObject<{
                page: z.ZodNumber;
                x: z.ZodNumber;
                y: z.ZodNumber;
                w: z.ZodNumber;
                h: z.ZodNumber;
                low: z.ZodOptional<z.ZodNumber>;
            }, z.core.$strip>>>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"clip">;
            id: z.ZodString;
            book: z.ZodOptional<z.ZodString>;
            part: z.ZodOptional<z.ZodString>;
            page: z.ZodOptional<z.ZodNumber>;
            from: z.ZodOptional<z.ZodString>;
            to: z.ZodOptional<z.ZodString>;
            label: z.ZodOptional<z.ZodString>;
            cuts: z.ZodOptional<z.ZodArray<z.ZodObject<{
                page: z.ZodNumber;
                x: z.ZodNumber;
                y: z.ZodNumber;
                w: z.ZodNumber;
                h: z.ZodNumber;
                low: z.ZodOptional<z.ZodNumber>;
            }, z.core.$strip>>>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"molecule">;
            id: z.ZodString;
            formula: z.ZodEnum<{
                H2O: "H2O";
                CO2: "CO2";
                SO2: "SO2";
                NO2: "NO2";
                H2S: "H2S";
                O3: "O3";
            }>;
            show: z.ZodOptional<z.ZodArray<z.ZodEnum<{
                pairs: "pairs";
                angle: "angle";
                charge: "charge";
            }>>>;
            label: z.ZodOptional<z.ZodString>;
            guess: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"schematic">;
            id: z.ZodString;
            circuit: z.ZodObject<{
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
            label: z.ZodOptional<z.ZodString>;
            trace: z.ZodOptional<z.ZodString>;
            guess: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"rewire">;
            target: z.ZodString;
            trace: z.ZodOptional<z.ZodString>;
            circuit: z.ZodOptional<z.ZodObject<{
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
            }, z.core.$strict>>;
            change: z.ZodOptional<z.ZodObject<{
                id: z.ZodString;
                value: z.ZodOptional<z.ZodNumber>;
                closed: z.ZodOptional<z.ZodBoolean>;
            }, z.core.$strict>>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"circuit">;
            id: z.ZodString;
            wiring: z.ZodEnum<{
                series: "series";
                parallel: "parallel";
            }>;
            volts: z.ZodNumber;
            ohms: z.ZodArray<z.ZodNumber>;
            out: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
            label: z.ZodOptional<z.ZodString>;
            guess: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>, z.ZodObject<{
            focus: z.ZodOptional<z.ZodString>;
            params: z.ZodOptional<z.ZodArray<z.ZodObject<{
                key: z.ZodString;
                value: z.ZodNumber;
            }, z.core.$strict>>>;
            at: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
            type: z.ZodLiteral<"physics">;
            id: z.ZodString;
            model: z.ZodString;
            guess: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>, z.ZodObject<{
            focus: z.ZodOptional<z.ZodString>;
            params: z.ZodOptional<z.ZodArray<z.ZodObject<{
                key: z.ZodString;
                value: z.ZodNumber;
            }, z.core.$strict>>>;
            at: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
            type: z.ZodLiteral<"tune">;
            target: z.ZodString;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"ray">;
            id: z.ZodString;
            from: z.ZodEnum<{
                ice: "ice";
                water: "water";
                air: "air";
                glass: "glass";
                diamond: "diamond";
            }>;
            to: z.ZodEnum<{
                ice: "ice";
                water: "water";
                air: "air";
                glass: "glass";
                diamond: "diamond";
            }>;
            angle: z.ZodNumber;
            label: z.ZodOptional<z.ZodString>;
            guess: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"adjust">;
            target: z.ZodString;
            show: z.ZodOptional<z.ZodArray<z.ZodEnum<{
                pairs: "pairs";
                angle: "angle";
                charge: "charge";
            }>>>;
            wiring: z.ZodOptional<z.ZodEnum<{
                series: "series";
                parallel: "parallel";
            }>>;
            volts: z.ZodOptional<z.ZodNumber>;
            out: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
            angle: z.ZodOptional<z.ZodNumber>;
            from: z.ZodOptional<z.ZodEnum<{
                ice: "ice";
                water: "water";
                air: "air";
                glass: "glass";
                diamond: "diamond";
            }>>;
            to: z.ZodOptional<z.ZodEnum<{
                ice: "ice";
                water: "water";
                air: "air";
                glass: "glass";
                diamond: "diamond";
            }>>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"scene">;
            id: z.ZodString;
            parts: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                is: z.ZodEnum<{
                    pipe: "pipe";
                    solid: "solid";
                    text: "text";
                    line: "line";
                    box: "box";
                    dot: "dot";
                    shape: "shape";
                    block: "block";
                    word: "word";
                    thing: "thing";
                    ware: "ware";
                }>;
                x: z.ZodOptional<z.ZodNumber>;
                y: z.ZodOptional<z.ZodNumber>;
                text: z.ZodOptional<z.ZodString>;
                note: z.ZodOptional<z.ZodString>;
                look: z.ZodOptional<z.ZodEnum<{
                    gone: "gone";
                    plain: "plain";
                    bright: "bright";
                    faint: "faint";
                    ghost: "ghost";
                }>>;
                tone: z.ZodOptional<z.ZodEnum<{
                    right: "right";
                    wrong: "wrong";
                    mine: "mine";
                }>>;
                thing: z.ZodOptional<z.ZodEnum<{
                    ground: "ground";
                    lamp: "lamp";
                    file: "file";
                    drop: "drop";
                    ice: "ice";
                    coins: "coins";
                    tree: "tree";
                    bulb: "bulb";
                    cpu: "cpu";
                    earth: "earth";
                    ram: "ram";
                    person: "person";
                    server: "server";
                    sun: "sun";
                    moon: "moon";
                    people: "people";
                    astronaut: "astronaut";
                    torch: "torch";
                    laptop: "laptop";
                    phone: "phone";
                    shop: "shop";
                    factory: "factory";
                    bank: "bank";
                    cloud: "cloud";
                }>>;
                hands: z.ZodOptional<z.ZodNumber>;
                turn: z.ZodOptional<z.ZodNumber>;
                on: z.ZodOptional<z.ZodString>;
                hand: z.ZodOptional<z.ZodNumber>;
                r: z.ZodOptional<z.ZodNumber>;
                ry: z.ZodOptional<z.ZodNumber>;
                sides: z.ZodOptional<z.ZodNumber>;
                from: z.ZodOptional<z.ZodString>;
                to: z.ZodOptional<z.ZodString>;
                x2: z.ZodOptional<z.ZodNumber>;
                y2: z.ZodOptional<z.ZodNumber>;
                arrow: z.ZodOptional<z.ZodBoolean>;
                thick: z.ZodOptional<z.ZodBoolean>;
                around: z.ZodOptional<z.ZodNumber>;
                about: z.ZodOptional<z.ZodString>;
                by: z.ZodOptional<z.ZodString>;
                side: z.ZodOptional<z.ZodEnum<{
                    left: "left";
                    right: "right";
                    above: "above";
                    below: "below";
                }>>;
                solid: z.ZodOptional<z.ZodEnum<{
                    cuboid: "cuboid";
                    prism: "prism";
                    pyramid: "pyramid";
                }>>;
                size: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
                names: z.ZodOptional<z.ZodArray<z.ZodString>>;
                letters: z.ZodOptional<z.ZodBoolean>;
                at: z.ZodOptional<z.ZodNumber>;
                ware: z.ZodOptional<z.ZodEnum<{
                    trough: "trough";
                    rod: "rod";
                    cylinder: "cylinder";
                    person: "person";
                    boat: "boat";
                    flask: "flask";
                    "distilling-flask": "distilling-flask";
                    "conical-flask": "conical-flask";
                    beaker: "beaker";
                    "test-tube": "test-tube";
                    bottle: "bottle";
                    condenser: "condenser";
                    adapter: "adapter";
                    thermometer: "thermometer";
                    burner: "burner";
                    burette: "burette";
                    funnel: "funnel";
                    "separating-funnel": "separating-funnel";
                    bike: "bike";
                    cyclist: "cyclist";
                    car: "car";
                    cart: "cart";
                }>>;
                fill: z.ZodOptional<z.ZodNumber>;
                liquid: z.ZodOptional<z.ZodEnum<{
                    blue: "blue";
                    red: "red";
                    green: "green";
                    white: "white";
                    clear: "clear";
                    yellow: "yellow";
                    orange: "orange";
                    pink: "pink";
                    purple: "purple";
                    brown: "brown";
                }>>;
            }, z.core.$strict>>;
            label: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"grow">;
            target: z.ZodString;
            add: z.ZodOptional<z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                is: z.ZodEnum<{
                    pipe: "pipe";
                    solid: "solid";
                    text: "text";
                    line: "line";
                    box: "box";
                    dot: "dot";
                    shape: "shape";
                    block: "block";
                    word: "word";
                    thing: "thing";
                    ware: "ware";
                }>;
                x: z.ZodOptional<z.ZodNumber>;
                y: z.ZodOptional<z.ZodNumber>;
                text: z.ZodOptional<z.ZodString>;
                note: z.ZodOptional<z.ZodString>;
                look: z.ZodOptional<z.ZodEnum<{
                    gone: "gone";
                    plain: "plain";
                    bright: "bright";
                    faint: "faint";
                    ghost: "ghost";
                }>>;
                tone: z.ZodOptional<z.ZodEnum<{
                    right: "right";
                    wrong: "wrong";
                    mine: "mine";
                }>>;
                thing: z.ZodOptional<z.ZodEnum<{
                    ground: "ground";
                    lamp: "lamp";
                    file: "file";
                    drop: "drop";
                    ice: "ice";
                    coins: "coins";
                    tree: "tree";
                    bulb: "bulb";
                    cpu: "cpu";
                    earth: "earth";
                    ram: "ram";
                    person: "person";
                    server: "server";
                    sun: "sun";
                    moon: "moon";
                    people: "people";
                    astronaut: "astronaut";
                    torch: "torch";
                    laptop: "laptop";
                    phone: "phone";
                    shop: "shop";
                    factory: "factory";
                    bank: "bank";
                    cloud: "cloud";
                }>>;
                hands: z.ZodOptional<z.ZodNumber>;
                turn: z.ZodOptional<z.ZodNumber>;
                on: z.ZodOptional<z.ZodString>;
                hand: z.ZodOptional<z.ZodNumber>;
                r: z.ZodOptional<z.ZodNumber>;
                ry: z.ZodOptional<z.ZodNumber>;
                sides: z.ZodOptional<z.ZodNumber>;
                from: z.ZodOptional<z.ZodString>;
                to: z.ZodOptional<z.ZodString>;
                x2: z.ZodOptional<z.ZodNumber>;
                y2: z.ZodOptional<z.ZodNumber>;
                arrow: z.ZodOptional<z.ZodBoolean>;
                thick: z.ZodOptional<z.ZodBoolean>;
                around: z.ZodOptional<z.ZodNumber>;
                about: z.ZodOptional<z.ZodString>;
                by: z.ZodOptional<z.ZodString>;
                side: z.ZodOptional<z.ZodEnum<{
                    left: "left";
                    right: "right";
                    above: "above";
                    below: "below";
                }>>;
                solid: z.ZodOptional<z.ZodEnum<{
                    cuboid: "cuboid";
                    prism: "prism";
                    pyramid: "pyramid";
                }>>;
                size: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
                names: z.ZodOptional<z.ZodArray<z.ZodString>>;
                letters: z.ZodOptional<z.ZodBoolean>;
                at: z.ZodOptional<z.ZodNumber>;
                ware: z.ZodOptional<z.ZodEnum<{
                    trough: "trough";
                    rod: "rod";
                    cylinder: "cylinder";
                    person: "person";
                    boat: "boat";
                    flask: "flask";
                    "distilling-flask": "distilling-flask";
                    "conical-flask": "conical-flask";
                    beaker: "beaker";
                    "test-tube": "test-tube";
                    bottle: "bottle";
                    condenser: "condenser";
                    adapter: "adapter";
                    thermometer: "thermometer";
                    burner: "burner";
                    burette: "burette";
                    funnel: "funnel";
                    "separating-funnel": "separating-funnel";
                    bike: "bike";
                    cyclist: "cyclist";
                    car: "car";
                    cart: "cart";
                }>>;
                fill: z.ZodOptional<z.ZodNumber>;
                liquid: z.ZodOptional<z.ZodEnum<{
                    blue: "blue";
                    red: "red";
                    green: "green";
                    white: "white";
                    clear: "clear";
                    yellow: "yellow";
                    orange: "orange";
                    pink: "pink";
                    purple: "purple";
                    brown: "brown";
                }>>;
            }, z.core.$strict>>>;
            change: z.ZodOptional<z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                x: z.ZodOptional<z.ZodNumber>;
                y: z.ZodOptional<z.ZodNumber>;
                text: z.ZodOptional<z.ZodString>;
                note: z.ZodOptional<z.ZodString>;
                look: z.ZodOptional<z.ZodEnum<{
                    gone: "gone";
                    plain: "plain";
                    bright: "bright";
                    faint: "faint";
                    ghost: "ghost";
                }>>;
                tone: z.ZodOptional<z.ZodEnum<{
                    right: "right";
                    wrong: "wrong";
                    mine: "mine";
                }>>;
                r: z.ZodOptional<z.ZodNumber>;
                ry: z.ZodOptional<z.ZodNumber>;
                on: z.ZodOptional<z.ZodString>;
                fill: z.ZodOptional<z.ZodNumber>;
                liquid: z.ZodOptional<z.ZodEnum<{
                    blue: "blue";
                    red: "red";
                    green: "green";
                    white: "white";
                    clear: "clear";
                    yellow: "yellow";
                    orange: "orange";
                    pink: "pink";
                    purple: "purple";
                    brown: "brown";
                }>>;
            }, z.core.$strict>>>;
            spread: z.ZodOptional<z.ZodNumber>;
            clear: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"show">;
            target: z.ZodString;
        }, z.core.$strict>, z.ZodObject<{
            type: z.ZodLiteral<"ask">;
            question: z.ZodString;
            options: z.ZodOptional<z.ZodArray<z.ZodString>>;
            replies: z.ZodOptional<z.ZodArray<z.ZodString>>;
            answer: z.ZodOptional<z.ZodString>;
            point: z.ZodOptional<z.ZodNumber>;
            of: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>], "type">>;
    }, z.core.$strict>>;
    wonder: z.ZodOptional<z.ZodArray<z.ZodString>>;
    last: z.ZodOptional<z.ZodBoolean>;
    more: z.ZodOptional<z.ZodBoolean>;
    replyTo: z.ZodOptional<z.ZodArray<z.ZodString>>;
    notes: z.ZodOptional<z.ZodObject<{
        words: z.ZodArray<z.ZodObject<{
            word: z.ZodString;
            en: z.ZodOptional<z.ZodString>;
            def: z.ZodString;
            tex: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>>;
        learned: z.ZodArray<z.ZodString>;
        careful: z.ZodOptional<z.ZodArray<z.ZodString>>;
    }, z.core.$strict>>;
    replan: z.ZodOptional<z.ZodBoolean>;
    correction: z.ZodOptional<z.ZodBoolean>;
    covers: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
    missed: z.ZodOptional<z.ZodArray<z.ZodNumber>>;
    lesson: z.ZodOptional<z.ZodString>;
}, z.core.$strict>;
export type TeachArgs = z.infer<typeof TeachArgsSchema>;
export declare const LocaleSchema: z.ZodEnum<{
    zh: "zh";
    en: "en";
}>;
export declare const CursorSchema: z.ZodObject<{
    segmentId: z.ZodString;
    step: z.ZodNumber;
}, z.core.$strip>;
/** 问的话留这么长就够认出来了，原话在对话里。 */
export declare const QUESTION_MAX = 300;
export declare const CircledSchema: z.ZodType<Circled>;
export declare const ToldLineSchema: z.ZodType<ToldLine>;
export declare const LectureSchema: z.ZodType<Lecture>;
export declare const SegmentSchema: z.ZodType<Segment>;
//# sourceMappingURL=schema.d.ts.map