import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import { check } from '../../../model/lecture/chalk/matter.js'
import { common } from './matter-common.js'
import { Equation, equationStyle } from './matter-equation.js'
import { Structure, structureStyle } from './matter-structure.js'
import { EnergyView, energyStyle } from './matter-energy.js'

export function View(props:ChalkViewProps) {
  const errors=check(props.scene)
  if(errors.length)return <div role="status">{props.hidden?(props.zh?'请核对题设。':'Check the inputs.'):errors.join(' ')}</div>
  const kind=props.scene.parts[0]?.kind
  return <div className="dt2-matter" key={props.scene.id}>
    <style>{common+(kind==='species'?equationStyle:kind==='energy'?energyStyle:structureStyle)}</style>
    {kind==='species'?<Equation {...props}/>:kind==='energy'?<EnergyView {...props}/>:<Structure {...props}/>}
  </div>
}
