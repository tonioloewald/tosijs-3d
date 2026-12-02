/** Chrome's flags for a headset test: the real GPU, sound without a gesture, a local certificate. */
export declare const XR_EMULATOR_CHROME_ARGS: string[];
export interface XrTestOptions {
    /** One of iwer's device presets (default `metaQuest3`). */
    device?: string;
    /** Both eyes (default true). */
    stereo?: boolean;
}
/**
 * The page side: `__deep`, `__xr` and `__xrTest`, as a script. It needs iwer's
 * build (`IWER`) loaded first; `xrEmulatorScript` puts the two together.
 */
export declare function xrTestHelpers(options?: XrTestOptions): string;
/**
 * The whole script for a page: iwer's build, then the helpers. Reads iwer
 * from the project's `node_modules` unless `iwer` (its build's source) is
 * given. For Playwright's `addInitScript({ content })`.
 */
export declare function xrEmulatorScript(options?: XrTestOptions & {
    iwer?: string;
}): Promise<string>;
//# sourceMappingURL=xr-emulate.d.ts.map