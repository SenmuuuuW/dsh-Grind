/** 有些服务不收一把现成的 API Key，要拿两把钥匙把每次请求签个名。签法照各家文档，密钥只在这里用。 */
import { createHash, createHmac } from 'node:crypto'

const sha256 = (data: string): string => createHash('sha256').update(data, 'utf8').digest('hex')
const hmac = (key: string | Buffer, data: string): Buffer => createHmac('sha256', key).update(data, 'utf8').digest()

/** 腾讯云 TC3-HMAC-SHA256。返回要加的请求头。 */
export function tencentHeaders({ id, key, host, service, action, version, region, body, now }: {
  readonly id: string; readonly key: string; readonly host: string; readonly service: string; readonly action: string
  readonly version: string; readonly region: string; readonly body: string; readonly now: Date
}): Record<string, string> {
  const stamp = String(Math.floor(now.getTime() / 1000))
  const day = now.toISOString().slice(0, 10)
  const type = 'application/json; charset=utf-8'
  const request = ['POST', '/', '', `content-type:${type}\nhost:${host}\n`, 'content-type;host', sha256(body)].join('\n')
  const scope = `${day}/${service}/tc3_request`
  const signing = hmac(hmac(hmac(`TC3${key}`, day), service), 'tc3_request')
  const signature = hmac(signing, ['TC3-HMAC-SHA256', stamp, scope, sha256(request)].join('\n')).toString('hex')
  return {
    authorization: `TC3-HMAC-SHA256 Credential=${id}/${scope}, SignedHeaders=content-type;host, Signature=${signature}`,
    'content-type': type, 'x-tc-action': action, 'x-tc-version': version, 'x-tc-timestamp': stamp, 'x-tc-region': region,
  }
}

/** AWS 的 SigV4。`headers` 里的都签进去，返回的比它多三个。 */
export function awsHeaders({ id, key, method, url, region, service, headers = {}, body = '', now }: {
  readonly id: string; readonly key: string; readonly method: string; readonly url: URL; readonly region: string; readonly service: string
  readonly headers?: Readonly<Record<string, string>>; readonly body?: string; readonly now: Date
}): Record<string, string> {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '')
  const day = stamp.slice(0, 8)
  const all: Record<string, string> = { ...headers, host: url.host, 'x-amz-date': stamp }
  const names = Object.keys(all).map((name) => name.toLowerCase()).sort()
  const query = [...url.searchParams].map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`).sort().join('&')
  const request = [method, url.pathname, query, ...names.map((name) => `${name}:${all[name]!.trim()}`), '', names.join(';'), sha256(body)].join('\n')
  const scope = `${day}/${region}/${service}/aws4_request`
  const signing = hmac(hmac(hmac(hmac(`AWS4${key}`, day), region), service), 'aws4_request')
  const signature = hmac(signing, ['AWS4-HMAC-SHA256', stamp, scope, sha256(request)].join('\n')).toString('hex')
  const { host: _, ...sent } = all
  return { ...sent, authorization: `AWS4-HMAC-SHA256 Credential=${id}/${scope}, SignedHeaders=${names.join(';')}, Signature=${signature}` }
}

/** 科大讯飞：签名放在 WebSocket 的地址里。 */
export function xunfeiUrl({ base, id, key, now }: { readonly base: string; readonly id: string; readonly key: string; readonly now: Date }): string {
  const url = new URL(base)
  const date = now.toUTCString()
  const signature = hmac(key, `host: ${url.host}\ndate: ${date}\nGET ${url.pathname} HTTP/1.1`).toString('base64')
  const authorization = Buffer.from(`api_key="${id}", algorithm="hmac-sha256", headers="host date request-line", signature="${signature}"`).toString('base64')
  url.searchParams.set('authorization', authorization)
  url.searchParams.set('date', date)
  url.searchParams.set('host', url.host)
  return url.href
}

/** 有道智云 v3：长的文字只取头尾各 10 个字。 */
export function youdaoSign({ id, key, text, salt, now }: { readonly id: string; readonly key: string; readonly text: string; readonly salt: string; readonly now: Date }): { readonly sign: string; readonly curtime: string } {
  const curtime = String(Math.floor(now.getTime() / 1000))
  const letters = [...text]
  const short = letters.length > 20 ? `${letters.slice(0, 10).join('')}${letters.length}${letters.slice(-10).join('')}` : text
  return { sign: sha256(`${id}${short}${salt}${curtime}${key}`), curtime }
}

/** 华为云 SDK-HMAC-SHA256。算签名时地址末尾要补一条斜杠，真正请求的不用。 */
export function huaweiHeaders({ id, key, url, body, now }: { readonly id: string; readonly key: string; readonly url: URL; readonly body: string; readonly now: Date }): Record<string, string> {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '')
  const request = ['POST', `${url.pathname}/`, '', `content-type:application/json\nhost:${url.host}\nx-sdk-date:${stamp}\n`, 'content-type;host;x-sdk-date', sha256(body)].join('\n')
  const signature = hmac(key, ['SDK-HMAC-SHA256', stamp, sha256(request)].join('\n')).toString('hex')
  return { 'content-type': 'application/json', 'x-sdk-date': stamp, authorization: `SDK-HMAC-SHA256 Access=${id}, SignedHeaders=content-type;host;x-sdk-date, Signature=${signature}` }
}

const strict = (value: string): string => encodeURIComponent(value).replace(/[!'()*]/g, (one) => `%${one.charCodeAt(0).toString(16).toUpperCase()}`)

/** 阿里云老接口的签名：参数排好序，签完接在地址后面。 */
export function aliyunUrl({ base, id, key, salt, now, params }: { readonly base: string; readonly id: string; readonly key: string; readonly salt: string; readonly now: Date; readonly params: Readonly<Record<string, string>> }): string {
  const all: Record<string, string> = {
    ...params, AccessKeyId: id, Format: 'JSON', SignatureMethod: 'HMAC-SHA1', SignatureNonce: salt, SignatureVersion: '1.0', Timestamp: now.toISOString().replace(/\.\d+/, ''),
  }
  const query = Object.keys(all).sort().map((name) => `${strict(name)}=${strict(all[name]!)}`).join('&')
  const signature = createHmac('sha1', `${key}&`).update(`GET&${strict('/')}&${strict(query)}`, 'utf8').digest('base64')
  return `${base}/?${query}&Signature=${strict(signature)}`
}

/** 出门问问：几样东西用加号连起来，加号也算在里面。 */
export const mobvoiSign = (id: string, key: string, stamp: string): string => createHash('md5').update(`${id}+${key}+${stamp}`, 'utf8').digest('hex')
