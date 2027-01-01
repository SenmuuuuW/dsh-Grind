/** Durations are exact rational seconds until the shared integer timebase is chosen.
 * Rounding is reserved for labels. In particular 0.1+0.2 and 0.3 are the same event. */
export type Unit='ns'|'µs'|'ms'|'s'|'min'|'h'
export type Ratio={n:bigint;d:bigint}
export const zero:Ratio={n:0n,d:1n}
const seconds:Record<Unit,Ratio>={
  ns:{n:1n,d:1_000_000_000n},'µs':{n:1n,d:1_000_000n},ms:{n:1n,d:1_000n},
  s:{n:1n,d:1n},min:{n:60n,d:1n},h:{n:3600n,d:1n},
}
const names=new Map<string,Unit>([
  ['ns','ns'],['纳秒','ns'],['us','µs'],['µs','µs'],['μs','µs'],['微秒','µs'],
  ['ms','ms'],['毫秒','ms'],['s','s'],['sec','s'],['秒','s'],['min','min'],['分','min'],['分钟','min'],
  ['h','h'],['hr','h'],['小时','h'],['时','h'],
])
export function timeUnit(s:unknown):Unit {
  const u=typeof s==='string'?names.get(s.toLowerCase().replace(/^(nano|micro|milli)seconds?$/,(_,k:string)=>({nano:'ns',micro:'µs',milli:'ms'})[k]!)
    .replace(/^seconds?$|^secs?$/,'s').replace(/^minutes?$|^mins?$/,'min').replace(/^hours?$|^hrs?$/,'h').replace('秒钟','秒')):undefined
  if(!u)throw new Error('时间单位请写 ns、μs、ms、s、min 或 h。Specify a supported time unit.')
  return u
}
export function gcd(a:bigint,b:bigint){
  while(b!==0n)[a,b]=[b,a%b]
  return a<0n?-a:a
}
export const maxTick=(a:bigint,b:bigint)=>a>b?a:b
export const minTick=(a:bigint,b:bigint)=>a<b?a:b
export const orderTick=(a:bigint,b:bigint)=>a<b?-1:a>b?1:0
export function ratio(n:bigint,d:bigint):Ratio {
  if(d<=0n)throw new Error('分母必须是正数。Use a positive denominator.')
  const g=gcd(n,d)
  return {n:n/g,d:d/g}
}
export function decimal(value:number):Ratio {
  if(!Number.isFinite(value))throw new Error('参数要用有限数。Use finite numbers.')
  const [a,e='0']=String(value).split('e')
  const digits=(a!.split('.')[1]?.length??0)-Number(e)
  return ratio(BigInt(a!.replace('.',''))*10n**BigInt(Math.max(0,-digits)),10n**BigInt(Math.max(0,digits)))
}
export const multiply=(a:Ratio,b:Ratio)=>ratio(a.n*b.n,a.d*b.d)
export const divide=(a:Ratio,b:Ratio)=>ratio(a.n*b.d,a.d*b.n)
export const measured=(v:number,u:Unit)=>multiply(decimal(v),seconds[u])
export const duration=(bits:number,rate:number)=>divide(decimal(bits),multiply(decimal(rate),decimal(1e6)))

/** Compute the quotient without first converting very large common denominators to Infinity. */
export function numeric(n:bigint,d:bigint):number {
  if(!n)return 0
  if(n<0n)return -numeric(-n,d)
  if(n<=9007199254740991n&&d<=9007199254740991n)return Number(n)/Number(d)
  const digits=Math.max(0,22+String(d).length-String(n).length)
  return Number(String(n*10n**BigInt(digits)/d)+'e-'+digits)
}
export const convert=(n:number,from:Unit,to:Unit)=>{
  const q=divide(measured(n,from),seconds[to])
  return numeric(q.n,q.d)
}
export const textNumber=(x:number,digits=7)=>Number(x.toPrecision(digits)).toString()
export function clock(units:Unit[],times:Ratio[]) {
  const output=units[0]!
  // Include a multiple of 24 for intermediate positions even for integer-only schedules.
  let one=1n
  for(const v of [...times,...units.map(u=>seconds[u])])one=one/gcd(one,v.d)*v.d
  one*=24n
  const ticks=({n,d}:Ratio)=>n*(one/d)
  const base=(u:Unit)=>ticks(seconds[u])
  const value=(t:bigint,u=output)=>numeric(t,base(u))
  const label=(t:bigint,u=output)=>{
    const n=textNumber(value(t,u),8),r=decimal(Number(n))
    return (r.n*base(u)===t*r.d?'':'≈')+n
  }
  const withUnit=(t:bigint,u=output)=>label(t,u)+' '+u
  return {unit:output,ticks,base,value,label,withUnit}
}
export type Clock=ReturnType<typeof clock>
