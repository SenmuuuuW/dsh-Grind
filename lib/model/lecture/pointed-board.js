export function pointedBoard(prior, spot) {
    if (!spot)
        return;
    const ids = new Set();
    for (const m of [spot, ...spot.more ?? []]) {
        const [section, index, side] = m.at.split(':');
        const row = prior.find(p => p.id === section && !p.dropped)?.steps[Number(index)];
        const a = side === 'v' ? row?.beside : row?.do;
        if (!a)
            return;
        if ('target' in a)
            ids.add(a.target);
        else if ('id' in a)
            ids.add(a.id);
        else
            return;
    }
    return ids.size === 1 ? [...ids][0] : undefined;
}
//# sourceMappingURL=pointed-board.js.map