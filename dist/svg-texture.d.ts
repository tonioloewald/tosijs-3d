import * as BABYLON from '@babylonjs/core';
export type SvgTextureOptions = {
    /** The Babylon scene that owns this texture. */
    scene: BABYLON.Scene;
    /** Texture resolution in pixels (square). Default 512. */
    resolution?: number;
    /** Fetch SVG from this URL and render once. */
    url?: string;
    /** Live SVG element reference (dynamic mode). */
    element?: SVGSVGElement;
    /** Re-render interval in ms for dynamic mode. Default 30. */
    updateInterval?: number;
    /**
     * Mipmapped, trilinear and anisotropic (default `true`). A panel is nearly
     * always drawn SMALLER than its texture: a 1024 px panel 30 cm wide at
     * 1.4 m covers about 300 px of a Quest 3's view, so unfiltered its text and
     * hairlines alias and crawl as the head moves. Costs a third more texture
     * memory and a mip rebuild per repaint. `false` for a texture always seen at
     * about one texel per pixel.
     */
    mipmaps?: boolean;
    /**
     * Upload with colour multiplied by alpha; draw it with
     * `ALPHA_PREMULTIPLIED`. Straight alpha fringes dark wherever drawn pixels
     * meet transparent ones inside the texture (a panel's rounded corners: the
     * filter mixes in the transparent pixels' black). Premultiplied, those
     * pixels contribute nothing. Off by default: a light's gel wants straight.
     */
    premultiplied?: boolean;
};
/**
 * What repainting SVG textures has cost on the main thread, across every
 * instance: `checks` are serialise-and-compare passes, `repaints` the ones
 * that changed and were redrawn, `ms` the time both took here. The browser's
 * own SVG rasterising happens off this thread and is NOT in it. Perf Stats
 * reads this once a second.
 */
export declare const svgTextureCost: {
    checks: number;
    repaints: number;
    ms: number;
    recalled: number;
};
export declare const svgTextureCache: {
    /** At most this many pictures, across every texture. */
    maxPictures: number;
    /** And at most this many bytes of them (a picture is resolution² × 4). */
    maxBytes: number;
    /** How many pictures are kept now, and their bytes (read only). */
    readonly pictures: number;
    readonly bytes: number;
};
export declare class SvgTexture {
    texture: BABYLON.DynamicTexture | BABYLON.Texture;
    private _resolution;
    private _interval;
    private _element;
    private _scene;
    private _rendering;
    /** A new element arrived mid-render: render again when that one lands. */
    private _again;
    private _img;
    private _lastXml;
    private _warnedFailure;
    private _premul;
    /** Its pictures' keys in the shared cache start with this. */
    private _id;
    constructor(options: SvgTextureOptions);
    /**
     * Draw a different live element from now on. The texture keeps its current
     * picture until the new one is drawn (a render is asynchronous), so a panel
     * swapping its content never shows a blank frame.
     */
    setElement(element: SVGSVGElement): void;
    /** Manually trigger a re-render from the live SVG element. */
    render(): void;
    /** Render an arbitrary SVG string to the texture. */
    renderString(svgString: string): void;
    dispose(): void;
}
//# sourceMappingURL=svg-texture.d.ts.map