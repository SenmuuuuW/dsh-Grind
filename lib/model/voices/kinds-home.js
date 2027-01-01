import { LANG } from './kind.js';
import { EDGE_VOICES, KOKORO_VOICES, some } from './kinds-abroad.js';
const base = (port, path = '') => `http://127.0.0.1:${port}${path}`;
const JAPANESE = { zh: '只会日语。', en: 'Japanese only.' };
const FIRST = '默认的=default';
export const HOME_KINDS = [
    {
        id: 'edge', name: { zh: 'Edge 语音（openai-edge-tts）', en: 'Edge voices (openai-edge-tts)' }, where: 'home', base: base(5050, '/v1'), key: 'maybe', lists: true, docs: 'https://github.com/travisvn/openai-edge-tts',
        models: [], formats: ['mp3'], most: 1000, voices: some(EDGE_VOICES),
        note: {
            zh: '微软没有给 Edge 的声音开接口，要先在电脑上装 openai-edge-tts 来转。Key 没改过就是 your_api_key_here。它有时会被微软挡住，想稳就用「微软 Azure 语音」，是同一批声音，也有免费额度。',
            en: 'Microsoft offers no API for the Edge voices, so this goes through openai-edge-tts on your computer. The key is your_api_key_here unless you changed it. Microsoft sometimes blocks it; Azure has the same voices and a free tier.',
        },
    },
    { id: 'kokoro', name: { zh: 'Kokoro（Kokoro-FastAPI）', en: 'Kokoro (Kokoro-FastAPI)' }, where: 'home', base: base(8880, '/v1'), key: 'maybe', lists: true, docs: 'https://github.com/remsky/Kokoro-FastAPI', models: ['kokoro'], formats: ['mp3'], most: 800, voices: some(KOKORO_VOICES) },
    {
        id: 'indextts', name: { zh: 'IndexTTS（index-tts-vllm）', en: 'IndexTTS (index-tts-vllm)' }, where: 'home', base: base(6006), key: 'none', docs: 'https://github.com/Ksuriuri/index-tts-vllm', models: [], formats: ['wav'], most: 500, voices: [],
        fields: [{ id: 'ver', name: { zh: '哪一版', en: 'Version' }, start: 'v2', pick: [{ value: 'v2', label: 'IndexTTS 2' }, { value: 'v1', label: 'IndexTTS 1 / 1.5' }] }],
        note: { zh: '第 2 版：声音编号写那台电脑上一段参考录音的位置。第 1、1.5 版：写你给声音起的名字。', en: 'Version 2: the voice ID is the path of a reference recording on that computer. Version 1 and 1.5: the name you gave the voice.' },
    },
    {
        id: 'cosyvoice', name: { zh: 'CosyVoice（官方服务）', en: 'CosyVoice (official server)' }, where: 'home', base: base(50000), key: 'none', docs: 'https://github.com/FunAudioLLM/CosyVoice', models: [], formats: ['wav'], most: 500, voices: some('中文女|中文男|粤语女|英文女|英文男'),
        fields: [{ id: 'rate', name: { zh: '模型', en: 'Model' }, start: '22050', pick: [{ value: '22050', label: 'CosyVoice-300M-SFT' }, { value: '24000', label: 'CosyVoice 2 / 3' }] }],
        note: { zh: '要用带现成声音的 300M-SFT。用录音克隆声音的，装 cosyvoice-api 或 vLLM-Omni 更省事。', en: 'Needs the 300M-SFT model, which has built-in voices. To clone a voice, cosyvoice-api or vLLM-Omni is easier.' },
    },
    { id: 'cosyvoice-api', name: { zh: 'CosyVoice（cosyvoice-api）', en: 'CosyVoice (cosyvoice-api)' }, where: 'home', base: base(9233), key: 'none', docs: 'https://github.com/jianchang512/cosyvoice-api', models: [], formats: ['wav'], most: 500, voices: some('中文女|中文男|粤语女|英文女|英文男'), note: { zh: '声音编号也可以写一段参考录音的位置。', en: 'The voice ID can also be the path of a reference recording.' } },
    { id: 'fish-speech', name: { zh: 'Fish Speech / OpenAudio', en: 'Fish Speech / OpenAudio' }, where: 'home', base: base(8080), key: 'maybe', lists: true, docs: 'https://github.com/fishaudio/fish-speech', models: [], formats: ['wav'], most: 500, voices: some(FIRST), note: { zh: '先在它那里存一个声音，再点「取回全部声音」。没存的话每句声音可能不一样。', en: 'Save a reference voice there first, then fetch the voices. Without one the voice may change from line to line.' } },
    {
        id: 'vllm-omni', name: { zh: 'vLLM-Omni（Qwen3-TTS、VoxCPM2 等）', en: 'vLLM-Omni (Qwen3-TTS, VoxCPM2…)' }, where: 'home', base: base(8091, '/v1'), key: 'maybe', lists: true, docs: 'https://github.com/vllm-project/vllm-omni',
        models: ['Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice', 'openbmb/VoxCPM2'], formats: ['wav'], most: 500, fields: [LANG], voices: some('Vivian 中文女=vivian|Serena 中文女=serena|Uncle Fu 中文男=uncle_fu|Ryan 英语男=ryan', 'Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice'),
        note: { zh: '型号要和它启动时加载的一样。', en: 'The model must match the one the server loaded.' },
    },
    { id: 'qwen3-home', name: { zh: 'Qwen3-TTS（Openai-Fastapi）', en: 'Qwen3-TTS (Openai-Fastapi)' }, where: 'home', base: base(8880, '/v1'), key: 'maybe', lists: true, docs: 'https://github.com/groxaxo/Qwen3-TTS-Openai-Fastapi', models: ['qwen3-tts'], formats: ['mp3'], most: 500, fields: [LANG], voices: some('Vivian 中文女=Vivian|Serena 中文女=Serena|Ryan 英语男=Ryan') },
    { id: 'chattts-ui', name: { zh: 'ChatTTS（ChatTTS-ui）', en: 'ChatTTS (ChatTTS-ui)' }, where: 'home', base: base(9966), key: 'none', docs: 'https://github.com/jianchang512/ChatTTS-ui', models: [], formats: ['wav'], most: 300, voices: some('2222|7869|6653|4099|5099'), note: { zh: '会中文和英语。', en: 'Chinese and English.' } },
    { id: 'voicevox', name: { zh: 'VOICEVOX', en: 'VOICEVOX' }, where: 'home', base: base(50021), key: 'none', lists: true, docs: 'https://voicevox.hiroshiba.jp', models: [], formats: ['wav'], most: 300, voices: some('默认的=1'), note: JAPANESE },
    { id: 'aivis', name: { zh: 'AivisSpeech', en: 'AivisSpeech' }, where: 'home', base: base(10101), key: 'none', lists: true, docs: 'https://aivis-project.com', models: [], formats: ['wav'], most: 300, voices: some('默认的=888753760'), note: JAPANESE },
    { id: 'bert-vits2', name: { zh: 'Style-Bert-VITS2', en: 'Style-Bert-VITS2' }, where: 'home', base: base(5000), key: 'none', lists: true, docs: 'https://github.com/litagin02/Style-Bert-VITS2', models: [], formats: ['wav'], most: 95, fields: [LANG], voices: [], note: { zh: '声音编号写模型的名字。会日语、英语、中文。', en: 'The voice ID is the model name. Japanese, English and Chinese.' } },
    { id: 'chatterbox', name: { zh: 'Chatterbox', en: 'Chatterbox' }, where: 'home', base: base(8004, '/v1'), key: 'none', lists: true, docs: 'https://github.com/devnen/Chatterbox-TTS-Server', models: ['chatterbox-multilingual'], formats: ['wav'], most: 300, fields: [LANG], voices: some('Emily=Emily.wav'), note: { zh: '念中文、西语，要先在它那边换成 multilingual 模型，默认的只会英语。', en: 'Switch the server to the multilingual model first. The default one speaks only English.' } },
    { id: 'xtts', name: { zh: 'XTTS（xtts-api-server）', en: 'XTTS (xtts-api-server)' }, where: 'home', base: base(8020), key: 'none', lists: true, docs: 'https://github.com/daswer123/xtts-api-server', models: [], formats: ['wav'], most: 200, fields: [LANG], voices: [], note: { zh: '声音编号写它 speakers 文件夹里的名字。', en: 'The voice ID is a name from its speakers folder.' } },
    { id: 'coqui', name: { zh: 'Coqui TTS（tts-server）', en: 'Coqui TTS (tts-server)' }, where: 'home', base: base(5002), key: 'none', docs: 'https://github.com/idiap/coqui-ai-TTS', models: [], formats: ['wav'], most: 300, fields: [LANG], voices: some(FIRST), note: { zh: '声音编号写说话人的名字，只有一个声音的模型用默认的就行。', en: 'The voice ID is the speaker name. Single-voice models can use the default.' } },
    { id: 'piper', name: { zh: 'Piper', en: 'Piper' }, where: 'home', base: base(5000), key: 'none', lists: true, docs: 'https://github.com/OHF-Voice/piper1-gpl', models: [], formats: ['wav'], most: 500, voices: some(FIRST), note: { zh: '一个声音只会一种话，念什么话就下什么声音。', en: 'Each voice speaks one language, so download the one you need.' } },
    { id: 'alltalk', name: { zh: 'AllTalk', en: 'AllTalk' }, where: 'home', base: base(7851), key: 'none', lists: true, docs: 'https://github.com/erew123/alltalk_tts', models: [], formats: ['wav'], most: 500, fields: [LANG], voices: some('female_01=female_01.wav') },
    { id: 'orpheus', name: { zh: 'Orpheus', en: 'Orpheus' }, where: 'home', base: base(5005, '/v1'), key: 'none', lists: true, docs: 'https://github.com/Lex-au/Orpheus-FastAPI', models: ['orpheus'], formats: ['wav'], most: 500, voices: some('长乐 中文=长乐|白芷 中文=白芷|Javi 西语=javi|Maria 西语=maria|Tara 英语=tara'), note: { zh: '念哪种话，就要加载哪种话的模型。', en: 'Load the model for the language you need.' } },
    { id: 'f5', name: { zh: 'F5-TTS（f5-tts-api）', en: 'F5-TTS (f5-tts-api)' }, where: 'home', base: base(5010, '/v1'), key: 'none', docs: 'https://github.com/jianchang512/f5-tts-api', models: ['f5-tts'], formats: ['wav'], most: 300, voices: [], note: { zh: '声音编号这样写：参考录音的位置###录音里说的话。', en: 'The voice ID is: path of a reference recording###what it says.' } },
    { id: 'voxcpm', name: { zh: 'VoxCPM（nanovllm-voxcpm）', en: 'VoxCPM (nanovllm-voxcpm)' }, where: 'home', base: base(8000), key: 'none', docs: 'https://github.com/a710128/nanovllm-voxcpm', models: [], formats: ['mp3'], most: 300, voices: some(FIRST), note: { zh: '它没有固定的声音，每句可能不一样。想要固定的用 vLLM-Omni。', en: 'It has no fixed voice, so lines may differ. Use vLLM-Omni for a steady one.' } },
    { id: 'localai', name: { zh: 'LocalAI', en: 'LocalAI' }, where: 'home', base: base(8080, '/v1'), key: 'maybe', lists: true, docs: 'https://localai.io/features/text-to-audio/', models: ['tts'], formats: ['wav'], most: 500, fields: [LANG], voices: some(FIRST), note: { zh: '型号写你在它那里装的名字。', en: 'The model is the name you installed it under.' } },
    { id: 'speaches', name: { zh: 'Speaches', en: 'Speaches' }, where: 'home', base: base(8000, '/v1'), key: 'maybe', lists: true, docs: 'https://github.com/speaches-ai/speaches', models: ['speaches-ai/Kokoro-82M-v1.0-ONNX'], formats: ['mp3'], most: 500, voices: some(KOKORO_VOICES), note: { zh: '型号要先在它那里下好。', en: 'Download the model there first.' } },
    { id: 'mlx', name: { zh: 'mlx-audio（苹果电脑）', en: 'mlx-audio (Mac)' }, where: 'home', base: base(8000, '/v1'), key: 'none', lists: true, docs: 'https://github.com/Blaizzy/mlx-audio', models: ['mlx-community/Kokoro-82M-bf16'], formats: ['mp3'], most: 500, fields: [LANG], voices: some(KOKORO_VOICES) },
    { id: 'ollama', name: { zh: 'Ollama', en: 'Ollama' }, where: 'home', base: base(11434, '/v1'), key: 'none', docs: 'https://github.com/ollama/ollama', models: ['phonon'], formats: ['wav'], most: 1000, voices: some('Zoey|Easton|Freya'), note: { zh: '只会英语。', en: 'English only.' } },
    {
        id: 'android', name: { zh: '安卓手机（TTS Server）', en: 'Android phone (TTS Server)' }, where: 'home', base: 'http://192.168.1.2:1221', key: 'none', docs: 'https://github.com/jing332/tts-server-android', models: [], formats: ['wav'], most: 500, voices: some(FIRST),
        fields: [{ id: 'engine', name: { zh: '语音引擎', en: 'Engine' }, hint: 'com.github.jing332.tts_server_android' }], note: { zh: '手机和电脑连同一个网，地址换成手机上显示的。', en: 'Put the phone on the same network and use the address it shows.' },
    },
    { id: 'marytts', name: { zh: 'MaryTTS', en: 'MaryTTS' }, where: 'home', base: base(59125), key: 'none', docs: 'https://github.com/marytts/marytts', models: [], formats: ['wav'], most: 500, voices: some('cmu-slt-hsmm'), fields: [{ id: 'locale', name: { zh: '念哪种话', en: 'Locale' }, start: 'en_US', hint: 'en_US' }] },
];
//# sourceMappingURL=kinds-home.js.map