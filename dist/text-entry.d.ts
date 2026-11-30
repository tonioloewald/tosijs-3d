/**
 * Did this event come from somewhere the person is typing?
 *
 * Call it before consuming a key on a global listener. Returns `false` for a
 * missing or malformed event rather than throwing — a listener that dies on a
 * synthetic event is worse than one that occasionally claims a key.
 */
export declare function isTextEntry(event: unknown): boolean;
/** The keyboard module reports whether a field in a scene has the keys. */
export declare function setSceneTyping(has: () => boolean): void;
/**
 * Is the person typing, into a page's input or a field in a scene? Ask it
 * before a key steers, fires or picks anything.
 */
export declare function isTyping(event: unknown): boolean;
//# sourceMappingURL=text-entry.d.ts.map