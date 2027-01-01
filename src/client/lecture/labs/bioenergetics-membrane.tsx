/** 剖面图只标功能分区。复合体的轮廓是示意，不拟合分子结构。 */
import { seq } from './paper.js'
import { Letter, azure, gold, keyline, navy, shade, violet, wash } from './bioenergetics-ink.js'

/** 亲水头在外，两排疏水尾朝内。 */
export function Bilayer({w,cy,h,id}:{w:number;cy:number;h:number;id:string}){
  const n=Math.floor((w-12)/13.8)
  const span=(w-12)/n
  return <g data-bilayer="" transform={`translate(6 ${cy})`}>
    <rect x={0} y={-h/2} width={w-12} height={h} fill={wash}/>
    <rect x={0} y={-h/4} width={w-12} height={h/2} fill={shade(id)} opacity=".23"/>
    {[-1,1].map(face=><g key={face} transform={`scale(1 ${face})`}>
      {seq(n).map(i=><g key={i} transform={`translate(${(i+.5)*span} ${-h/2})`}>
        <path d={`M-2.6 3Q-4.5 8 -2 12L-3.4 ${h/2-1}M2.1 3L1 10 3 14 2 ${h/2-1}`} fill="none"
          stroke={keyline} strokeWidth={1.75} opacity=".62"/>
        <ellipse cy={2} rx={span*.413} ry={5.4} stroke={navy} fill={i%4===0?'#c1b2fa':'#dfd7fe'} strokeWidth={1.25}/>
        <path d="M-2.9 1q1.8-2.8 4.4-2" stroke="white" fill="none" strokeWidth={1.65}/>
      </g>)}
    </g>)}
  </g>
}

const bodies={
  I:'M-22 -14Q-31 -36 -15 -39Q-6 -42 1 -34C7 -43 26 -37 22 -19L21 22Q24 26 30 21C39 17 50 25 49 35C47 56 17 52 6 46L-10 46Q-25 45 -22 32Z',
  II:'M-17 -11Q-12 -19 0 -12Q19 -18 17 6L22 22C44 29 44 46 28 52Q13 61 1 50Q-19 57 -26 42C-31 26 -12 22 -17 -11Z',
  III:'M-26 -13C-36 -34 -14 -49 -2 -33C14 -51 33 -35 25 -13L24 17C29 39 13 47 -2 38C-8 47 -28 38 -24 21Z',
  IV:'M-25 -12C-31 -26 -23 -42 -13 -38L-2 -35Q10 -47 20 -35Q29 -27 22 -11L22 18C31 35 14 53 0 42Q-15 54 -28 37Q-31 32 -24 23Z',
}
const folds={
  I:'M-14 -29Q-5 -34 -5 -16V20Q-6 39 12 35L25 35Q35 43 42 35M11 -30L13 10',
  II:'M-8 -2Q-2 9 -10 29Q-15 43 -2 43M6 -4Q2 15 10 22M13 26Q36 24 32 41',
  III:'M-18 -24Q-11 -36 -6 -20L-9 19Q-13 32 -17 27M8 -25Q18 -29 17 -18L13 18Q8 35 19 28',
  IV:'M-18 -26Q-4 -37 -7 -20L-10 22Q-15 40 -22 31M6 -29Q15 -34 12 -14L9 21Q2 36 16 33',
}

type Site=keyof typeof bodies
export function Complex({x,y,s,id,site,active}:{x:number;y:number;s:number;id:string;site:Site;active:boolean}){
  const prefix=id+'-body-'+site
  return <g transform={`translate(${x} ${y}) scale(${s})`} data-complex={site}>
    <path id={prefix} d={bodies[site]} fill={site==='IV'?'#92dacc':site==='III'?'#ccb0ff':site==='II'?'#bed6ff':violet} stroke={navy} strokeWidth={3}/>
    <path d={bodies[site]} fill={shade(id)} opacity=".36"/>
    <path d={folds[site]} stroke={navy} opacity=".7" strokeWidth={4.5} fill="none"/>
    <path d={folds[site]} stroke="#fff" opacity=".82" transform="translate(-1.25 -1.2)" strokeWidth={2.7} fill="none"/>
    {site==='II'&&<g>
      <rect x={-12} y={26} width={43} height={21} rx={10} fill={gold} stroke={navy} strokeWidth={1.5}/>
      <Letter x={9.5} y={37} size={14}>FAD</Letter>
    </g>}
    <rect x={-16} y={-13} width={32} height={25} rx={9} fill={active?azure:'#f4f0ff'} stroke={navy} strokeWidth={1.9}/>
    <Letter y={-.5} size={18}>{site}</Letter>
  </g>
}

/** 剖面中的 c 环只画近侧，条纹和下方轴的转动共用一个角度。 */
export function Synthase({x,y,s,id,angle}:{x:number;y:number;s:number;id:string;angle:number}){
  const slots=seq(8).map(i=>(i*45+angle)*Math.PI/180)
  return <g transform={`translate(${x} ${y}) scale(${s})`} data-synthase={angle}>
    <path d="M-25 -16C-35 -18 -37 4 -34 16Q-32 24 -33 54Q-30 72 -18 74L-8 74" stroke={navy} strokeWidth={9} fill="none"/>
    <path d="M-25 -16C-35 -18 -37 4 -34 16Q-32 24 -33 54Q-30 72 -18 74L-8 74" stroke="#cdbcf6" strokeWidth={4.3} fill="none"/>
    <rect x={-6.5} y={13} width={13} height={50} rx={4} stroke={navy} strokeWidth={2.4} fill={gold}/>
    <path d="M-3 22V39" stroke="#fff" strokeWidth={2.5}/>
    <ellipse cy={-24} rx={25} ry={8} fill="#fff1bd" stroke={navy} strokeWidth={2.6}/>
    <rect x={-26} y={-24} width={52} height={50} fill={gold} stroke={navy} strokeWidth={2.2} rx={8}/>
    {slots.map((a,i)=>Math.cos(a)>0&&
      <rect key={i} x={22*Math.sin(a)-6*Math.cos(a)} y={-23} width={12*Math.cos(a)} height={49} rx={6}
        fill={i===0?'#ee913e':'#ffdf81'} stroke={navy} strokeWidth={1.5}/>)}
    <ellipse cy={26} rx={25} ry={6} fill={gold} stroke={navy} strokeWidth={2.1}/>
    <g transform="translate(0 60)">
      {seq(3).map(i=><g key={i} transform={`rotate(${120*i+60})`}>
        <ellipse cy={-13.8} rx={17} ry={16.5} fill="#d8c1ff" stroke={navy} strokeWidth={2.4}/>
        <path d="M-16 -9C-12 -10 7 -10 15 -22A16.5 16.5 0 0 1 -16 -9" fill={shade(id)}/>
        <path d="M-12 -19Q-9 -25 -3 -25" stroke="#fff" strokeWidth={2.8} fill="none"/>
      </g>)}
      <g transform={`rotate(${angle})`} data-shaft="">
        <path d="M-10 2Q-9 -7 0 -22Q10 -9 10 2A10 10 0 1 1 -10 2Z" fill={gold} stroke={navy} strokeWidth={2.1}/>
        <circle r="3.9" fill={navy}/>
      </g>
    </g>
  </g>
}
