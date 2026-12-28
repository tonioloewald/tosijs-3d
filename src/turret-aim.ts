/**
 * Where a turret points its barrel, for how `smart` it is. Pure and
 * Babylon-free: [[b3d-turret]] calls it every frame, its tests fly the shells.
 *
 * `smart` (0..1) is a skill, and the parts of a firing solution do NOT come in
 * together: the ones that take more working out come in later (`turretSkill`).
 *
 *  - 0:           aims straight at where the target is now. Misses anything
 *                 crossing, and falls short at range.
 *  - 0 → 0.5:     LEAD. Aims ahead by how far the target moves while a shell
 *                 covers the distance to where it is NOW (a division).
 *  - 0.25 → 0.75: DROP. Aims high for gravity (a formula).
 *  - 0.5 → 0.75:  THE MEETING POINT. The lead becomes where shell and target
 *                 actually meet (a quadratic).
 *  - 0.75 → 1:    THE AIR. The shell's real flight: its time along the arc,
 *                 and the drag that makes it drop further and arrive later.
 *
 * So 0 and 0.5 are what they were before the last two stages existed, 0.75
 * would never miss in a vacuum, and 1 knows its shells.
 */
import { ballisticAim, flatFireAim } from './ballistics.js'
import { gLen, gNormalize, gSub, interceptTime, type Vec3 } from './guidance.js'

export interface TurretShot {
  /** Where the barrel turns, and the shell leaves from. */
  mount: Vec3
  /** Where the target is now. */
  target: Vec3
  /** How it is moving (m/s). */
  velocity: Vec3
  /** Muzzle speed (m/s). */
  speed: number
  /** World gravity along y, e.g. -9.81. */
  gravity: number
  /** The shell's `dragCoeff`; 0 flies without slowing. */
  drag: number
  mass: number
  /** Skill, 0..1. */
  smart: number
}

/** How much of each part of a firing solution a skill uses, each 0..1. */
export interface TurretSkill {
  /** Aiming ahead of a moving target. */
  lead: number
  /** Aiming high for gravity. */
  drop: number
  /** Leading to where shell and target meet, not by the distance now. */
  meet: number
  /** The shell's real flight: time along its arc, and drag. */
  air: number
}

const ramp = (smart: number, from: number, to: number) =>
  Math.max(0, Math.min(1, (smart - from) / (to - from)))

/** What a turret of this `smart` allows for: the harder a part is to work out, the later it comes in. */
export function turretSkill(smart: number): TurretSkill {
  const s = smart > 0 ? Math.min(1, smart) : 0
  return {
    lead: ramp(s, 0, 0.5),
    drop: ramp(s, 0.25, 0.75),
    meet: ramp(s, 0.5, 0.75),
    air: ramp(s, 0.75, 1),
  }
}

const ahead = (from: Vec3, velocity: Vec3, seconds: number): Vec3 => ({
  x: from.x + velocity.x * seconds,
  y: from.y + velocity.y * seconds,
  z: from.z + velocity.z * seconds,
})

/**
 * For a point no arc reaches: the arc that passes highest over it. It is where
 * the low arc ends as a target leaves range, so the barrel does not jump there.
 */
function highest(mount: Vec3, point: Vec3, speed: number, gravity: number) {
  const dx = point.x - mount.x
  const dz = point.z - mount.z
  const x = Math.hypot(dx, dz)
  const g = Math.abs(gravity)
  if (x < 1e-6 || g < 1e-9) return gNormalize(gSub(point, mount))
  const angle = Math.atan((speed * speed) / (g * x))
  const c = Math.cos(angle)
  return { x: (dx / x) * c, y: Math.sin(angle), z: (dz / x) * c }
}

/** A target as a turret follows it: where it was last seen, and how it is moving. */
export interface TargetTrack {
  at: Vec3
  /** Its velocity (m/s), over about the last fifth of a second. */
  velocity: Vec3
  /** Seconds it has been followed. */
  seen: number
}

/** A velocity settles over this long, in seconds. */
const SETTLE = 0.2
/** Faster than anything flies: an origin shift or a teleport, not movement. */
const JUMP = 1000

/**
 * Follow a target from where it is this frame: its velocity, steadied over a
 * fifth of a second. One frame's step over one frame's time swings with the
 * frame rate (3.3 to 7.5 m/s for a steady 5, at an uneven 20 frames a second),
 * and a lead is that error times the shell's flight. A target that turns is
 * led wrongly for that fifth of a second, which is a gunner's reaction time.
 *
 * A step no target could make (the floating origin moving, a respawn) keeps
 * the velocity and starts again from the new place.
 */
export function followTarget(
  track: TargetTrack | null | undefined,
  position: Vec3,
  dt: number
): TargetTrack {
  // By name: a Babylon Vector3's x, y and z are getters.
  const at = { x: position.x, y: position.y, z: position.z }
  if (track == null) return { at, velocity: { x: 0, y: 0, z: 0 }, seen: 0 }
  if (!(dt > 1e-5)) return track
  const step = gSub(at, track.at)
  if (gLen(step) > JUMP * dt)
    return { at, velocity: track.velocity, seen: track.seen }
  // An average until it has been seen for long enough, then a running one.
  const k = Math.max(1 - Math.exp(-dt / SETTLE), dt / (track.seen + dt))
  const v = track.velocity
  return {
    at,
    velocity: {
      x: v.x + (step.x / dt - v.x) * k,
      y: v.y + (step.y / dt - v.y) * k,
      z: v.z + (step.z / dt - v.z) * k,
    },
    seen: track.seen + dt,
  }
}

/** The direction (a unit vector) a turret of this skill aims in. */
export function turretAim(shot: TurretShot): Vec3 {
  const { mount, target, velocity, gravity } = shot
  const skill = turretSkill(shot.smart)
  const speed = Math.max(1, shot.speed)
  const air =
    shot.mass > 0 && shot.drag > 0
      ? { dragCoeff: shot.drag, mass: shot.mass }
      : undefined

  // How long the shell is taken to fly, which is how far ahead to aim.
  const quick = gLen(gSub(target, mount)) / speed
  let flight = quick
  if (skill.meet > 0) {
    const met = interceptTime(mount, speed, target, velocity) ?? quick
    flight += (met - quick) * skill.meet
    if (skill.air > 0) {
      // When it really gets there, up its arc and slowing: the target has
      // moved on by then, so ask again from where it will be.
      let real = met
      for (let i = 0; i < 3; i++) {
        const there = ahead(target, velocity, real)
        const solution = flatFireAim(mount, there, speed, gravity, air)
        if (solution == null) break
        real = solution.time
      }
      flight += (real - met) * skill.air
    }
  }

  const point = ahead(target, velocity, flight * skill.lead)
  const straight = gNormalize(gSub(point, mount))
  if (skill.drop === 0) return straight
  const arc =
    ballisticAim(mount, point, speed, gravity) ??
    highest(mount, point, speed, gravity)
  const aim = {
    x: straight.x + (arc.x - straight.x) * skill.drop,
    y: straight.y + (arc.y - straight.y) * skill.drop,
    z: straight.z + (arc.z - straight.z) * skill.drop,
  }
  if (skill.air > 0 && air != null) {
    // Out of a slowing shell's reach, the arc it would need without drag.
    const slowed = flatFireAim(mount, point, speed, gravity, air)?.dir ?? arc
    aim.x += (slowed.x - arc.x) * skill.air
    aim.y += (slowed.y - arc.y) * skill.air
    aim.z += (slowed.z - arc.z) * skill.air
  }
  return gNormalize(aim)
}
