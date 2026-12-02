/* Third-person camera: orbits behind Maria, driven by the mouse */
(function () {
    // Irehistro ang camera helper sa shared namespace at basahin ang camera configuration.
    const GAME = (window.GAME = window.GAME || {})
    const CFG = GAME.CFG

    // (rx, rz) = camera "right" direction on the ground
    GAME.updateCamera = function (camObject3D, pos, input, rx, rz)
    {
        // Gamitin ang yaw/pitch/zoom ng input upang kalkulahin ang layo at orbit ng camera sa player.
        const c = input.camYaw
        const cp = Math.cos(input.pitch), sp = Math.sin(input.pitch)
        const dist = CFG.camDistance * input.zoom
        const py = pos.y + CFG.camHeight

        // Ilagay ang camera sa likod at bahagyang kanan; minimum na taas ang umiiwas sa pagbaon sa lupa.
        camObject3D.position.set(
            pos.x + Math.sin(c) * cp * dist + rx * CFG.camShoulder,
            Math.max(0.3, py + sp * dist),
            pos.z + Math.cos(c) * cp * dist + rz * CFG.camShoulder
        )
        // Iharap ang camera ayon sa orbit gamit ang YXZ order upang tumugma ang yaw at pitch.
        camObject3D.rotation.set(-input.pitch, c, 0, 'YXZ')
    }
})()
