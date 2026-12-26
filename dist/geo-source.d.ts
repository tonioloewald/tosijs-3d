export interface GeoFix {
    /** Degrees north. */
    lat: number;
    /** Degrees east. */
    lon: number;
    /** Metres above the ellipsoid, where the source knows it. */
    alt?: number;
    /** How far off the position may be, metres. */
    accuracy: number;
    /** When it was measured, epoch milliseconds. */
    time: number;
    /** Which way the device faced, degrees clockwise from north, where the source knows. */
    heading?: number;
    /** How far off `heading` may be, degrees. */
    headingAccuracy?: number;
}
export interface GeoSource {
    readonly name: string;
    /**
     * Start sending fixes to `handleFix`; returns a function that stops.
     * `handleError` hears why there are none (denied, unavailable).
     */
    start(handleFix: (fix: GeoFix) => void, handleError?: (reason: string) => void): () => void;
}
/** A fix from untrusted data, or null if it is not one. */
export declare function readGeoFix(x: unknown): GeoFix | null;
/** The page's own geolocation, at the best accuracy the device has. */
export declare function deviceGeo(): GeoSource;
export interface ManualGeo extends GeoSource {
    /** Send a fix to whoever has started this source. */
    push(fix: GeoFix): void;
}
/** A source you push fixes into. */
export declare function manualGeo(name?: string): ManualGeo;
/**
 * GPS-like error, seeded: call it with the seconds since the last fix and it
 * gives metres east and north. Each error keeps most of the last one (a
 * first-order Gauss-Markov process with a `seconds` time constant), so the
 * error wanders the way real GPS does; `sigma` is its spread, per axis.
 */
export declare function driftingGps(seed: number, sigma?: number, seconds?: number): (dt: number) => {
    east: number;
    north: number;
};
/** What a stand-in location service is told: where the device is, and which way it faces. */
export interface GeoFeed {
    /** Degrees north. */
    lat: number;
    /** Degrees east. */
    lon: number;
    /** Metres above the ellipsoid, where known. */
    alt?: number;
    /** Which way the device faces, degrees clockwise from north. */
    heading: number;
    /** How far off the place may be, metres (default 0.3: standing on a spot you can find again). */
    accuracy?: number;
    /** How far off the heading may be, degrees (default 2: pointing at something far away). */
    headingAccuracy?: number;
}
/** A feed kept to be used again: a spot you can stand on, and what you point at from it. */
export interface GeoPlace extends GeoFeed {
    id: string;
    label: string;
    /** When it was made, epoch milliseconds. */
    made: number;
}
/** Where a tracked device is (metres in a frame that tracks it) and which way it faces. */
export interface TrackedPose {
    x: number;
    y: number;
    z: number;
    /** Degrees clockwise from the frame's +z, seen from above. */
    yaw: number;
}
export interface FauxGeoOptions {
    /** Where the device is now by its own tracking (an XR room's metres), or null. */
    pose: () => TrackedPose | null;
    /** Fixes a second (default 5). */
    rate?: number;
    /** How far tracking drifts, metres per metre moved (default 0.01). */
    drift?: number;
    name?: string;
}
export interface FauxGeo extends GeoSource {
    /**
     * The device is at `feed` now, facing its heading. `at` is the pose that
     * means (default: the device's pose now), so a heading can be the
     * direction a controller points rather than the one the head faces.
     * Fixes from now on are the feed plus how the device has moved since.
     */
    set(feed: GeoFeed, at?: TrackedPose): void;
    /** Stop sending fixes until set again. */
    clear(): void;
    /** What it was last set to. */
    readonly feed: GeoFeed | null;
}
/** A stand-in for a good location service, fed by hand and moved by tracking. */
export declare function fauxGeo(options: FauxGeoOptions): FauxGeo;
/** A kept place from untrusted data (storage another version wrote), or null. */
export declare function readGeoPlace(x: unknown): GeoPlace | null;
//# sourceMappingURL=geo-source.d.ts.map