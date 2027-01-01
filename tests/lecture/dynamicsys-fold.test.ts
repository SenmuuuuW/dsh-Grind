import {describe,expect,it} from 'vitest'
import {convolution,folding,foldsum,outputs} from '../../src/model/lecture/labs/dynamicsys-fold.js'

const p={x0:1,x1:2,x2:3,h0:2,h1:-1,h2:1,n:2}
describe('dynamicsys · foldsum',()=>{
  it('反折后按下标对齐，负样本抵消而不取绝对值',()=>{
    expect(convolution(p).y).toEqual([2,3,5,-1,3])
    expect(convolution({...p,h1:1}).y).toEqual([2,5,9,5,3])
    expect(folding(p,7)).toMatchObject({terms:[1,-2,6],sum:5,n:2})
    expect(folding({...p,n:3},9)).toMatchObject({terms:[0,2,-3],sum:-1,n:3})
    expect(folding({...p,n:0},9)).toMatchObject({terms:[2,0,0],sum:2,n:0})
    expect(folding({...p,n:4},11)).toMatchObject({terms:[0,0,3],sum:3,n:4})
  })
  it('移位时没有小数列的乘积，逐列推进并能回退',()=>{
    expect(folding(p,.8)).toMatchObject({stage:'flip',count:0})
    expect(folding(p,1.5)).toMatchObject({stage:'align',n:0,count:0})
    expect(folding(p,5.25)).toMatchObject({stage:'slide',count:0,done:false})
    expect(foldsum.spec.sample(p,5.25,true).metrics[0]!.value).toBe('—')
    expect(folding(p,6)).toMatchObject({count:1,sum:1,done:false})
    expect(folding(p,6.4)).toMatchObject({count:2,sum:-1,done:false})
    expect(folding(p,6.6)).toMatchObject({count:3,sum:5,done:true})
    expect(folding(p,7.2)).toEqual(folding(p,7))
    expect(folding(p,-1)).toEqual(folding(p,0))
  })
  it('独立按 i+j=n 散加每一对，验证全部下标与标尺',()=>{
    for(const x0 of [-4,0,4])for(const h2 of [-4,0,4])for(const n of outputs){
      const data={...p,n,x0,h2,x1:0,h1:-4}
      const sum=[0,0,0,0,0]
      ;[x0,0,3].forEach((x,i)=>[2,-4,h2].forEach((h,j)=>{sum[i+j]=sum[i+j]!+x*h}))
      const a=convolution(data),f=foldsum.study.forecast!
      expect(a.y).toEqual(sum)
      expect(Math.max(...sum.map(Math.abs))).toBeLessThanOrEqual(a.bound)
      expect(f.read(data,foldsum.spec.duration(data))).toBe(sum[n])
    }
  })
})
