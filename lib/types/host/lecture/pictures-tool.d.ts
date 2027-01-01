import type { Context } from '@deepseek-ai/cordis';
import type { Agent } from '@deepseek-ai/dsh-agent';
import type { ToolDefinition } from '@deepseek-ai/dsh-tools';
import type { WebServerLike } from '../http.js';
import { guarded } from '../trust-fence.js';
import type { Pictures } from './pictures.js';
export declare const PICTURE_TOOL = "whiteboard_pictures";
export declare const PICTURE_PREFIX = "/diagnostic-tutor/picture";
/** `lessonOf`：花钱的搜索按节算次数。 */
export declare function createPictureTool(ctx: Context, pictures: Pictures, isLinked: (agent: Agent | undefined) => boolean, lessonOf?: (sessionId: string) => string): ToolDefinition;
export declare function createPictureHandler(pictures: Pictures): ReturnType<typeof guarded>;
export declare const registerPictureHttp: (server: WebServerLike, pictures: Pictures) => (() => void);
//# sourceMappingURL=pictures-tool.d.ts.map