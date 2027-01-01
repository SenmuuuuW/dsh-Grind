/** 国外的配音服务。照各家官方文档填，2026 年 12 月核对。声音只放几个常用的，别的在设置里取回来挑。 */
import type { ReadyVoice, VoiceKind } from './kind.js'
import { LANG } from './kind.js'

/** `名字=编号`，编号和名字一样的只写一个。 */
export const some = (list: string, model?: string): ReadyVoice[] => list.split('|').map((one) => {
  const cut = one.lastIndexOf('=')
  return { name: cut < 0 ? one : one.slice(0, cut), voice: cut < 0 ? one : one.slice(cut + 1), ...(model ? { model } : {}) }
})
const mp3 = ['mp3'] as const
const REGION = { id: 'region', name: { zh: '地区', en: 'Region' } }

export const EDGE_VOICES = '晓晓 中文女=zh-CN-XiaoxiaoNeural|晓伊 中文女=zh-CN-XiaoyiNeural|云希 中文男=zh-CN-YunxiNeural|云扬 中文男=zh-CN-YunyangNeural|云健 中文男=zh-CN-YunjianNeural|Elvira 西语女=es-ES-ElviraNeural|Álvaro 西语男=es-ES-AlvaroNeural|Dalia 墨西哥女=es-MX-DaliaNeural|Jenny 英语女=en-US-JennyNeural|Christopher 英语男=en-US-ChristopherNeural'
export const KOKORO_VOICES = '小晓 中文女=zf_xiaoxiao|小贝 中文女=zf_xiaobei|云希 中文男=zm_yunxi|云扬 中文男=zm_yunyang|Dora 西语女=ef_dora|Alex 西语男=em_alex|Heart 英语女=af_heart|Bella 英语女=af_bella'
const QWEN_VOICES = 'Vivian 中文女=vivian|Serena 中文女=serena|Uncle Fu 中文男=uncle_fu|Ryan 英语男=ryan'
export const MINIMAX_VOICES = '新闻女声=Chinese (Mandarin)_News_Anchor|沉稳高管=Chinese (Mandarin)_Reliable_Executive|成熟女声=Chinese (Mandarin)_Mature_Woman|温润男声=Chinese (Mandarin)_Gentleman|电台男主播=Chinese (Mandarin)_Radio_Host|西语旁白=Spanish_Narrator|西语女声=Spanish_SereneWoman|西语男声=Spanish_RationalMan'

export const ABROAD_KINDS: readonly VoiceKind[] = [
  {
    id: 'edge', name: { zh: 'Edge 语音（内置，免安装）', en: 'Edge voices (built in)' }, where: 'abroad', base: 'https://speech.platform.bing.com', key: 'none', lists: true,
    models: [], formats: mp3, most: 1000, voices: some(EDGE_VOICES),
    note: { zh: '插件里直接带的，不用装软件，也不用填地址和 Key。声音和 Edge 浏览器、Azure 是同一批，点「取回全部声音」可以挑别的。走的是 Edge 浏览器的朗读接口，不是官方开放的接口，微软可能改或挡；想稳就用「微软 Azure 语音」，有免费额度。', en: 'Built into the plugin: nothing to install, no address or key to fill in. The voices are the same as Edge and Azure; fetch the voices to pick more. This uses Edge’s Read Aloud endpoint rather than an official API, so Microsoft may change or block it; Azure has the same voices with a free tier.' },
  },
  {
    id: 'azure', name: { zh: '微软 Azure 语音', en: 'Microsoft Azure Speech' }, where: 'abroad', base: 'https://region.tts.speech.microsoft.com', key: 'need', lists: true,
    keyUrl: 'https://portal.azure.com/#create/Microsoft.CognitiveServicesSpeechServices', docs: 'https://learn.microsoft.com/azure/ai-services/speech-service/rest-text-to-speech', voicesUrl: 'https://speech.microsoft.com/portal/voicegallery',
    models: [], formats: mp3, most: 1000,
    fields: [{ ...REGION, hint: 'eastasia', start: 'eastasia' }],
    voices: [...some('晓晓（多语种）中文女=zh-CN-XiaoxiaoMultilingualNeural'), ...some(EDGE_VOICES)],
    note: { zh: '和 Edge 浏览器是同一批声音，每月 50 万字免费。中国区账号地区填 chinaeast2 这类。', en: 'The same voices as Edge, with 500,000 free characters a month.' },
  },
  {
    id: 'openrouter', name: { zh: 'OpenRouter（一个 Key 用几十种）', en: 'OpenRouter' }, where: 'abroad', base: 'https://openrouter.ai/api/v1', key: 'need', lists: true,
    keyUrl: 'https://openrouter.ai/settings/keys', docs: 'https://openrouter.ai/docs/guides/overview/multimodal/tts',
    models: ['qwen/qwen3-tts-1.7b', 'qwen/qwen-audio-3.1-tts-plus', 'microsoft/mai-voice-2.1', 'google/gemini-3.8-flash-tts', 'minimax/speech-2.8-hd', 'elevenlabs/eleven-v4', 'bytedance-seed/seed-tts-3-0', 'x-ai/grok-voice-tts-1.0', 'inworld/inworld-tts-2', 'hexgrad/kokoro-82m'],
    formats: mp3, most: 800,
    voices: [
      ...some(QWEN_VOICES, 'qwen/qwen3-tts-1.7b'), ...some('龙安欢 通义=longanhuan_v3.1|龙安灵心 通义=longanlingxin_v3.1', 'qwen/qwen-audio-3.1-tts-plus'),
      ...some('Mei 微软中文女=zh-CN-Mei:MAI-Voice-2.1|Bo 微软中文男=zh-CN-Bo:MAI-Voice-2.1', 'microsoft/mai-voice-2.1'), ...some('Kore Gemini 女=Kore|Puck Gemini 男=Puck', 'google/gemini-3.8-flash-tts'),
    ],
    note: { zh: '每个声音只能配它自己的型号，取回全部声音时按上面选的型号取。', en: 'Each voice belongs to one model. Fetching voices lists those of the chosen model.' },
  },
  {
    id: 'gemini', name: { zh: 'Google Gemini', en: 'Google Gemini' }, where: 'abroad', base: 'https://generativelanguage.googleapis.com', key: 'need', lists: true,
    keyUrl: 'https://aistudio.google.com/apikey', docs: 'https://ai.google.dev/gemini-api/docs/speech-generation',
    models: ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts'], formats: ['wav'], most: 1000,
    voices: some('Kore 女=Kore|Zephyr 女=Zephyr|Leda 女=Leda|Aoede 女=Aoede|Puck 男=Puck|Charon 男=Charon|Fenrir 男=Fenrir|Orus 男=Orus'),
    note: { zh: '有免费额度。一个声音会说很多种话，自己认。', en: 'Has a free tier. Every voice speaks many languages.' },
  },
  {
    id: 'google', name: { zh: 'Google Cloud 语音', en: 'Google Cloud Text-to-Speech' }, where: 'abroad', base: 'https://texttospeech.googleapis.com', key: 'need', lists: true,
    keyUrl: 'https://console.cloud.google.com/apis/credentials', docs: 'https://docs.cloud.google.com/text-to-speech/docs/list-voices-and-types', models: [], formats: mp3, most: 1500,
    voices: some('Kore 中文女=cmn-CN-Chirp3-HD-Kore|Leda 中文女=cmn-CN-Chirp3-HD-Leda|Puck 中文男=cmn-CN-Chirp3-HD-Puck|Charon 中文男=cmn-CN-Chirp3-HD-Charon|Kore 西语女=es-ES-Chirp3-HD-Kore|Charon 西语男=es-ES-Chirp3-HD-Charon|Kore 英语女=en-US-Chirp3-HD-Kore'),
    note: { zh: '先在控制台打开 Text-to-Speech，再建一个 API Key。', en: 'Enable the Text-to-Speech API in the console, then create an API key.' },
  },
  {
    id: 'elevenlabs', name: { zh: 'ElevenLabs', en: 'ElevenLabs' }, where: 'abroad', base: 'https://api.elevenlabs.io', key: 'need', lists: true,
    keyUrl: 'https://elevenlabs.io/app/settings/api-keys', docs: 'https://elevenlabs.io/docs/api-reference/text-to-speech/convert', voicesUrl: 'https://elevenlabs.io/app/voice-library',
    models: ['eleven_v4', 'eleven_v4_turbo', 'eleven_v3', 'eleven_flash_v2_5', 'eleven_multilingual_v2'], formats: mp3, most: 1000, fields: [LANG], voices: [],
    note: { zh: '填好 Key，点「取回全部声音」来挑。', en: 'Add the key, then fetch the voices to choose from.' },
  },
  {
    id: 'breeze', name: { zh: 'Breeze TTS', en: 'Breeze TTS' }, where: 'abroad', base: 'https://api.breeze.blue', key: 'need', lists: true,
    keyUrl: 'https://breezeblue.ai/app/developer/api-keys', docs: 'https://docs.breezeblue.ai/api-reference/text-to-speech/convert-text-to-speech', voicesUrl: 'https://breezeblue.ai/app/voice-library',
    models: ['breeze-tts-2', 'breeze-tts-2.6'], formats: mp3, most: 1000, fields: [LANG], voices: [],
    note: { zh: '填好 Key，点「取回全部声音」来挑，自己做的声音也在里面。装在自己电脑上的，选「Breeze TTS（自己电脑上的）」。', en: 'Add the key, then fetch the voices to choose from, including your own. For the one on your computer, pick “Breeze TTS (on your computer)”.' },
  },
  {
    id: 'polly', name: { zh: '亚马逊 Polly', en: 'Amazon Polly' }, where: 'abroad', base: 'https://polly.region.amazonaws.com', key: 'need', keyName: 'Secret Access Key', lists: true,
    keyUrl: 'https://console.aws.amazon.com/iam/home#/security_credentials', docs: 'https://docs.aws.amazon.com/polly/latest/dg/available-voices.html',
    models: ['neural', 'generative', 'long-form', 'standard'], formats: mp3, most: 1000,
    fields: [{ id: 'id', name: { zh: 'Access Key ID', en: 'Access Key ID' } }, { ...REGION, hint: 'us-east-1', start: 'us-east-1' }],
    voices: some('Zhiyu 中文女=Zhiyu|Lucia 西语女=Lucia|Sergio 西语男=Sergio|Mia 墨西哥女=Mia|Joanna 英语女=Joanna'),
  },
  {
    id: 'minimax-io', name: { zh: 'MiniMax 国际站', en: 'MiniMax' }, where: 'abroad', base: 'https://api.minimax.io', key: 'need', lists: true, keyUrl: 'https://platform.minimax.io/user-center/basic-information/interface-key',
    docs: 'https://platform.minimax.io/docs/api-reference/speech-t2a-http', models: ['speech-2.8-hd', 'speech-2.8-turbo'], formats: mp3, most: 1000, fields: [LANG], voices: some(MINIMAX_VOICES),
  },
  {
    id: 'fish', name: { zh: 'Fish Audio', en: 'Fish Audio' }, where: 'abroad', base: 'https://api.fish.audio', key: 'need', lists: true, keyUrl: 'https://fish.audio/app/api-keys', docs: 'https://docs.fish.audio', voicesUrl: 'https://fish.audio/discovery',
    models: ['s3-pro', 's3-pro-free'], formats: mp3, most: 1000, fields: [LANG], voices: some('它自己挑一个=default'),
    note: { zh: '型号 s3-pro-free 不花钱。喜欢哪个声音，把它网址最后那串编号填进来，或者取回来挑。', en: 's3-pro-free costs nothing. Use the ID at the end of a voice’s page address, or fetch the list.' },
  },
  {
    id: 'xai', name: { zh: 'xAI Grok', en: 'xAI Grok' }, where: 'abroad', base: 'https://api.grok.com', key: 'need', lists: true, keyUrl: 'https://console.x.ai', docs: 'https://docs.grok.com',
    models: [], formats: mp3, most: 1000, fields: [LANG], voices: some('eve|ara|rex|sal|leo|luna|orion|iris'),
  },
  {
    id: 'mistral', name: { zh: 'Mistral Voxtral', en: 'Mistral Voxtral' }, where: 'abroad', base: 'https://api.mistral.ai', key: 'need', lists: true, keyUrl: 'https://console.mistral.ai/api-keys', docs: 'https://docs.mistral.ai/studio/audio/text-to-speech/generate-speech',
    models: ['voxtral-mini-tts-3-1'], formats: mp3, most: 800, fields: [LANG], voices: some('Mei 中文女=voice_3142|Ka-Yan 粤语女=voice_3162|Elena 西语女=voice_483|Sheila 英语女=voice_478|Rob 英语男=voice_485'),
  },
  {
    id: 'inworld', name: { zh: 'Inworld', en: 'Inworld' }, where: 'abroad', base: 'https://api.inworld.ai/v1', key: 'need', lists: true, keyUrl: 'https://platform.inworld.ai', docs: 'https://docs.inworld.ai/tts/openai-compatibility',
    models: ['inworld-tts-2', 'inworld-tts-2-flash'], formats: mp3, most: 1000, voices: some('Ashley 女=Ashley|Dennis 男=Dennis|Alex 男=Alex'),
  },
  {
    id: 'cartesia', name: { zh: 'Cartesia', en: 'Cartesia' }, where: 'abroad', base: 'https://api.cartesia.ai', key: 'need', lists: true, keyUrl: 'https://play.cartesia.ai/keys', docs: 'https://docs.cartesia.ai/api-reference/tts/bytes',
    models: ['sonic-3.6'], formats: mp3, most: 800, fields: [LANG], voices: some('Jacqueline 多语种女=9626c31c-bec5-4cca-baa8-f8ba9e84c8bc|Skylar 女=db6b0ed5-d5d3-463d-ae85-518a07d3c2b4|Daniel 男=47c38ca4-5f35-497b-b1a3-415245fb35e1'),
  },
  {
    id: 'deepgram', name: { zh: 'Deepgram', en: 'Deepgram' }, where: 'abroad', base: 'https://api.deepgram.com', key: 'need', lists: true, keyUrl: 'https://console.deepgram.com', docs: 'https://developers.deepgram.com/docs/text-to-speech', models: [], formats: mp3, most: 1000,
    voices: some('Lijuan 中文女=flux-lijuan-zh|Bo 中文男=flux-bo-zh|Carmen 西语女=flux-carmen-es|Jaime 西语男=flux-jaime-es|Haley 英语女=flux-haley-en'),
    note: { zh: '中文声音还在抢先体验，账号要先申请。', en: 'The Chinese voices are in early access.' },
  },
  {
    id: 'together', name: { zh: 'Together AI', en: 'Together AI' }, where: 'abroad', base: 'https://api.together.ai/v1', key: 'need', lists: true, keyUrl: 'https://api.together.ai/settings/api-keys', docs: 'https://docs.together.ai/docs/text-to-speech',
    models: ['Qwen/Qwen3-TTS-12Hz-1.7B', 'hexgrad/Kokoro-82M'], formats: mp3, most: 800, fields: [LANG], voices: [...some(QWEN_VOICES, 'Qwen/Qwen3-TTS-12Hz-1.7B'), ...some(KOKORO_VOICES, 'hexgrad/Kokoro-82M')],
  },
  {
    id: 'deepinfra', name: { zh: 'DeepInfra', en: 'DeepInfra' }, where: 'abroad', base: 'https://api.deepinfra.com/v1/openai', key: 'need', keyUrl: 'https://deepinfra.com/dash/api_keys', docs: 'https://deepinfra.com/models/text-to-speech',
    models: ['hexgrad/Kokoro-82M', 'Qwen/Qwen3-TTS', 'XiaomiMiMo/MiMo-V2.5-tts'], formats: mp3, most: 800, voices: some(KOKORO_VOICES, 'hexgrad/Kokoro-82M'),
  },
  {
    id: 'assemblyai', name: { zh: 'AssemblyAI', en: 'AssemblyAI' }, where: 'abroad', base: 'https://tts.us.assemblyai.com/v1/openai', key: 'need', keyUrl: 'https://www.assemblyai.com/dashboard/api-keys', docs: 'https://www.assemblyai.com/docs/tts',
    models: ['assemblyai-tts-1-1'], formats: mp3, most: 800, fields: [LANG], voices: some('默认（跟着语言换）=alloy|Malvina 西语女=aai-malvina|Joseadrián 西语男=aai-joseadrian|Selena 英语女=aai-selena'),
  },
  {
    id: 'speechify', name: { zh: 'Speechify', en: 'Speechify' }, where: 'abroad', base: 'https://api.speechify.ai', key: 'need', lists: true, keyUrl: 'https://platform.speechify.ai/api-keys', docs: 'https://docs.speechify.ai',
    models: ['simba-3.5'], formats: mp3, most: 1000, fields: [LANG], voices: some('Tinglan 中文女=tinglan|Nanxu 中文女=nanxu|Yanchuan 中文男=yanchuan|Vega 西语女=vega|Guille 西语男=guille'),
  },
  {
    id: 'murf', name: { zh: 'Murf', en: 'Murf' }, where: 'abroad', base: 'https://global.api.murf.ai', key: 'need', lists: true, keyUrl: 'https://murf.ai/api/dashboard', docs: 'https://murf.ai/api/docs',
    models: ['falcon-2.1'], formats: mp3, most: 1000, fields: [LANG], voices: some('Jiao 中文=Jiao|Tao 中文=Tao|Wei 中文=Wei|Carmen 西语=Carmen|Natalie 英语女=Natalie'),
  },
  {
    id: 'smallest', name: { zh: 'Smallest.ai', en: 'Smallest.ai' }, where: 'abroad', base: 'https://api.smallest.ai', key: 'need', lists: true, keyUrl: 'https://app.smallest.ai/dashboard/api-keys', docs: 'https://docs.smallest.ai',
    models: ['lightning_v3.1_pro'], formats: mp3, most: 240, fields: [LANG], voices: some('Hazel 中文女=hazel|Vivian 中文女=vivian|Silas 中文男=silas|Candela 西语女=candela|Marco 西语男=marco'),
  },
  {
    id: 'soniox', name: { zh: 'Soniox', en: 'Soniox' }, where: 'abroad', base: 'https://tts-rt.soniox.com', key: 'need', keyUrl: 'https://console.soniox.com', docs: 'https://soniox.com/docs', models: ['tts-rt-v2'], formats: mp3, most: 500, fields: [LANG],
    voices: some('Maya 女=Maya|Nina 女=Nina|Daniel 男=Daniel|Noah 男=Noah'),
  },
  {
    id: 'heygen', name: { zh: 'HeyGen', en: 'HeyGen' }, where: 'abroad', base: 'https://api.heygen.com', key: 'need', lists: true, keyUrl: 'https://app.heygen.com/settings?nav=API', docs: 'https://docs.heygen.com', models: ['heygen-voice-1', 'heygen-voice-1-turbo'], formats: mp3, most: 1000, fields: [LANG],
    voices: some('Nadine 女=83548de556df48ba8c09c42a57c51d85'),
  },
  {
    id: 'nvidia', name: { zh: '英伟达 Magpie', en: 'NVIDIA Magpie' }, where: 'abroad', base: 'https://877104f7-e885-42b9-8de8-f6e4c6303969.invocation.api.nvcf.nvidia.com', key: 'maybe', lists: true, keyUrl: 'https://build.nvidia.com/settings/api-keys', docs: 'https://build.nvidia.com/nvidia/magpie-tts-multilingual/api',
    models: [], formats: ['wav'], most: 1000, voices: some('Siwei 中文=Magpie-Multilingual.ZH-CN.Siwei|Louise 中文=Magpie-Multilingual.ZH-CN.Louise|Long 中文=Magpie-Multilingual.ZH-CN.Long|Isabela 西语=Magpie-Multilingual.ES-US.Isabela|Diego 西语=Magpie-Multilingual.ES-US.Diego|Aria 英语=Magpie-Multilingual.EN-US.Aria'),
    note: { zh: '自己部署的，在「更多设置」里换成那台机器的地址。', en: 'For a self-hosted server, change the address under More settings.' },
  },
  {
    id: 'naver', name: { zh: 'Naver CLOVA', en: 'Naver CLOVA Voice' }, where: 'abroad', base: 'https://naveropenapi.apigw.ntruss.com', key: 'need', keyName: 'Client Secret', keyUrl: 'https://console.ncloud.com/naver-service/application', docs: 'https://api.ncloud-docs.com/docs/en/ai-naver-clovavoice-ttspremium',
    models: [], formats: mp3, most: 1000, fields: [{ id: 'id', name: { zh: 'Client ID', en: 'Client ID' } }], voices: some('Meimei 中文女=meimei|Liangliang 中文男=liangliang|Carmen 西语女=carmen|Jose 西语男=jose|Clara 英语女=clara|Nara 韩语女=nara'),
  },
  {
    id: 'ibm', name: { zh: 'IBM Watson', en: 'IBM Watson' }, where: 'abroad', base: 'https://api.us-south.text-to-speech.watson.cloud.ibm.com', key: 'need', lists: true, ownBase: true, keyUrl: 'https://cloud.ibm.com/catalog/services/text-to-speech', docs: 'https://cloud.ibm.com/docs/text-to-speech',
    models: [], formats: mp3, most: 1000, voices: some('Daniela 西语女=es-LA_DanielaNatural|Alejandro 西语男=es-LA_AlejandroNatural|Emma 英语女=en-US_EmmaNatural|Ethan 英语男=en-US_EthanNatural'),
    note: { zh: '没有中文。地址在它控制台那个实例的页面上抄。', en: 'Copy the address from your service instance.' },
  },
  {
    id: 'neuphonic', name: { zh: 'Neuphonic', en: 'Neuphonic' }, where: 'abroad', base: 'https://api.neuphonic.com', key: 'need', lists: true, keyUrl: 'https://app.neuphonic.com', docs: 'https://docs.neuphonic.com', models: [], formats: ['wav'], most: 500, fields: [LANG], voices: [],
    note: { zh: '填好 Key，点「取回全部声音」来挑。', en: 'Add the key, then fetch the voices to choose from.' },
  },
  {
    id: 'gradium', name: { zh: 'Gradium', en: 'Gradium' }, where: 'abroad', base: 'https://api.gradium.ai', key: 'need', lists: true, keyUrl: 'https://gradium.ai', docs: 'https://gradium.ai/api_docs.html', models: [], formats: ['wav'], most: 800, voices: [],
    note: { zh: '没有中文。填好 Key，点「取回全部声音」来挑。', en: 'Add the key, then fetch the voices to choose from.' },
  },
  {
    id: 'rime', name: { zh: 'Rime', en: 'Rime' }, where: 'abroad', base: 'https://coda.api.rime.ai', key: 'need', keyUrl: 'https://rime.ai', docs: 'https://docs.rime.ai', models: [], formats: mp3, most: 900, fields: [LANG],
    voices: some('Amanecer 西语女=amanecer|Brisa 西语女=brisa|Alba 西语男=alba|Astra 英语=astra'), note: { zh: '只有英语和西语。', en: 'English and Spanish only.' },
  },
  {
    id: 'groq', name: { zh: 'Groq', en: 'Groq' }, where: 'abroad', base: 'https://api.groq.com/openai/v1', key: 'need', keyUrl: 'https://console.groq.com/keys', docs: 'https://console.groq.com/docs/text-to-speech', models: ['canopylabs/orpheus-v1-english'], formats: ['wav'], most: 190,
    voices: some('Diana 女=diana|Hannah 女=hannah|Autumn 女=autumn|Austin 男=austin|Daniel 男=daniel|Troy 男=troy'), note: { zh: '只会英语。', en: 'English only.' },
  },
  {
    id: 'unreal', name: { zh: 'Unreal Speech', en: 'Unreal Speech' }, where: 'abroad', base: 'https://api.v8.unrealspeech.com', key: 'need', keyUrl: 'https://unrealspeech.com/dashboard', docs: 'https://docs.v8.unrealspeech.com', models: [], formats: mp3, most: 900,
    voices: some('Bella 英语女=af_bella|Sarah 英语女=af_sarah|Adam 英语男=am_adam|George 英语男=bm_george'),
  },
]
