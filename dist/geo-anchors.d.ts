import * as BABYLON from '@babylonjs/core';
import { type GeoFit, type GeoMarker, type GeoSurvey } from './geo-frame.js';
import { type GeoPlace, type GeoSource, type TrackedPose } from './geo-source.js';
export interface GeoStore {
    put(survey: GeoSurvey): Promise<void>;
    delete(id: string): Promise<void>;
    all(): Promise<GeoSurvey[]>;
}
/** Kept places: spots to stand on and what to point at, to feed a stand-in location. */
export interface GeoPlaces {
    put(place: GeoPlace): Promise<void>;
    delete(id: string): Promise<void>;
    all(): Promise<GeoPlace[]>;
}
/** Surveys kept in this browser (IndexedDB), read back through `readSurvey`. */
export declare function geoStore(name?: string): GeoStore;
/** Places kept in this browser (IndexedDB), newest first. */
export declare function geoPlaces(name?: string): GeoPlaces;
/**
 * Where a viewer is in a room frame, and which way it faces, for a stand-in
 * location source (`fauxGeo({ pose })`). `forward` is a direction in the
 * scene: the head's, or a controller's to make the heading what it points at.
 */
export declare function trackedPose(room: BABYLON.TransformNode, position: BABYLON.Vector3, forward: BABYLON.Vector3): TrackedPose;
/** Surveys kept only in memory: for tests, or a session that should leave nothing behind. */
export declare function memoryGeoStore(surveys?: GeoSurvey[]): GeoStore;
/** What a marker looks like. `show` is called whenever its doubt changes. */
export interface GeoPin {
    readonly node: BABYLON.TransformNode;
    /** `sigma`: how far off it may be (metres); `sure`: placed or put back this session. */
    show(sigma: number, sure: boolean): void;
    /** Its label changed (a marker renumbered as it joins another survey). */
    setLabel?(label: string): void;
    dispose(): void;
}
export interface GeoAnchorsOptions {
    /** The frame markers live in: a session's `xrFrames.room` (real metres). */
    room: BABYLON.TransformNode;
    /** Where the viewer's head is now, in the scene, or null. */
    head: () => BABYLON.Vector3 | null;
    /**
     * Which way the head faces, a direction in the scene. Needed to use a
     * source's headings (then north is known at once); without it they are
     * ignored and north comes from walking.
     */
    facing?: () => BABYLON.Vector3 | null;
    source: GeoSource;
    /** Where surveys are kept (default: this browser's `geoStore()`). */
    store?: GeoStore;
    /** Surveys made within this many metres of the first fix come back (default 2000). */
    near?: number;
    /**
     * Fixes said to be worse than this are not used to find north, metres
     * (default 30). A worse fix still says which surveys are near.
     */
    worstFix?: number;
    /**
     * With no fix this many seconds after starting (or a refusal), every kept
     * survey comes back, to be found by putting its markers back (default 20).
     */
    waitForFix?: number;
    /** Draws a marker (default: a dot on a stalk, and a ring the size of its doubt). */
    makePin?: (marker: GeoMarker, scene: BABYLON.Scene) => GeoPin;
    /** Called whenever the status or a marker changes. */
    handleChange?: () => void;
}
export interface PlacedMarker {
    readonly marker: GeoMarker;
    /** The survey it belongs to. */
    readonly survey: string;
    readonly pin: GeoPin;
    /** How far off it may be, metres (0 when placed or put back this session). */
    readonly sigma: number;
    /** Placed this session, or its survey has had a marker put back. */
    readonly sure: boolean;
    /** Shown: false until this session knows where it is. */
    readonly shown: boolean;
}
/**
 * How far a survey is found this session:
 * - `here`: made this session, or two of its markers put back; every marker
 *   is where it belongs.
 * - `turning`: one marker put back. Where the survey is, is known; which way
 *   it faces is not, so the others wait for a second (unless GPS knows the
 *   turn well enough to show them with rings).
 * - `gps`: placed by location, each marker within its ring.
 * - `hidden`: not placed: put one of its markers back by hand.
 */
export type GeoFound = 'here' | 'turning' | 'gps' | 'hidden';
/** A survey in play this session, for a panel that lists what to find. */
export interface GeoSurveyInPlay {
    readonly id: string;
    /** When it was made, epoch milliseconds. */
    readonly made: number;
    /** Made this session. */
    readonly own: boolean;
    readonly found: GeoFound;
    readonly markers: readonly PlacedMarker[];
    /** Metres from here by location, where both are known. */
    readonly distance: number | null;
}
export interface GeoStatus {
    /** The source's name. */
    source: string;
    /** Fixes heard. */
    fixes: number;
    /** The last fix's accuracy, metres. */
    accuracy: number | null;
    /** Fixes that became pairs. */
    pairs: number;
    /** Metres walked between pairs. */
    walked: number;
    /** How sure north is, degrees (null: no fit yet). */
    yawSigma: number | null;
    /** How sure where you are is, metres. */
    sigma: number | null;
    /** Surveys in play (made here or brought back). */
    surveys: number;
    /** Surveys brought back that wait for a marker picked and put back by hand (`hidden` or `turning`). */
    toFind: number;
    markers: number;
    /** There are fixes, but none good enough to find north. */
    coarse: boolean;
    /** Why there are no fixes, if there are none. */
    error: string | null;
}
export interface GeoAnchors {
    readonly fit: GeoFit | null;
    readonly status: GeoStatus;
    readonly markers: readonly PlacedMarker[];
    /** Surveys with markers, newest first. */
    readonly surveys: readonly GeoSurveyInPlay[];
    /**
     * A new marker at a scene point (a controller's tip, against the thing),
     * labelled with the next number unless given a label.
     */
    place(point: BABYLON.Vector3, label?: string): PlacedMarker;
    /**
     * `marker` put back where it belongs: its survey moves with it. The marker
     * need not be shown: pick it from `surveys` and touch its thing. One put
     * back fixes where its survey is; a second, a few metres from the first,
     * fixes its turn and shows the rest.
     */
    putBack(marker: PlacedMarker, point: BABYLON.Vector3): void;
    /** Forget a marker. */
    remove(marker: PlacedMarker): void;
    /** The marker nearest a scene point, within `within` metres (default 0.25). */
    nearest(point: BABYLON.Vector3, within?: number): PlacedMarker | null;
    /**
     * Forget the fixes so far and fit again from the next: after a stand-in
     * location was set again, so the old fixes and the new disagree.
     */
    resetFit(): void;
    /** Write what changed to the store now. */
    save(): Promise<void>;
    /** Save, stop listening and dispose the pins. */
    dispose(): Promise<void>;
}
/** The status as short lines, for a panel. */
export declare function geoStatusLines(s: GeoStatus): string[];
/** The default marker: a dot, a stalk to the floor, and a ring of its doubt. */
export declare function geoPin(marker: GeoMarker, scene: BABYLON.Scene): GeoPin;
export interface GeoCompassOptions {
    /** The room frame the anchors use (`scene.xrFrames.room`). */
    room: BABYLON.TransformNode;
    /** Where the head is in the scene (the XR camera's `globalPosition`). */
    head: () => BABYLON.Vector3 | null;
    /** Shown while north is known to within this many degrees (default 45). */
    within?: number;
}
/**
 * A compass on the floor at your feet, its needle on true north as `geo`'s
 * fit has it: it appears once north is known (from a heading, or a walk with
 * GPS), green when sure to within 10°, amber otherwise. Returns its dispose.
 */
export declare function geoCompass(geo: GeoAnchors, options: GeoCompassOptions): () => void;
/**
 * Geo anchors for one session: markers on real things, kept as surveys and
 * brought back on later days. Create it once the session's room frame exists,
 * dispose it when the session ends (that saves).
 */
export declare function geoAnchors(options: GeoAnchorsOptions): GeoAnchors;
//# sourceMappingURL=geo-anchors.d.ts.map