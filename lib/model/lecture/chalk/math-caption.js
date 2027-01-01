import { gapOf, regionText } from './math-regions.js';
import { dot, minus } from './math-geometry.js';
/** Use the same solved frame as the drawing. Numbers already on the picture stay there. */
export function captionFor(a, id, zh) {
    const part = a.scene.parts.find(p => p.id === id);
    if (!part)
        return;
    const say = (cn, en) => zh ? cn : en;
    const m = a.marks.find(mark => mark.part.id === id);
    if (m) {
        if (m.region)
            return m.region.area === undefined ? undefined : regionText(m.region, zh);
        if (m.part.kind === 'vertex')
            return m.f.poly[2] > 0 ? say('对称轴穿过抛物线最低处。', 'The axis passes through the lowest point.') : say('对称轴穿过抛物线最高处。', 'The axis passes through the highest point.');
        if (m.part.kind === 'integral') {
            const reversed = Number(m.part.from) > Number(m.part.to);
            if (reversed)
                return m.part.unsigned ? say('换积分方向，几何面积不变。', 'Geometric area is independent of direction.') :
                    say('交换上下限，积分变号。', 'Reversing the limits changes the sign.');
            if (m.sum !== undefined)
                return say('每个矩形取中点的高度。调整矩形数，可以对照积分值。', 'Each rectangle samples its midpoint. Compare the sum with the integral.');
            if (m.part.unsigned)
                return m.g ? say('每条竖带都取两条曲线的高度差的绝对值。', 'Each strip uses the absolute gap between curves.') :
                    say('在横轴下方的部分也按正面积计。', 'Regions below the axis also count positively.');
            return m.g ? say('用第一条曲线的高度减去第二条曲线的高度。上下交换，符号也变。', 'Subtract the second height from the first. Their order determines the sign.') :
                say('从左往右，横轴上方计正，下方计负。', 'Moving rightward, area above the axis counts positively and area below negatively.');
        }
        if (m.part.kind === 'cross') {
            if (!m.roots || !m.roots.length)
                return;
            if (!gapOf(m.f, m.g) && (!m.f.poly || m.g && !m.g.poly))
                return say('在显示区间采样后定位交点，可能漏掉相切点。', 'Sampled intersections in this window may miss tangencies.');
            if (!m.g)
                return say('曲线到达横轴时，函数值等于 0。', 'Every marked point has zero height.');
            return say('同一个横坐标，两条曲线的高度也相同。', 'Both curves reach the same height at the same x.');
        }
        if (m.second !== undefined)
            return say('横着走 Δx，比较两端的高度变化。', 'Move by Δx and compare the endpoint heights.');
        if (m.slope !== undefined) {
            if (m.part.kind === 'secant')
                return say('两点重合，取割线斜率的极限。', 'When the points coincide, use the limiting slope.');
            return m.slope === 0 ? say('这里的切线水平，单靠这一点还不能判断极值。', 'A horizontal tangent alone does not imply an extremum.') :
                m.slope > 0 ? say('沿切线向右走，高度增加。', 'The tangent rises to the right.') :
                    say('沿切线向右走，高度降低。', 'The tangent falls to the right.');
        }
        return;
    }
    if (part.kind === 'shift')
        return say('先按横纵比例伸缩，再把各点移动相同的距离。', 'Scale first, then translate each point by the same displacement.');
    const o = a.geo.find(g => g.part.id === id);
    if (o) {
        if (part.kind === 'foot' && o.via) {
            const [A, B] = o.via, H = o.ps[0];
            if (A && B && dot(minus(H, A), minus(H, B)) > 0)
                return say('垂足在延长线上。到直线的距离比到线段的距离短。', 'The foot lies on the extension. The segment is farther away than its line.');
            return say('直角记号处就是垂足。沿垂线到直线的路最短。', 'The perpendicular is the shortest route to the line.');
        }
        if (part.kind === 'orbit') {
            if (o.via?.[1]?.[0] === 1 && o.via?.[0]?.every(x => x === 0))
                return say('点的横坐标是余弦，纵坐标是正弦。', 'On the unit circle, x is the cosine and y is the sine.');
            return say('旋转时，圆心到点的距离不变。', 'The distance to the center stays fixed as the point rotates.');
        }
        if (part.kind === 'mid' && (part.t === undefined || part.t === .5))
            return say('两端移动后，中点到两端仍然等距。', 'The midpoint stays equally far from the two endpoints.');
        if (part.kind === 'center') {
            if (part.mode === 'centroid')
                return say('从顶点连到对边中点，三条中线交在同一点。', 'All three medians meet at the centroid.');
            if (part.mode === 'circumcenter')
                return say('三条中垂线交点到三个顶点等距。', 'The perpendicular bisectors meet at a point equidistant from the vertices.');
            return say('三条高所在的直线相交于垂心。', 'The three altitude lines meet at the orthocenter.');
        }
        if (part.kind === 'combine') {
            if (part.op === 'project' && o.via) {
                const [u, v] = o.via;
                if (u && v && dot(u, v) < 0)
                    return say('内积为负，投影与目标向量反向。', 'A negative dot product reverses the projected direction.');
                return say('原向量与投影之差垂直于目标方向。', 'The residual is perpendicular to the target direction.');
            }
            if (part.op === 'dot')
                return say('对应分量相乘再相加，结果是一个数。', 'Multiply corresponding components and add. The result is a scalar.');
        }
        if (part.kind === 'matrix') {
            if (o.value === 0)
                return say('两个独立方向被压到同一条直线上，或全落在原点。', 'The image collapses to a line or the origin.');
            if (o.value < 0)
                return say('行列式为负，方向翻转。面积倍数取它的绝对值。', 'Negative determinant reverses orientation. Its magnitude scales area.');
            if (o.value === 1)
                return say('面积保持不变，长度和角度却未必保留。', 'Area is preserved. Lengths and angles need not be.');
            return say('虚线是输入，实线是像。面积倍数由行列式决定。', 'Dashed inputs map to solid outputs. The determinant gives the area factor.');
        }
        if (part.kind === 'polygon' && o.ps.length === 3 && o.value === 0)
            return say('三个顶点已在同一直线上。', 'The three points now lie on a line.');
    }
    if (part.kind === 'summary') {
        const stat = part.show;
        if (stat === 'mean' || stat === 'median') {
            const d = a.data.find(s => s.part.id === part.of);
            if (d?.stats.some(k => k.part.show === 'mean') && d.stats.some(k => k.part.show === 'median')) {
                return d.mean === d.median ? say('两个位置重合。试着只移动最右端的数。', 'Both positions coincide. Try moving just the rightmost value.') :
                    say('均值看每个数的大小，中位数看排序后居中的位置。', 'The mean uses every magnitude. The median looks at the middle after sorting.');
            }
            return stat === 'mean' ? say('把每个点看成同样重，均值就是平衡点。', 'Give every dot equal mass. The mean is their balance point.') :
                say('排序后看中间。数据个数为偶数时，取中间两项的平均。', 'Sort first. With an even count, average the middle pair.');
        }
        if (stat === 'fit')
            return say('竖线是残差。拟合线让残差平方和最小。', 'The vertical residuals have the smallest possible sum of squares.');
        if (stat === 'correlation')
            return say('相关系数量的是线性关联，不能据此判断因果。', 'Correlation measures linear association. It does not establish causation.');
        if (stat === 'variance' || stat === 'sample')
            return stat === 'variance' ? say('离均差平方和除以总体大小 n。', 'Divide the sum of squared deviations by the population size n.') : say('先用样本均值，再把离均差平方和除以 n − 1。', 'Use the sample mean and divide the squared deviations by n − 1.');
    }
    return;
}
//# sourceMappingURL=math-caption.js.map