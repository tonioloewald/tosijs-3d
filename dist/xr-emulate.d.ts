/** Chrome's flags for a headset test: the real GPU (Metal on a Mac) and sound without a gesture. */
export declare const XR_EMULATOR_CHROME_ARGS: string[];
/**
 * Turns certificate checks off for EVERY site the browser opens, so a local
 * dev server's certificate passes. Only for a browser that opens nothing but
 * your own pages; prefer `mkcert -install` or Playwright's `ignoreHTTPSErrors`.
 */
export declare const XR_EMULATOR_LOCAL_CERT_ARGS: string[];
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