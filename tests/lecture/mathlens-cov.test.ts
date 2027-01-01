import {describe,expect,it} from 'vitest'
import {covarianceAt,zerocov} from '../../src/model/lecture/labs/mathlens-cov.js'

describe('协方差为零与独立',()=>{
  it('中列从 2/3 降为 0，左右对称。半程两侧各有 5/18 联合质量',()=>{
    const p={mix:100,column:0}
    expect(covarianceAt(p,0)).toMatchObject({independent:true,given:2/3})
    expect(covarianceAt(p,3)).toMatchObject({middle:1/3,outer:5/6,negative:-5/18,positive:5/18,independent:false})
    expect(covarianceAt(p,6)).toMatchObject({middle:0,outer:1,exy:0,covariance:0,independent:false})
    expect(zerocov.study.forecast!.read(p,6)).toBe(0)
    expect(zerocov.study.forecast!.read({...p,column:-1},6)).toBe(100)
    expect(zerocov.study.forecast!.read({...p,mix:75},6)).toBeCloseTo(100/6,12)
  })
  it('枚举 X、B 和选择开关三者的联合分布，复算六格概率和交叉项',()=>{
    for(const mix of [0,5,50,75,100])for(const t of [0,1.42,3,6])for(const column of [-1,0,1]){
      const a=covarianceAt({mix,column},t),lambda=mix*t/600
      let ex=0,ey=0,exy=0,total=0,chosen=0,productLaw=true
      for(const x of [-1,0,1]){
        const mass=[0,0]
        for(const b of [0,1])for(const useSquare of [0,1]){
          const y=useSquare?x**2:b
          const weight=(b?2:1)/9*(useSquare?lambda:1-lambda)
          mass[y]=mass[y]!+weight
          total+=weight
          ex+=x*weight
          ey+=y*weight
          exy+=x*y*weight
          if(x===column)chosen+=y*weight
        }
        expect(mass[0]!+mass[1]!).toBeCloseTo(1/3,14)
        if(Math.abs(mass[1]!-2/9)>1e-10)productLaw=false
      }
      expect(total).toBeCloseTo(1,14)
      expect(ey).toBeCloseTo(2/3,14)
      expect(a.mean).toBeCloseTo(ey,14)
      expect(a.given).toBeCloseTo(chosen*3,14)
      expect(a.covariance).toBeCloseTo(exy-ex*ey,14)
      expect(a.independent).toBe(productLaw)
    }
    expect(covarianceAt({mix:1e-16,column:0},6).independent).toBe(false)
  })
})
