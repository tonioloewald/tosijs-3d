/**
 * Where a turret points its barrel, for how `smart` it is. Pure and
 * Babylon-free: [[b3d-turret]] calls it every frame, its tests fly the shells.
 *
 * `smart` (0..1) is a skill CURVE, and the parts of a firing solution come in
 * at different speeds:
 *  - 0:    aims straight at where the target is now. Misses anything crossing,
 *          and falls short at range.
 *  - →0.5: LEAD ramps to full (aim where the target will be).
 *  - →1:   the FALL of the shot ramps to full. A shell drops, and it slows, so
 *          it drops further and arrives later than its muzzle speed says. All of
 *          that is one skill, scaled by `smart` together: allowing for a slow
 *          shell's arc and not for its lateness makes it miss a crossing target
 *          by more than allowing for neither.
 */
import { ballisticAim } from './ballistics.js'
import { gLen, gNormalize, gSub, type Vec3 } from './guidance.js'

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

/** The direction (a unit vector) a turret of this skill aims in. */
export function turretAim(shot: TurretShot): Vec3 {
  const { mount, target, velocity, gravity, mass } = shot
  const smart = Math.max(0, Math.min(1, shot.smart))
  const lead = Math.min(1, smart / 0.5)
  const speed = Math.max(1, shot.speed)
  const drag = mass > 0 ? Math.max(0, shot.drag) : 0

  const distance = gLen(gSub(target, mount))
  const quick = distance / speed
  // A shell slowed by quadratic drag alone covers d in (e^(kd) - 1) / kv.
  const k = drag > 0 ? drag / mass : 0
  const slowed = k > 0 ? Math.expm1(k * distance) / (k * speed) : quick
  const flight = (quick + (slowed - quick) * smart) * lead

  const point: Vec3 = {
    x: target.x + velocity.x * flight,
    y: target.y + velocity.y * flight,
    z: target.z + velocity.z * flight,
  }
  const straight = gNormalize(gSub(point, mount))
  if (smart === 0) return straight
  // Out of a slowing shell's reach, aim as if it did not slow: it lands nearer
  // than a flat shot would.
  const arc =
    ballisticAim(mount, point, speed, gravity, { dragCoeff: drag, mass }) ??
    ballisticAim(mount, point, speed, gravity) ??
    straight
  return gNormalize({
    x: straight.x + (arc.x - straight.x) * smart,
    y: straight.y + (arc.y - straight.y) * smart,
    z: straight.z + (arc.z - straight.z) * smart,
  })
}
