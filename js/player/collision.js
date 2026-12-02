/* Circle-vs-circle collisions against the park colliders + world border */
(function () {
    // Kunin ang collision settings at clamp helper mula sa shared game namespace.
    const GAME = (window.GAME = window.GAME || {})
    const CFG = GAME.CFG, clamp = GAME.clamp

    GAME.resolveCollisions = function (p, airborne, colliders)
    {
        // Iproseso ang bawat collider laban sa player position, nang hindi hinaharangan sa hangin ang low barriers.
        for(const c of colliders)
        {
            if(c.low && airborne)
                continue

            // Rectangular world-space colliders are used by the castle walls.
            // Kung may minX, rectangular world-space collider ito; itulak palabas sa pinakamalapit na gilid.
            if(c.minX !== undefined)
            {
                const r = CFG.charRadius
                const insideX = p.x + r > c.minX && p.x - r < c.maxX
                const insideZ = p.z + r > c.minZ && p.z - r < c.maxZ
                if(insideX && insideZ)
                {
                    const left = p.x + r - c.minX, right = c.maxX - (p.x - r)
                    const back = p.z + r - c.minZ, front = c.maxZ - (p.z - r)
                    const push = Math.min(left, right, back, front)
                    if(push === left) p.x -= left
                    else if(push === right) p.x += right
                    else if(push === back) p.z -= back
                    else p.z += front
                }
                continue
            }

            // Ibang collider ay bilog: ayusin ang posisyon kapag nag-overlap ang radius ng player at obstacle.
            let dx = p.x - c.x
            let dz = p.z - c.z
            const min = c.r + CFG.charRadius
            let d2 = dx * dx + dz * dz

            if(d2 < min * min)
            {
                if(d2 < 1e-8) { dx = 1; dz = 0; d2 = 1 }   // exactly on the centre: push out sideways
                const d = Math.sqrt(d2)
                p.x = c.x + (dx / d) * min
                p.z = c.z + (dz / d) * min
            }
        }

        // Panatilihin ang player sa malawak na world bounds kahit walang katapat na collider.
        p.x = clamp(p.x, -500 + CFG.charRadius, 500 - CFG.charRadius)
        p.z = clamp(p.z, -500 + CFG.charRadius, 500 - CFG.charRadius)
    }
})()
