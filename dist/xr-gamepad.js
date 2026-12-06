/*
# xr-gamepad

`XrGamepadSource` adapts the live XR controllers (from `gamepad.ts`'s
`xrControllers()`) to a [[virtual-gamepad]] `VirtualGamepad`, so XR input flows
through the *same* spine as the keyboard, hardware pad, and on-screen glass
gamepad. Add it to the active `MappedInputProvider` and whatever a controllable's
mapping does on flat — it does in VR, no per-entity XR code.

Standard `xr-standard-*` mappings (Quest / oculus-touch layout):

| VirtualGamepad | XR component |
| --- | --- |
| `leftStickX/Y`, `rightStickX/Y` | `xr-standard-thumbstick` (Y inverted: up = +) |
| `leftTrigger`, `rightTrigger` | `xr-standard-trigger` |
| `leftBumper`, `rightBumper` | `xr-standard-squeeze` (grip) |
| `buttonA`, `buttonB` | right `a-button`, `b-button` |
| `buttonX`, `buttonY` | left `x-button`, `y-button` |
| `leftStickPress`, `rightStickPress` | pressing `xr-standard-thumbstick` |

The thumbsticks get the same 0.15 per-axis deadzone as a hardware pad. A
thumbstick at rest, or pushed sideways to turn, reads a little on the other
axis; without the deadzone that drifts anything that integrates a stick, such
as the biped's look pitch, which is also its aim.

## Example

XR-only. Adapts live XR controllers to the same `VirtualGamepad` spine as the keyboard and hardware
pad, so XR input flows through one path:

```javascript
import { XrGamepadSource } from 'tosijs-3d'
// new XrGamepadSource(...) → .poll() yields a VirtualGamepad from the immersive controllers, merged
// with the other sources by CompositeInputProvider. Wired automatically inside <tosi-b3d-controller>.
```
*/
import { emptyGamepad, } from './virtual-gamepad.js';
import { applyDeadzone, releaseMenuOwned } from './hardware-gamepad.js';
const DEADZONE = 0.15;
export class XrGamepadSource {
    controllers;
    kind = 'xr';
    constructor(controllers) {
        this.controllers = controllers;
    }
    /**
     * The controllers as a pad. `raw` keeps the buttons a radial menu owns
     * (the radial host reads those; the game is given them as up).
     */
    poll(raw = false) {
        const pad = emptyGamepad();
        const left = this.controllers['left'];
        const right = this.controllers['right'];
        if (left != null) {
            const ts = left['xr-standard-thumbstick']?.axes;
            if (ts != null) {
                pad.leftStickX = applyDeadzone(ts.x, DEADZONE);
                // up = positive, matching the other sources
                pad.leftStickY = applyDeadzone(-ts.y, DEADZONE);
            }
            pad.leftTrigger = left['xr-standard-trigger']?.value ?? 0;
            pad.leftBumper = left['xr-standard-squeeze']?.value ?? 0;
            pad.buttonX = left['x-button']?.pressed ? 1 : 0;
            pad.buttonY = left['y-button']?.pressed ? 1 : 0;
            pad.leftStickPress = left['xr-standard-thumbstick']?.pressed ? 1 : 0;
        }
        if (right != null) {
            const ts = right['xr-standard-thumbstick']?.axes;
            if (ts != null) {
                pad.rightStickX = applyDeadzone(ts.x, DEADZONE);
                pad.rightStickY = applyDeadzone(-ts.y, DEADZONE);
            }
            pad.rightTrigger = right['xr-standard-trigger']?.value ?? 0;
            pad.rightBumper = right['xr-standard-squeeze']?.value ?? 0;
            pad.buttonA = right['a-button']?.pressed ? 1 : 0;
            pad.buttonB = right['b-button']?.pressed ? 1 : 0;
            pad.rightStickPress = right['xr-standard-thumbstick']?.pressed ? 1 : 0;
        }
        return raw ? pad : releaseMenuOwned(pad);
    }
}
//# sourceMappingURL=xr-gamepad.js.map