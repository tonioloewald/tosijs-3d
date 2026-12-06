/** Where relative URLs resolve on this page, or null off a page (or on one, like `about:blank`, that has nowhere to resolve them). */
export declare function pageBase(): string | null;
/**
 * The address `url` fetches from, when it is a `data:` URL (unless `data` is
 * false), on the page's own origin or on one of `origins`; otherwise null.
 * Resolved against `base` (default: the page). Off a page, a path stays a
 * path from the site's root.
 */
export declare function allowedUrl(url: string, origins?: readonly string[], options?: {
    base?: string | null;
    data?: boolean;
}): string | null;
//# sourceMappingURL=allowed-url.d.ts.map