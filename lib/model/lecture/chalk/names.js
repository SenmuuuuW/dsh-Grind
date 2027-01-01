/** Field names are data, never selectors or property paths. */
export const idPattern = /^(?!(?:__proto__|prototype|constructor)$)[\p{L}\p{N}_-]{1,32}$/u;
export const fieldPattern = /^(?!(?:prototype|constructor|innerHTML|dangerouslySetInnerHTML|style|on[A-Z].*)$)[a-zA-Z][a-zA-Z0-9_]{0,31}$/;
export const domains = ['graph', 'math', 'circuit', 'motion', 'signal', 'matter', 'solid', 'flow', 'quantum', 'linkage', 'algebra', 'phasor', 'exchange', 'chance', 'wave', 'rig', 'incline', 'catalyst', 'sightline', 'linear', 'linked', 'kit'];
//# sourceMappingURL=names.js.map