# Maria – Third-Person Park (A-Frame, split into files)

Run:
    node server.js
Open http://localhost:3000   (needs internet once per load for A-Frame from the CDN)

Click the screen to capture the mouse (Esc releases it).
Controls: WASD move (relative to your view) · Shift run · Space jump · Mouse = look, Maria faces your crosshair · Wheel = zoom

## Where is what? (debugging map)

    js/config.js                 all tweakable numbers (speeds, camera, mouse sensitivity, jump)
    js/utils.js                  clamp, lerpAngle, seeded random, stone texture

    js/world/land.js             stone path + round plaza
    js/world/bench.js            one bench (+ colliders)
    js/world/lamp.js             one lamp post
    js/world/tree.js             one tree
    js/world/park.js             WHERE benches / lamps / trees go; owns the collider list
    js/world/sun.js              sun light that follows Maria (keeps shadows sharp)

    js/player/collision.js       walking into trees/lamps/benches + world border
    js/player/input.js           keyboard, mouse look, pointer lock, wheel zoom
    js/player/animator.js        idle / walk / run / jump clips + jump arc
    js/player/camera-rig.js      third-person camera behind Maria
    js/player/maria-controller.js  glues everything together every frame

The <script> order in index.html matters: config → utils → world → player.
Each file puts its pieces on a shared `GAME` object, so in the browser console
you can type e.g. `GAME.CFG` to inspect/change settings live.
