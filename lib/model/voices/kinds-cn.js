import { LANG } from './kind.js';
import { MINIMAX_VOICES, some } from './kinds-abroad.js';
const mp3 = ['mp3'];
const wav = ['wav'];
export const CN_KINDS = [
    {
        id: 'mimo', name: { zh: '小米 MiMo', en: 'Xiaomi MiMo' }, where: 'cn', base: 'https://api.xiaomimimo.com/v1', key: 'need', keyUrl: 'https://mimo.mi.com/platform/console', docs: 'https://mimo.mi.com/docs/zh-CN/api/audio/tts-post',
        models: ['mimo-v2.5-tts'], formats: wav, most: 1000, voices: some('冰糖 女=冰糖|茉莉 女=茉莉|苏打 男=苏打|白桦 男=白桦|Mia 英语女=Mia|Chloe 英语女=Chloe|Milo 英语男=Milo|Dean 英语男=Dean'),
        note: { zh: '现在限时免费。会中文和英语。买的是 Token Plan 的，服务地址换成 https://token-plan-cn.xiaomimimo.com/v1。', en: 'Free for now. Chinese and English. Token Plan keys need the address https://token-plan-cn.xiaomimimo.com/v1.' },
    },
    {
        id: 'doubao', name: { zh: '豆包语音 3.0（火山引擎）', en: 'Doubao Speech 3.0 (Volcengine)' }, where: 'cn', base: 'https://voice.cn-beijing.volces.com', key: 'need', keyUrl: 'https://console.volcengine.com/speech/new/setting/apikeys?projectName=default', docs: 'https://docs.volcengine.com/docs/doubao-voice/seed-tts-3-0-http-streaming',
        models: ['doubao-seed-tts-3.0'], formats: mp3, most: 1000, fields: [LANG],
        voices: some('Vivi 女=multi_female_vv_v3_uranus_bigtts|小何 女=multi_female_xiaohe_v3_uranus_bigtts|开朗姐姐 女=multi_female_kailangjiejie_v3_uranus_bigtts|Tina 老师 女=multi_female_yingyujiaoxue_v3_uranus_bigtts|云舟 男=multi_male_m191_v3_uranus_bigtts|小天 男=multi_male_taocheng_v3_uranus_bigtts|儒雅青年 男=multi_male_ruyaqingnian_v3_uranus_bigtts'),
        note: { zh: '每个声音都会说多种话。', en: 'Every voice speaks many languages.' },
    },
    {
        id: 'doubao2', name: { zh: '豆包语音 2.0（火山引擎）', en: 'Doubao Speech 2.0 (Volcengine)' }, where: 'cn', base: 'https://openspeech.bytedance.com', key: 'need', keyName: 'API Key / Access Token', keyUrl: 'https://console.volcengine.com/speech/app', docs: 'https://docs.volcengine.com/docs/6561/2528925',
        models: ['seed-tts-2.0', 'seed-tts-1.0', 'seed-icl-2.0', 'seed-icl-1.0'], formats: mp3, most: 1000, fields: [{ id: 'appid', name: { zh: 'App ID，老控制台的才填', en: 'App ID, old console only' }, maybe: true }, LANG],
        voices: some('Vivi 女=zh_female_vv_uranus_bigtts|小何 女=zh_female_xiaohe_uranus_bigtts|爽快思思 女=zh_female_shuangkuaisisi_uranus_bigtts|清新女声=zh_female_qingxinnvsheng_uranus_bigtts|云舟 男=zh_male_m191_uranus_bigtts|小天 男=zh_male_taocheng_uranus_bigtts|刘飞 男=zh_male_liufei_uranus_bigtts'),
        note: { zh: '自己复刻的声音选 seed-icl，声音编号填 S_ 开头的那串。', en: 'For cloned voices choose seed-icl and use the ID that starts with S_.' },
    },
    {
        id: 'bailian', name: { zh: '阿里百炼（通义、CosyVoice）', en: 'Alibaba Cloud Model Studio (Qwen, CosyVoice)' }, where: 'cn', base: 'https://trial.cn-beijing.maas.aliyuncs.com', key: 'need', keyUrl: 'https://bailian.console.aliyun.com/cn-beijing/model/settings/api-key', docs: 'https://help.aliyun.com/zh/model-studio/qwen-audio-tts-http-api',
        voicesUrl: 'https://help.aliyun.com/zh/model-studio/qwen-audio-tts-voice-list', models: ['qwen-audio-4-tts', 'qwen3-tts-flash', 'cosyvoice-v3-flash', 'cosyvoice-v3-plus'], formats: mp3, most: 550,
        fields: [LANG, { id: 'workspace', name: { zh: '业务空间 ID', en: 'Workspace ID' }, hint: 'llm-…', maybe: true }],
        voices: [
            ...some('龙安欢 女=longanhuan_v4|龙安灵心 女=longanlingxin_v4|龙小夏 女=longxiaoxia_v4|许南川 男=xunanchuan_v4|安明远 男=anmingyuan_v4', 'qwen-audio-4-tts'),
            ...some('芊悦 女=Cherry|苏瑶 女=Serena|晨煦 男=Ethan|阿闻 男=Neil', 'qwen3-tts-flash'), ...some('龙安洋 男=longanyang|龙仙 女=longxian_v3', 'cosyvoice-v3-flash'),
        ],
        note: { zh: '每个声音只能配它自己的型号。填了业务空间 ID 就走你自己的专属地址，更稳。', en: 'Each voice belongs to one model. With a workspace ID, requests go to your own address, which is steadier.' },
    },
    {
        id: 'minimax', name: { zh: 'MiniMax（国内站）', en: 'MiniMax (China)' }, where: 'cn', base: 'https://api.minimax.cn', key: 'need', lists: true, keyUrl: 'https://platform.minimax.cn/user-center/basic-information/interface-key', docs: 'https://platform.minimaxi.com/docs/api-reference/speech-t2a-http',
        models: ['speech-2.8-hd', 'speech-2.8-turbo', 'speech-2.6-hd', 'speech-2.6-turbo', 'speech-02-hd', 'speech-02-turbo'], formats: mp3, most: 1000, fields: [LANG], voices: some(`青涩青年 男=male-qn-qingse|精英青年 男=male-qn-jingying|少女 女=female-shaonv|御姐 女=female-yujie|甜美女性 女=female-tianmei|${MINIMAX_VOICES}`),
    },
    {
        id: 'siliconflow', name: { zh: '硅基流动', en: 'SiliconFlow' }, where: 'cn', base: 'https://api.siliconflow.cn/v1', key: 'need', keyUrl: 'https://cloud.siliconflow.cn/account/ak', docs: 'https://docs.siliconflow.cn/docs/userguide/capabilities/text-to-speech',
        models: ['FunAudioLLM/CosyVoice2-0.5B'], formats: mp3, most: 1000, voices: some('沉稳女声=anna|激情女声=bella|温柔女声=claire|欢快女声=diana|沉稳男声=alex|低沉男声=benjamin|磁性男声=charles|欢快男声=david'),
        note: { zh: '会中、英、日、韩。用国际站的，服务地址换成 https://api.siliconflow.com/v1。', en: 'Chinese, English, Japanese and Korean. For the international site use https://api.siliconflow.com/v1.' },
    },
    {
        id: 'zhipu', name: { zh: '智谱 GLM-TTS', en: 'Zhipu GLM-TTS' }, where: 'cn', base: 'https://open.bigmodel.cn/api/paas/v4', key: 'need', lists: true, keyUrl: 'https://bigmodel.cn/usercenter/proj-mgmt/apikeys', docs: 'https://docs.bigmodel.cn/cn/guide/models/sound-and-video/glm-tts',
        models: ['glm-tts'], formats: wav, most: 1000, voices: some('彤彤=tongtong|小陈=xiaochen|锤锤=chuichui|jam|kazi|douji|luodo'),
    },
    {
        id: 'stepfun', name: { zh: '阶跃星辰', en: 'StepFun' }, where: 'cn', base: 'https://api.stepfun.com/v1', key: 'need', lists: true, keyUrl: 'https://platform.stepfun.com/interface-key', docs: 'https://platform.stepfun.com/docs/zh/api-reference/audio/create-audio',
        models: ['stepaudio-3-tts', 'stepaudio-2.5-tts', 'step-tts-2', 'step-tts-mini'], formats: mp3, most: 900, voices: some('温柔女声=wenrounvsheng|甜美女声=tianmeinvsheng|知性姐姐 女=zhixingjiejie|经典女声=jingdiannvsheng|播音男声=boyinnansheng|磁性男声=cixingnansheng|温柔男声=wenrounansheng'),
        note: { zh: '会中文、英语、日语。', en: 'Chinese, English and Japanese.' },
    },
    {
        id: 'tencent', name: { zh: '腾讯云语音合成', en: 'Tencent Cloud' }, where: 'cn', base: 'https://tts.tencentcloudapi.com', key: 'need', keyName: 'SecretKey', keyUrl: 'https://console.cloud.tencent.com/cam/capi', docs: 'https://cloud.tencent.com/document/product/1073/37995', voicesUrl: 'https://cloud.tencent.com/document/product/1073/92668',
        models: [], formats: mp3, most: 150, fields: [{ id: 'id', name: { zh: 'SecretId', en: 'SecretId' } }], voices: some('智兰 资讯女=501001|智菊 阅读女=501002|智斌 阅读男=501000|智宇 阅读男=501003|智小柔 女=502001|智小解 解说男=502005|WeWinny 英语女=501009|WeJames 英语男=501008'),
        note: { zh: '会中文和英语。先在控制台开通语音合成，新用户有免费的字数。', en: 'Chinese and English. Turn on text-to-speech in the console first.' },
    },
    {
        id: 'baidu', name: { zh: '百度智能云', en: 'Baidu AI Cloud' }, where: 'cn', base: 'https://aip.baidubce.com', key: 'need', keyUrl: 'https://console.bce.baidu.com/iam/#/iam/apikey/list', docs: 'https://cloud.baidu.com/doc/SPEECH/s/xmw03avls', voicesUrl: 'https://cloud.baidu.com/doc/SPEECH/s/Rluv3uq3d',
        models: [], formats: mp3, most: 480, voices: some('度涵竹 女=4189|度嫣然 女=4194|度清影 女=4196|度沁遥 女=4197|度泽言 男=4193|度怀安 男=4195|度逍遥 男=5003|度小美 女=0'),
        note: { zh: '会中文和英语。Key 是 bce-v3 开头的，建的时候服务选「AI 开放能力」。', en: 'Chinese and English. The key starts with bce-v3.' },
    },
    {
        id: 'spark', name: { zh: '讯飞超拟人', en: 'iFLYTEK Spark voices' }, where: 'cn', base: 'https://cbm01.cn-huabei-1.xf-yun.com/v1/private/mcd9m97e6', key: 'need', keyName: 'APISecret', keyUrl: 'https://console.xfyun.cn/services/uts', docs: 'https://www.xfyun.cn/doc/spark/super%20smart-tts.html', models: [], formats: mp3, most: 1000,
        fields: [{ id: 'appid', name: { zh: 'APPID', en: 'APPID' } }, { id: 'apikey', name: { zh: 'APIKey', en: 'APIKey' } }],
        voices: some('聆小璇 女=x6_lingxiaoxuan_pro|聆小玥 女=x6_lingxiaoyue_pro|聆玉昭 女=x6_lingyuzhao_pro|聆玉言 女=x6_lingyuyan_pro|聆飞逸 男=x6_lingfeiyi_pro|Lila 英语女=x5_EnUs_Lila_flow|Grant 英语男=x5_EnUs_Grant_flow'),
    },
    {
        id: 'xunfei', name: { zh: '讯飞在线语音合成', en: 'iFLYTEK online TTS' }, where: 'cn', base: 'https://tts-api.xfyun.cn/v2/tts', key: 'need', keyName: 'APISecret', keyUrl: 'https://console.xfyun.cn/services/tts', docs: 'https://www.xfyun.cn/doc/tts/online_tts/API.html', models: [], formats: mp3, most: 1000,
        fields: [{ id: 'appid', name: { zh: 'APPID', en: 'APPID' } }, { id: 'apikey', name: { zh: 'APIKey', en: 'APIKey' } }], voices: some('讯飞小燕 女=x4_xiaoyan'),
        note: { zh: '别的声音（西语、法语这些）先在控制台添加，再把那里写的编号填进来。', en: 'Add other voices, such as Spanish or French, in the console, then enter their IDs here.' },
    },
    {
        id: 'youdao', name: { zh: '有道智云', en: 'Youdao' }, where: 'cn', base: 'https://openapi.youdao.com', key: 'need', keyName: '应用密钥', keyUrl: 'https://ai.youdao.com/appmgr.s', docs: 'https://ai.youdao.com/DOCSIRMA/html/tts/api/yyhc/index.html', models: [], formats: mp3, most: 600,
        fields: [{ id: 'id', name: { zh: '应用 ID', en: 'App ID' } }],
        voices: some('有小沁 女=youxiaoqin|有小智 男=youxiaozhi|有小课 男=youxiaoke|有小薰 女=youxiaoxun|西小美 西语女=xixiaomei|埃德加 西语男=Edgar|有小美 美式英语女=youxiaomei|有小英 英式英语女=youxiaoying|法小美 法语女=faxiaomei|德小美 德语女=dexiaomei'),
        note: { zh: '一个声音只会一种话，念西语就选西语的。新账号送 50 元。', en: 'Each voice speaks one language.' },
    },
    {
        id: 'aliyun', name: { zh: '阿里云智能语音交互', en: 'Alibaba Cloud ISI' }, where: 'cn', base: 'https://nls-gateway-cn-shanghai.aliyuncs.com', key: 'need', keyName: 'AccessKey Secret', keyUrl: 'https://nls-portal.console.aliyun.com', docs: 'https://help.aliyun.com/zh/isi/user-guide/restful-api-3', models: [], formats: mp3, most: 290,
        fields: [{ id: 'appid', name: { zh: 'Appkey', en: 'Appkey' } }, { id: 'id', name: { zh: 'AccessKey ID', en: 'AccessKey ID' } }], voices: some('小云 女=xiaoyun|若兮 女=ruoxi|思琪 女=siqi|艾琪 女=aiqi|小刚 男=xiaogang|思诚 男=sicheng|艾达 男=aida|Camila 西语女=camila'),
    },
    {
        id: 'huawei', name: { zh: '华为云语音合成', en: 'Huawei Cloud' }, where: 'cn', base: 'https://sis-ext.cn-north-4.myhuaweicloud.com', key: 'need', keyName: 'Secret Access Key', keyUrl: 'https://console.huaweicloud.com/iam/#/mine/accessKey', docs: 'https://support.huaweicloud.com/api-sis/sis_03_0111.html', models: [], formats: mp3, most: 480,
        fields: [{ id: 'id', name: { zh: 'Access Key ID', en: 'Access Key ID' } }, { id: 'project', name: { zh: '项目 ID', en: 'Project ID' } }], voices: some('华小美 女=chinese_huaxiaomei_common|小燕 女=chinese_xiaoyan_common|小琪 女=chinese_xiaoqi_common|华小飞 男=chinese_huaxiaofei_common|小宇 男=chinese_xiaoyu_common|Amy 英语女=english_amy_common|Alvin 英语男=english_alvin_common'),
    },
    {
        id: 'databaker', name: { zh: '标贝', en: 'Databaker' }, where: 'cn', base: 'https://openapi.data-baker.com', key: 'need', keyName: 'Client Secret', keyUrl: 'https://ai.data-baker.com/', docs: 'https://www.data-baker.com/tool_docs.html?sign=37', models: [], formats: mp3, most: 280, fields: [{ id: 'id', name: { zh: 'Client ID', en: 'Client ID' } }, LANG],
        voices: some('静静 女=Jingjing|娇娇 女=Jiaojiao|蓉蓉 女=Rongrong|天天 男=Tiantian|阿志 男=Azhi|贝罗拉 西语女=Beiluola|贝汉娜 英语女=Beihanna'), note: { zh: '每天 500 次免费。', en: '500 free requests a day.' },
    },
    { id: 'mobvoi', name: { zh: '出门问问', en: 'Mobvoi' }, where: 'cn', base: 'https://open.mobvoi.com', key: 'need', keyName: 'Secret', keyUrl: 'https://openapi.mobvoi.com/', docs: 'https://openapi.mobvoi.com/', models: [], formats: mp3, most: 480, fields: [{ id: 'id', name: { zh: 'AppKey', en: 'AppKey' } }], voices: some('默认的=cissy_meet'), note: { zh: '别的声音在它网站的声音商店里抄编号。', en: 'Copy other voice IDs from its voice store.' } },
    {
        id: 'moark', name: { zh: '模力方舟（Gitee AI）', en: 'Moark (Gitee AI)' }, where: 'cn', base: 'https://api.moark.com/v1', key: 'need', keyUrl: 'https://moark.com', docs: 'https://moark.com/docs/openapi/v1', models: ['GLM-TTS', 'Step-Audio-TTS-3B', 'IndexTTS-2', 'VoxCPM2'], formats: wav, most: 800, voices: some('默认的=default'),
    },
    {
        id: 'aispeech', name: { zh: '思必驰', en: 'AISpeech' }, where: 'cn', base: 'https://tts.duiopen.com', key: 'need', keyUrl: 'https://cloud.aispeech.com', docs: 'https://cloud.aispeech.com/docs/ct_tts_intro1', models: [], formats: mp3, most: 480, fields: [{ id: 'id', name: { zh: '产品 ID', en: 'Product ID' } }],
        voices: some('悦悦 女=sp_index_yyqiaf|芊芊 女=sp_index_hqqiaf|风吟老师 女=sp_index_feyinf|季老师 男=sp_index_jlshim|驰宇 男=sp_index_cheyum'), note: { zh: '它的 Key 要先登记你电脑的公网 IP，IP 变了就得再改一次。', en: 'Its key only works from the public IP address you register.' },
    },
];
//# sourceMappingURL=kinds-cn.js.map