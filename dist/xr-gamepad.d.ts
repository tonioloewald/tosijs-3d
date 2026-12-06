import type { TosiXRControllerMap } from './gamepad.js';
import { type GamepadSource, type VirtualGamepad } from './virtual-gamepad.js';
export declare class XrGamepadSource implements GamepadSource {
    private controllers;
    readonly kind = "xr";
    constructor(controllers: TosiXRControllerMap);
    /**
     * The controllers as a pad. `raw` keeps the buttons a radial menu owns
     * (the radial host reads those; the game is given them as up).
     */
    poll(raw?: boolean): VirtualGamepad;
}
//# sourceMappingURL=xr-gamepad.d.ts.map