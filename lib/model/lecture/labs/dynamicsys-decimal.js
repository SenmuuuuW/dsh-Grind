// 用输入数往返无损的十进制表示作同尺整数运算，区分恰好触界和相邻条件。
export function decimalGrid(...values) {
    const parts = values.map(value => {
        const [m, e] = String(value).split('e'), [i, f = ''] = m.split('.');
        return { n: BigInt(i + f), power: Number(e ?? 0) - f.length };
    });
    const base = Math.min(0, ...parts.map(a => a.power));
    const unit = 10n ** BigInt(-base);
    const get = (i) => parts[i].n * 10n ** BigInt(parts[i].power - base);
    const real = (n, dim = 1) => Number(`${n}e${base * dim}`);
    return { get, unit, real };
}
export function decimalProduct(...factors) {
    const { get, real } = decimalGrid(...factors);
    return real(factors.reduce((product, _, i) => product * get(i), 1n), factors.length);
}
//# sourceMappingURL=dynamicsys-decimal.js.map