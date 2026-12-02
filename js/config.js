/* Settings – tweak these to change how the game feels */
(function () {
    // Panatilihin ang mga setting sa global game namespace para pare-pareho ang gamit ng mga component.
    const GAME = (window.GAME = window.GAME || {})

    // Sentral na configuration ng galaw, animation, banggaan, at camera; unit at paliwanag ay nasa bawat property.
    GAME.CFG = {
        walkSpeed: 5.2,          // m/s, matches the Slow_Run stride
        runSpeed: 10.2,           // m/s, Shift. Run_With_Sword is played 1.4x faster
        runClipScale: 1.4,
        airSpeedFactor: 0.85,    // movement speed multiplier while jumping
        backpedalThreshold: -0.5,// moving this far "behind" where she faces -> play run in reverse
        turnSharpness: 30,       // how fast Maria turns to the crosshair (high = almost instant, like Valorant)

        jumpClipStart: 0.15,     // skip part of the crouch so the jump reacts faster (seconds into clip)
        jumpClipScale: 1.2,
        jumpLift: 0.6,           // extra height (m) added on top of the animation's own jump
        jumpLiftStart: 0.42,     // clip time when feet leave the ground
        jumpLiftEnd: 1.3,        // clip time when she lands

        charRadius: 0.35,
        worldHalf: 60,           // she can't walk past +-60 m

        mouseSensitivity: 0.0022,// radians per pixel of mouse movement
        camDistance: 7,          // distance behind Maria
        camHeight: 1.5,          // height of the point the camera orbits around
        camShoulder: 0.55,       // over-the-shoulder offset to the right (0 = centred)
        pitchStart: 0.45,        // starting camera elevation (radians)
        pitchMin: -0.15,         // lowest the camera may go (look up)
        pitchMax: 1.3,           // highest the camera may go (look down)
        zoomMin: 0.55,
        zoomMax: 1.8
    }
})()
