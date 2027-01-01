/** 主题归到哪一科：书架按它分组，封面按它挑。平常人怎么说，就要认得怎么说。 */
import { describe, expect, it } from 'vitest'

import { subjectOf } from '../src/client/ui/cover.js'

describe('主题归科目', () => {
  it.each([
    ['学习强化学习', 'ai'], ['深度学习入门', 'ai'], ['大模型是怎么训练的', 'ai'], ['Reinforcement learning', 'ai'], ['有机化学', 'chemistry'], ['化学反应速率', 'chemistry'], ['铁为什么会生锈', 'chemistry'],
    ['雪花为啥都是六个角的啊', 'physics'], ['彩虹是怎么来的', 'physics'], ['为啥月亮有时候圆有时候弯啊', 'astronomy'], ['Why is the moon round', 'astronomy'],
    ['恐龙是怎么灭绝的', 'biology'], ['血为什么是红的', 'biology'], ['阿司匹林这种药怎么起作用', 'medicine'],
    ['我想学线性代数', 'math'], ['概率论与数理统计', 'stats'], ['Python 列表和 for 循环', 'code'], ['HTTP 缓存', 'network'], ['CPU 是怎么从内存里取数据的', 'hardware'], ['电路分析', 'engineering'], ['两个电池并在一起给一个电阻供电，每条支路电流怎么算', 'engineering'], ['电池为什么会没电', 'chemistry'], ['二叉搜索树删掉有两个孩子的结点', 'code'], ['箱子放在斜坡上，绕过滑轮吊着重物', 'physics'], ['曲线 y = x³ 和直线 y = x 围成的面积', 'math'],
    ['供给和需求', 'economy'], ['会计入门', 'business'], ['罗马帝国', 'history'], ['合同法', 'law'], ['康德的伦理学', 'philosophy'], ['为什么会焦虑', 'psychology'], ['板块运动和地震', 'geography'],
    ['乐理入门', 'music'], ['素描基础', 'art'], ['雅思写作', 'language'], ['Training for a marathon', 'sport'], ['怎么做一碗面', 'life'], ['怎么跟邻居相处', 'other'],
    ['马尔可夫决策过程', 'ai'], ['热学小课本 冷却', 'physics'], ['世界史', 'history'], ['中国近代史', 'history'], ['音乐史', 'music'], ['供需', 'economy'], ['博弈论', 'economy'], ['比特币', 'code'], ['Excel 函数', 'code'], ['密码学', 'math'], ['红楼梦', 'language'], ['信号与系统', 'engineering'], ['逻辑回归', 'stats'], ['围棋', 'life'], ['How plants react to light', 'biology'],
  ])('%s → %s', (title, subject) => { expect(subjectOf(title)).toBe(subject) })
})
