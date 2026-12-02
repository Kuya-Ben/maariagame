/* Shared helpers for zombie movement and the castle safe zone. */
(function () {
    const GAME = (window.GAME = window.GAME || {})
    GAME.Zombie = GAME.Zombie || {}
    // Sentro ng ligtas na lugar sa kastilyo; hindi dapat pasukin o tawirin ng zombie AI.
    GAME.Zombie.safeZone = { x: 0, z: -20, radius: 60 }
    GAME.Zombie.isInsideSafeZone = function (x, z) {
        // Distansyang pahalang lang ang mahalaga dahil laro ito sa X/Z plane.
        const s = GAME.Zombie.safeZone
        return Math.hypot(x - s.x, z - s.z) < s.radius
    }
    GAME.Zombie.tryMoveOutsideSafeZone = function (position, dx, dz) {
        // Tanggapin ang hakbang kung hindi ito magtatapos sa loob ng safe zone.
        const nx = position.x + dx, nz = position.z + dz
        if (GAME.Zombie.isInsideSafeZone(nx, nz)) return false
        position.x = nx
        position.z = nz
        return true
    }
    GAME.Zombie.makeAction = function (mixer, clips, name) {
        // Hanapin ang clip ayon sa pangalan; null ang resulta kapag wala sa asset.
        const clip = clips.find((item) => item.name === name)
        return clip ? mixer.clipAction(clip) : null
    }
    GAME.Zombie.setAnimation = function (state, action, fade) {
        // Iwasan ang paulit-ulit na pag-reset ng kasalukuyang animation at i-crossfade ang pagbabago.
        if (!action || state.current === action) return
        action.reset().setEffectiveWeight(1).fadeIn(fade || 0.2).play()
        if (state.current) state.current.fadeOut(fade || 0.2)
        state.current = action
    }
    GAME.Zombie.getHero = function () {
        // Magbalik lamang ng player entity na may naka-initialize nang Three.js object.
        const hero = document.querySelector('#player')
        return hero && hero.object3D ? hero : null
    }
    GAME.Zombie.distance = function (a, b) { return Math.hypot(a.x - b.x, a.z - b.z) }
    GAME.Zombie.randomChoice = function (items) { return items[Math.floor(Math.random() * items.length)] }
    GAME.Zombie.sharedSkinnedAssets = GAME.Zombie.sharedSkinnedAssets || new Map()
    GAME.Zombie.shareSkinnedAssets = function (model) {
        // Ibahagi ang geometry/material ng magkakaparehong bahagi upang makatipid sa memorya.
        let meshIndex = 0
        model.traverse((node) => {
            if (!node.isMesh || !node.geometry || !node.material) return
            const key = meshIndex++
            const shared = GAME.Zombie.sharedSkinnedAssets.get(key)
            if (shared) {
                node.geometry = shared.geometry
                node.material = shared.material
            } else {
                GAME.Zombie.sharedSkinnedAssets.set(key, { geometry: node.geometry, material: node.material })
            }
        })
    }
})()
