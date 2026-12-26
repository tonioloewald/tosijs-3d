export interface LatLon {
    /** Degrees north. */
    lat: number;
    /** Degrees east. */
    lon: number;
    /** Metres above the WGS84 ellipsoid, where known. */
    alt?: number;
}
export interface Enu {
    east: number;
    north: number;
    up: number;
}
/** Metres in a room frame: `x` right of `z` seen from above, `y` up. */
export interface RoomPoint {
    x: number;
    y: number;
    z: number;
}
/** A place on the ground, metres east and north of a reference. */
export interface Ground {
    east: number;
    north: number;
}
export interface GeoPair {
    /** Where the headset was, in its room. */
    room: RoomPoint;
    /** Where a fix put it, metres from the reference. */
    enu: Ground;
    /** How far off the fix may be, metres (one sigma). */
    sigma: number;
}
/**
 * A heading a fix carried: which way the device faced, by the location
 * service and by its own tracking, at the same moment.
 */
export interface GeoHeading {
    /** The device's yaw in its room, degrees clockwise from the room's +z. */
    room: number;
    /** Its compass bearing, degrees clockwise from north. */
    heading: number;
    /** How far off `heading` may be, degrees. */
    sigma: number;
}
export interface GeoFit {
    /** The compass bearing of the room's +z, degrees clockwise from north. */
    yaw: number;
    /** Where the room's origin is, metres east of the reference. */
    east: number;
    /** Where the room's origin is, metres north of the reference. */
    north: number;
    /** How far off a room point at `centre` may be, metres. */
    sigma: number;
    /** How far off the yaw may be, degrees (180: not known yet). */
    yawSigma: number;
    /** The room point the fit knows best: the pairs' weighted middle. */
    centre: RoomPoint;
    /** How many pairs it was made from. */
    pairs: number;
    /** The pairs' root mean square miss, metres. */
    rms: number;
}
/** Moves a room point: turned by `yaw` (clockwise, degrees), then shifted. */
export interface Rigid {
    yaw: number;
    x: number;
    y: number;
    z: number;
}
export interface GeoMarker {
    id: string;
    label: string;
    /** In its survey's frame. */
    at: RoomPoint;
}
export interface GeoSurvey {
    id: string;
    /**
     * Where the survey frame's origin is on the globe; null when it was made
     * with no location at all (then `sigma` and `yawSigma` say nothing, and it
     * is found only by putting its markers back).
     */
    origin: LatLon | null;
    /** The bearing of the survey frame's +z. */
    yaw: number;
    /** How far off a survey point at `centre` may be, metres. */
    sigma: number;
    /** How far off the yaw may be, degrees. */
    yawSigma: number;
    /** The survey point its placement knows best. */
    centre: RoomPoint;
    markers: GeoMarker[];
    /** When it was made, epoch milliseconds (the caller's clock). */
    made: number;
    /** How many sessions have placed it on the globe. */
    visits: number;
    /** A persistent anchor that brings the survey back exactly, where there is one. */
    anchor?: {
        handle: string;
        at: RoomPoint;
        yaw: number;
    };
}
/** A place as metres east, north and up of `origin`. */
export declare function toEnu(origin: LatLon, place: LatLon): Enu;
/** The place `enu` metres from `origin`. */
export declare function fromEnu(origin: LatLon, enu: Partial<Enu>): LatLon;
/** A yaw in [0, 360). */
export declare function wrapYaw(deg: number): number;
/** Where a room point is on the ground, by `fit`. */
export declare function roomToEnu(fit: GeoFit, p: RoomPoint): Ground;
/** Where a place on the ground is in the room, by `fit` (y is left to the caller). */
export declare function enuToRoom(fit: GeoFit, g: Ground): {
    x: number;
    z: number;
};
/** `p` moved by `t`. */
export declare function applyRigid(t: Rigid, p: RoomPoint): RoomPoint;
/** The move that undoes `t`. */
export declare function invertRigid(t: Rigid): Rigid;
/**
 * The turn and offset between a room and the ground, from pairs of (where the
 * headset was, where a fix put it), and headings where the fixes had them.
 * Null with fewer than two pairs, or with no pair, if there are headings.
 * Until the pairs are spread out, the yaw is a guess and `yawSigma` says so;
 * when the pairs miss each other by more than their sigmas claim, both sigmas
 * grow to match.
 */
export declare function fitFrame(pairs: readonly GeoPair[], options?: {
    /**
     * How many metres of walking one GPS error lasts (default 0: every fix
     * independent). Real errors drift slowly, so neighbouring fixes share
     * most of theirs; the sigmas then count one measurement per this many
     * metres of the walk, not one per pair.
     */
    correlated?: number;
    /**
     * Headings the fixes carried. One heading's error is shared by every
     * reading of it, so many readings count as the best one, not as many.
     */
    headings?: readonly GeoHeading[];
}): GeoFit | null;
/** How far off a room point may be on the ground, by `fit`, metres. */
export declare function positionSigma(fit: GeoFit, p: RoomPoint): number;
/**
 * Whether a fix at `room` should become a pair, given the last pair kept:
 * after moving `metres` (default 2) or waiting `seconds` (default 15). A GPS
 * error drifts slowly, so ten fixes in one spot are one measurement, not ten.
 */
export declare function keepPair(last: {
    room: RoomPoint;
    time: number;
} | null, next: {
    room: RoomPoint;
    time: number;
}, metres?: number, seconds?: number): boolean;
/**
 * Where a stored survey sits in this session's room: the move from survey
 * coordinates to room coordinates, by the survey's placement on the globe and
 * this session's fit, or null when it has no placement. `reference` is the
 * place the fit's metres count from. Heights stay as they were made (the
 * floor then is the floor now).
 */
export declare function surveyInRoom(survey: GeoSurvey, fit: GeoFit, reference: LatLon): Rigid | null;
/**
 * How far off a survey point may be where `surveyInRoom` puts it, metres:
 * the survey's own placement and this session's fit, both.
 */
export declare function surveyPointSigma(survey: GeoSurvey, fit: GeoFit, at: RoomPoint, inRoom: RoomPoint): number;
/**
 * Where a survey sits in the room, from its markers put back where they
 * belong (`survey`: the marker's point in the survey, `room`: where it was put
 * in the room). One control fixes the position and keeps `prior`'s turn; two
 * or more, at least half a metre apart, fix the turn as well. Height moves by
 * the controls' mean.
 */
export declare function snapSurvey(controls: readonly {
    survey: RoomPoint;
    room: RoomPoint;
}[], prior: Rigid): Rigid;
/**
 * The survey's placement on the globe again, once this session knows where
 * it is in the room (`inRoom`, from `snapSurvey`): this session's estimate,
 * averaged with what the survey held by how sure each is, so a survey lands
 * closer with every visit.
 *
 * `at` is the survey point this session knows best (default its `centre`):
 * with one marker put back, that marker, since the others hang on a turn
 * nobody knows yet. `turn: false` (one marker put back) keeps the survey's
 * yaw, because `inRoom`'s turn then came from the survey itself and is no
 * news. A survey with no origin takes this session's placement whole.
 */
export declare function regeoSurvey(survey: GeoSurvey, inRoom: Rigid, fit: GeoFit, reference: LatLon, options?: {
    at?: RoomPoint;
    turn?: boolean;
}): GeoSurvey;
/**
 * A survey placed with no fit: by one rough fix (`place`, within `accuracy`
 * metres, taken where the survey point `at` was), with no turn known; or,
 * with no fix at all, not placed (`origin: null`). Enough to say which
 * surveys are near; putting markers back does the rest.
 */
export declare function roughSurvey(id: string, made: number, fix?: {
    place: LatLon;
    accuracy: number;
    at: RoomPoint;
}): GeoSurvey;
/**
 * A new survey for this session's room: its frame is the room's, placed on
 * the globe by `fit`.
 */
export declare function surveyFromFit(id: string, fit: GeoFit, reference: LatLon, made: number): GeoSurvey;
/** A survey's placement brought up to date with this session's fit (markers kept). */
export declare function placeSurvey(survey: GeoSurvey, fit: GeoFit, reference: LatLon): GeoSurvey;
/** Where a survey's best-known point (its `centre`) is on the globe; null with no placement. */
export declare function surveyPlace(survey: GeoSurvey): LatLon | null;
/** Metres between two places on the ground (a flat approximation, fine within kilometres). */
export declare function groundDistance(a: LatLon, b: LatLon): number;
/**
 * A survey from untrusted data (a file, storage another version wrote), or
 * null if it is not one. Only the fields a survey has are kept.
 */
export declare function readSurvey(x: unknown): GeoSurvey | null;
//# sourceMappingURL=geo-frame.d.ts.map