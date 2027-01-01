import { factor } from './wave-units.js';
/** Numeric inputs only. Use the same sine/cosine convention as the solver.
 * x, t and y use the units printed at the formula. Flag rounded coefficients. */
export function formula(w, n) {
    let exact = true;
    function format(v) {
        const rounded = Number(v.toPrecision(8));
        if (Math.abs(rounded - v) > Math.abs(v) * 1e-14)
            exact = false;
        const [mantissa, exponent] = String(rounded).split('e');
        return exponent ? `(${mantissa}\\cdot10^{${Number(exponent)}})` : mantissa;
    }
    const shift = w.origin ? '(x' + (w.origin < 0 ? '+' : '-') + format(Math.abs(w.origin)) + ')' : 'x';
    const travel = !w.sign ? '' : (w.sign === 1 ? '-' : '+') + (w.wavelength === 1 ? shift : `\\frac{${shift}}{${format(w.wavelength)}}`);
    const phase = (w.phase % 360) / 360;
    let offset = '';
    if (phase) {
        const v = Math.abs(phase);
        let p = '';
        for (let d = 1; d <= 360; d++) {
            const numerator = Math.round(v * d);
            if (numerator > 0 && Math.abs(v - numerator / d) <= 4 * Number.EPSILON) {
                p = `\\frac{${numerator}}{${d}}`;
                break;
            }
        }
        offset = (phase > 0 ? '+' : '-') + (p || format(v));
    }
    const amplitude = w.amplitude / factor(n.unit);
    const amp = amplitude === 1 ? '' : format(amplitude);
    const period = w.hz === 1 ? 't' : format(w.hz) + 't';
    return `$y${exact ? '=' : '\\approx '}${amp}\\${w.form}\\!\\left[2\\pi\\left(${period}${travel}${offset}\\right)\\right]$`;
}
//# sourceMappingURL=wave-formula.js.map