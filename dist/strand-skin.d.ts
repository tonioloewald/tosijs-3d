type V3 = readonly [number, number, number];
export interface StrandChain {
    /** The strand's joints at rest, root first, in the mesh's frame. */
    points: readonly V3[];
    /** Each point's joint index in the skin. */
    joints: readonly number[];
}
export interface StrandSkinOptions {
    /** Metres: vertices this near the strand's line go (partly) onto it. */
    reach: number;
    /** Metres down the strand where it takes a vertex wholly (default: its first link). */
    fade?: number;
}
/**
 * Reweight the vertices near `chain` onto its joints. `joints` and
 * `weights` are four per vertex; new arrays are returned and the inputs are
 * left alone. `taken` counts the vertices the strand took any share of.
 */
export declare function strandSkin(positions: ArrayLike<number>, joints: ArrayLike<number>, weights: ArrayLike<number>, chain: StrandChain, options: StrandSkinOptions): {
    joints: Uint16Array;
    weights: Float32Array;
    taken: number;
};
export {};
//# sourceMappingURL=strand-skin.d.ts.map