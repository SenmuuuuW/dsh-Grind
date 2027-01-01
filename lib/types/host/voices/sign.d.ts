/** 腾讯云 TC3-HMAC-SHA256。返回要加的请求头。 */
export declare function tencentHeaders({ id, key, host, service, action, version, region, body, now }: {
    readonly id: string;
    readonly key: string;
    readonly host: string;
    readonly service: string;
    readonly action: string;
    readonly version: string;
    readonly region: string;
    readonly body: string;
    readonly now: Date;
}): Record<string, string>;
/** AWS 的 SigV4。`headers` 里的都签进去，返回的比它多三个。 */
export declare function awsHeaders({ id, key, method, url, region, service, headers, body, now }: {
    readonly id: string;
    readonly key: string;
    readonly method: string;
    readonly url: URL;
    readonly region: string;
    readonly service: string;
    readonly headers?: Readonly<Record<string, string>>;
    readonly body?: string;
    readonly now: Date;
}): Record<string, string>;
/** 科大讯飞：签名放在 WebSocket 的地址里。 */
export declare function xunfeiUrl({ base, id, key, now }: {
    readonly base: string;
    readonly id: string;
    readonly key: string;
    readonly now: Date;
}): string;
/** 有道智云 v3：长的文字只取头尾各 10 个字。 */
export declare function youdaoSign({ id, key, text, salt, now }: {
    readonly id: string;
    readonly key: string;
    readonly text: string;
    readonly salt: string;
    readonly now: Date;
}): {
    readonly sign: string;
    readonly curtime: string;
};
/** 华为云 SDK-HMAC-SHA256。算签名时地址末尾要补一条斜杠，真正请求的不用。 */
export declare function huaweiHeaders({ id, key, url, body, now }: {
    readonly id: string;
    readonly key: string;
    readonly url: URL;
    readonly body: string;
    readonly now: Date;
}): Record<string, string>;
/** 阿里云老接口的签名：参数排好序，签完接在地址后面。 */
export declare function aliyunUrl({ base, id, key, salt, now, params }: {
    readonly base: string;
    readonly id: string;
    readonly key: string;
    readonly salt: string;
    readonly now: Date;
    readonly params: Readonly<Record<string, string>>;
}): string;
/** 出门问问：几样东西用加号连起来，加号也算在里面。 */
export declare const mobvoiSign: (id: string, key: string, stamp: string) => string;
//# sourceMappingURL=sign.d.ts.map