/*
# hardware-gamepad

Maps a physical gamepad (via `navigator.getGamepads()`) to a `VirtualGamepad`.
Uses the Standard Gamepad layout (axes 0-3, buttons 0-16).

Configurable deadzone filters stick drift.

## Example

Needs a physical gamepad connected. Maps the Standard Gamepad layout to a `VirtualGamepad`:

```javascript
import { HardwareGamepadSource } from 'tosijs-3d'
// new HardwareGamepadSource() → .poll() reads navigator.getGamepads() into a VirtualGamepad
// (sticks, face buttons, triggers), deadzone-filtered. Merged automatically by <tosi-b3d-controller>.
```
*/
import { emptyGamepad } from './virtual-gamepad.js';
/** Zero inside `deadzone`, rescaled to 0..1 beyond it. Shared with the XR source. */
export function applyDeadzone(value, deadzone) {
    if (Math.abs(value) < deadzone)
        return 0;
    const sign = Math.sign(value);
    return sign * ((Math.abs(value) - deadzone) / (1 - deadzone));
}
/**
 * Buttons the page's UI holds for itself (a scene's gamepad UI mode): every
 * source reads them as up, so a press that moves the UI's focus does not also
 * reload or use. `poll(true)` reads them anyway (the UI itself).
 */
export const padUiOwns = new Set();
/**
 * Controls an open radial menu (or a D-pad direction given to one) holds for
 * itself, and a headset's trigger pressed on the UI: every source, keyboard
 * and headset included, reads them as up. A page asks `b3d.uiHolds(hand)`
 * rather than reading this.
 */
export const padMenuOwns = new Set();
/** Zero what a radial menu holds, in place (every source calls it). */
export function releaseMenuOwned(pad) {
    for (const k of padMenuOwns)
        pad[k] = 0;
    return pad;
}
export class HardwareGamepadSource {
    kind = 'hardware';
    deadzone;
    gamepadIndex;
    constructor(options = {}) {
        this.deadzone = options.deadzone ?? 0.15;
        this.gamepadIndex = options.gamepadIndex ?? -1; // -1 = first connected
    }
    poll(raw = false) {
        const pad = this._read();
        if (!raw) {
            for (const k of padUiOwns)
                pad[k] = 0;
            releaseMenuOwned(pad);
        }
        return pad;
    }
    _read() {
        const pad = emptyGamepad();
        const gamepads = navigator.getGamepads();
        if (!gamepads)
            return pad;
        let gp = null;
        if (this.gamepadIndex >= 0) {
            gp = gamepads[this.gamepadIndex];
        }
        else {
            for (const g of gamepads) {
                if (g) {
                    gp = g;
                    break;
                }
            }
        }
        if (!gp)
            return pad;
        const dz = this.deadzone;
        // Standard Gamepad axes
        if (gp.axes.length >= 2) {
            pad.leftStickX = applyDeadzone(gp.axes[0], dz);
            pad.leftStickY = applyDeadzone(-gp.axes[1], dz); // invert Y (up = positive)
        }
        if (gp.axes.length >= 4) {
            pad.rightStickX = applyDeadzone(gp.axes[2], dz);
            pad.rightStickY = applyDeadzone(-gp.axes[3], dz);
        }
        // Standard Gamepad buttons
        const b = gp.buttons;
        if (b.length >= 17) {
            pad.buttonA = b[0].value;
            pad.buttonB = b[1].value;
            pad.buttonX = b[2].value;
            pad.buttonY = b[3].value;
            pad.leftBumper = b[4].value;
            pad.rightBumper = b[5].value;
            pad.leftTrigger = b[6].value;
            pad.rightTrigger = b[7].value;
            pad.view = b[8].value; // select / back / view
            pad.menu = b[9].value; // start / menu
            pad.leftStickPress = b[10].value;
            pad.rightStickPress = b[11].value;
            pad.dpadUp = b[12].value;
            pad.dpadDown = b[13].value;
            pad.dpadLeft = b[14].value;
            pad.dpadRight = b[15].value;
        }
        return pad;
    }
}
//# sourceMappingURL=hardware-gamepad.js.map