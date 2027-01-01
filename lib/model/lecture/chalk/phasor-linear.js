import { divide, mag, minus, plus, scaled, times, zero } from './phasor-complex.js';
export class Singular extends Error {
}
/**
 * Small complex MNA systems. Keep a separate norm of the original stamps so
 * cancelling susceptances at an ideal resonance cannot be scaled back to 1.
 */
export class Matrix {
    size;
    a;
    norm;
    constructor(size) {
        this.size = size;
        this.a = Array.from({ length: size }, () => Array(size + 1).fill(zero));
        this.norm = Array.from({ length: size }, () => Array(size).fill(0));
    }
    stamp(row, column, x) {
        if (row < 0 || column < 0)
            return;
        const r = this.a[row];
        r[column] = plus(r[column], x);
        if (column < this.size) {
            const n = this.norm[row];
            n[column] = n[column] + mag(x);
        }
    }
    rhs(row, x) { this.stamp(row, this.size, x); }
    solve() {
        const n = this.size, mat = this.a;
        const colScale = new Float64Array(n);
        for (let i = 0; i < n; i++) {
            const r = mat[i], s = this.norm[i], max = Math.max(...s);
            if (!max)
                throw new Singular();
            for (let j = 0; j <= n; j++) {
                r[j] = scaled(r[j], 1 / max);
                if (j < n)
                    colScale[j] = Math.max(colScale[j], s[j] / max);
            }
        }
        for (let j = 0; j < n; j++) {
            if (!colScale[j])
                throw new Singular();
            for (const r of mat)
                r[j] = scaled(r[j], 1 / colScale[j]);
        }
        for (let k = 0; k < n; k++) {
            let pivot = k;
            for (let i = k + 1; i < n; i++)
                if (mag(mat[i][k]) > mag(mat[pivot][k]))
                    pivot = i;
            if (mag(mat[pivot][k]) <= 32 * Number.EPSILON)
                throw new Singular();
            const row = mat[pivot];
            mat[pivot] = mat[k];
            mat[k] = row;
            for (let i = k + 1; i < n; i++) {
                const target = mat[i];
                if (!mag(target[k]))
                    continue;
                const x = divide(target[k], row[k]);
                for (let j = k + 1; j <= n; j++)
                    target[j] = minus(target[j], times(x, row[j]));
            }
        }
        const x = Array(n).fill(zero);
        for (let i = n - 1; i >= 0; i--) {
            const row = mat[i];
            let value = row[n];
            for (let j = i + 1; j < n; j++)
                value = minus(value, times(row[j], x[j]));
            x[i] = divide(value, row[i]);
        }
        return x.map((v, i) => scaled(v, 1 / colScale[i]));
    }
}
//# sourceMappingURL=phasor-linear.js.map